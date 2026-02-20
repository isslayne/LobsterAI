import type { CoworkMessage } from '../../types/cowork';
import { i18nService } from '../../services/i18n';

export type ToolGroupItem = {
  type: 'tool_group';
  toolUse: CoworkMessage;
  toolResult?: CoworkMessage | null;
};

export type DisplayItem =
  | { type: 'message'; message: CoworkMessage }
  | ToolGroupItem;

export type AssistantTurnItem =
  | { type: 'assistant'; message: CoworkMessage }
  | { type: 'system'; message: CoworkMessage }
  | { type: 'tool_group'; group: ToolGroupItem }
  | { type: 'tool_result'; message: CoworkMessage };

export type ConversationTurn = {
  id: string;
  userMessage: CoworkMessage | null;
  assistantItems: AssistantTurnItem[];
};

type ParsedTodoItem = {
  primaryText: string;
  secondaryText: string | null;
  status: 'completed' | 'in_progress' | 'pending' | 'unknown';
};

const formatUnknown = (value: unknown): string => {
  if (typeof value === 'string') return value;
  try { return JSON.stringify(value, null, 2); } catch { return String(value); }
};

const getStringArray = (value: unknown): string | null => {
  if (!Array.isArray(value)) return null;
  const lines = value.filter((item) => typeof item === 'string') as string[];
  return lines.length > 0 ? lines.join('\n') : null;
};

export const hasText = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const normalizeToolName = (value: string): string => value.toLowerCase().replace(/[\s_]+/g, '');

export const isTodoWriteToolName = (toolName: string | undefined): boolean => {
  if (!toolName) return false;
  return normalizeToolName(toolName) === 'todowrite';
};

const toTrimmedString = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim() : null;

const normalizeTodoStatus = (value: unknown): ParsedTodoItem['status'] => {
  const normalized = typeof value === 'string' ? value.trim().toLowerCase().replace(/-/g, '_') : '';
  if (normalized === 'completed') return 'completed';
  if (normalized === 'in_progress' || normalized === 'running') return 'in_progress';
  if (normalized === 'pending' || normalized === 'todo') return 'pending';
  return 'unknown';
};

export const parseTodoWriteItems = (input: unknown): ParsedTodoItem[] | null => {
  if (!input || typeof input !== 'object') return null;
  const record = input as Record<string, unknown>;
  if (!Array.isArray(record.todos)) return null;
  const parsed = record.todos.map((raw) => {
    if (!raw || typeof raw !== 'object') return null;
    const todo = raw as Record<string, unknown>;
    const activeForm = toTrimmedString(todo.activeForm);
    const content = toTrimmedString(todo.content);
    const primaryText = activeForm ?? content ?? i18nService.t('coworkTodoUntitled');
    const secondaryText = content && content !== primaryText ? content : null;
    return { primaryText, secondaryText, status: normalizeTodoStatus(todo.status) } satisfies ParsedTodoItem;
  }).filter((item): item is ParsedTodoItem => item !== null);
  return parsed.length > 0 ? parsed : null;
};

export const getToolInputSummary = (
  toolName: string | undefined,
  toolInput?: Record<string, unknown>,
): string | null => {
  if (!toolName || !toolInput) return null;
  if (isTodoWriteToolName(toolName)) {
    const items = parseTodoWriteItems(toolInput);
    if (!items) return null;
    const completed = items.filter((i) => i.status === 'completed').length;
    const inProgress = items.filter((i) => i.status === 'in_progress').length;
    return `${items.length} items · ${completed} done · ${inProgress} active`;
  }
  const input = toolInput as Record<string, unknown>;
  switch (toolName) {
    case 'Bash': return typeof input.command === 'string' ? input.command : getStringArray(input.commands);
    case 'Read': case 'Write': case 'Edit': case 'MultiEdit': return typeof input.file_path === 'string' ? input.file_path : null;
    case 'Glob': case 'Grep': return typeof input.pattern === 'string' ? input.pattern : null;
    case 'Task': return typeof input.description === 'string' ? input.description : null;
    case 'WebFetch': return typeof input.url === 'string' ? input.url : null;
    default: return null;
  }
};

export const formatToolInput = (
  toolName: string | undefined,
  toolInput?: Record<string, unknown>,
): string | null => {
  if (!toolInput) return null;
  const summary = getToolInputSummary(toolName, toolInput);
  return summary?.trim() ? summary : formatUnknown(toolInput);
};

export const getToolResultDisplay = (message: CoworkMessage): string => {
  if (hasText(message.content)) return message.content;
  if (hasText(message.metadata?.toolResult)) return message.metadata?.toolResult ?? '';
  if (hasText(message.metadata?.error)) return message.metadata?.error ?? '';
  return '';
};

export const buildDisplayItems = (messages: CoworkMessage[]): DisplayItem[] => {
  const items: DisplayItem[] = [];
  const groupsByToolUseId = new Map<string, ToolGroupItem>();
  let pendingGroup: ToolGroupItem | null = null;

  for (const message of messages) {
    if (message.type === 'tool_use') {
      const group: ToolGroupItem = { type: 'tool_group', toolUse: message };
      items.push(group);
      const toolUseId = message.metadata?.toolUseId;
      if (typeof toolUseId === 'string' && toolUseId.trim()) groupsByToolUseId.set(toolUseId, group);
      pendingGroup = group;
      continue;
    }
    if (message.type === 'tool_result') {
      let matched = false;
      const toolUseId = message.metadata?.toolUseId;
      if (typeof toolUseId === 'string' && groupsByToolUseId.has(toolUseId)) {
        const g = groupsByToolUseId.get(toolUseId);
        if (g) { g.toolResult = message; matched = true; }
      } else if (pendingGroup && !pendingGroup.toolResult) {
        pendingGroup.toolResult = message;
        matched = true;
      }
      pendingGroup = null;
      if (!matched) items.push({ type: 'message', message });
      continue;
    }
    pendingGroup = null;
    items.push({ type: 'message', message });
  }
  return items;
};

export const buildConversationTurns = (items: DisplayItem[]): ConversationTurn[] => {
  const turns: ConversationTurn[] = [];
  let currentTurn: ConversationTurn | null = null;
  let orphanIndex = 0;

  const ensureTurn = (): ConversationTurn => {
    if (currentTurn) return currentTurn;
    const orphan: ConversationTurn = { id: `orphan-${orphanIndex++}`, userMessage: null, assistantItems: [] };
    turns.push(orphan);
    currentTurn = orphan;
    return orphan;
  };

  for (const item of items) {
    if (item.type === 'message' && item.message.type === 'user') {
      currentTurn = { id: item.message.id, userMessage: item.message, assistantItems: [] };
      turns.push(currentTurn);
      continue;
    }
    const turn = ensureTurn();
    if (item.type === 'tool_group') { turn.assistantItems.push({ type: 'tool_group', group: item }); continue; }
    const msg = item.message;
    if (msg.type === 'assistant') { turn.assistantItems.push({ type: 'assistant', message: msg }); continue; }
    if (msg.type === 'system') { turn.assistantItems.push({ type: 'system', message: msg }); continue; }
    if (msg.type === 'tool_result') { turn.assistantItems.push({ type: 'tool_result', message: msg }); continue; }
    if (msg.type === 'tool_use') {
      turn.assistantItems.push({ type: 'tool_group', group: { type: 'tool_group', toolUse: msg } });
    }
  }
  return turns;
};

const isRenderableItem = (message: CoworkMessage): boolean => {
  if (hasText(message.content) || hasText(message.metadata?.error)) return true;
  if (message.metadata?.isThinking) return Boolean(message.metadata?.isStreaming);
  return false;
};

export const isVisibleAssistantTurnItem = (item: AssistantTurnItem): boolean => {
  if (item.type === 'assistant' || item.type === 'system') return isRenderableItem(item.message);
  if (item.type === 'tool_result') return hasText(getToolResultDisplay(item.message));
  return true;
};

export const getVisibleAssistantItems = (items: AssistantTurnItem[]): AssistantTurnItem[] =>
  items.filter(isVisibleAssistantTurnItem);

export const hasRenderableAssistantContent = (turn: ConversationTurn): boolean =>
  getVisibleAssistantItems(turn.assistantItems).length > 0;

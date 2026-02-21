const SANDBOX_WORKSPACE_GUEST_ROOT = '/workspace/project';
const SANDBOX_WORKSPACE_LEGACY_ROOT = '/workspace';
const SANDBOX_WORKSPACE_RESERVED_DIRS = new Set(['skills', 'ipc', 'tmp']);
const SANDBOX_WORKSPACE_PATH_PATTERN = /\/workspace(?:\/project)?(?:\/[^\s'"`)\]}>,;:!?]*)?/g;

const safeDecodeURIComponent = (value: string): string => {
  try { return decodeURIComponent(value); } catch { return value; }
};

const stripHashAndQuery = (value: string): string => value.split('#')[0].split('?')[0];

const stripFileProtocol = (value: string): string => {
  let cleaned = value.replace(/^file:\/\//i, '');
  if (/^\/[A-Za-z]:/.test(cleaned)) cleaned = cleaned.slice(1);
  return cleaned;
};

const hasScheme = (value: string): boolean => /^[a-z][a-z0-9+.-]*:/i.test(value);
const isAbsolutePath = (value: string): boolean => value.startsWith('/') || /^[A-Za-z]:[\\/]/.test(value);
const isRelativePath = (value: string): boolean => !isAbsolutePath(value) && !hasScheme(value);

const isReservedSandboxSegment = (relativePath: string): boolean => {
  const [firstSegment] = relativePath.split('/');
  return Boolean(firstSegment && SANDBOX_WORKSPACE_RESERVED_DIRS.has(firstSegment.toLowerCase()));
};

export const mapSandboxGuestPathToCwd = (filePath: string, cwd?: string): string | null => {
  if (!cwd) return null;
  const normalizedPath = filePath.replace(/\\/g, '/');
  const normalizedCwd = cwd.replace(/[\\/]+$/, '');

  if (normalizedPath === SANDBOX_WORKSPACE_GUEST_ROOT || normalizedPath.startsWith(`${SANDBOX_WORKSPACE_GUEST_ROOT}/`)) {
    const relativePath = normalizedPath.slice(SANDBOX_WORKSPACE_GUEST_ROOT.length).replace(/^\/+/, '');
    if (relativePath && isReservedSandboxSegment(relativePath)) return null;
    return relativePath ? `${normalizedCwd}/${relativePath}` : normalizedCwd;
  }

  if (normalizedPath !== SANDBOX_WORKSPACE_LEGACY_ROOT && !normalizedPath.startsWith(`${SANDBOX_WORKSPACE_LEGACY_ROOT}/`)) return null;

  const legacyRelativePath = normalizedPath.slice(SANDBOX_WORKSPACE_LEGACY_ROOT.length).replace(/^\/+/, '');
  if (!legacyRelativePath) return normalizedCwd;
  if (isReservedSandboxSegment(legacyRelativePath)) return null;
  return `${normalizedCwd}/${legacyRelativePath}`;
};

export const mapSandboxGuestPathsInText = (value: string, cwd?: string): string => {
  if (!value || !cwd || !value.includes('/workspace')) return value;
  return value.replace(SANDBOX_WORKSPACE_PATH_PATTERN, (candidate) =>
    mapSandboxGuestPathToCwd(candidate, cwd) ?? candidate);
};

const parseRootRelativePath = (value: string): string | null => {
  const trimmed = value.trim();
  if (!/^file:\/\//i.test(trimmed)) return null;
  const separatorIndex = trimmed.indexOf('::');
  if (separatorIndex < 0) return null;
  const rootPart = trimmed.slice(0, separatorIndex);
  const relativePart = trimmed.slice(separatorIndex + 2);
  if (!relativePart.trim()) return null;
  const rootPath = safeDecodeURIComponent(stripFileProtocol(stripHashAndQuery(rootPart)));
  const relPath = safeDecodeURIComponent(stripHashAndQuery(relativePart));
  if (!rootPath || !relPath) return null;
  const normalizedRoot = rootPath.replace(/[\\/]+$/, '');
  const normalizedRel = relPath.replace(/^[\\/]+/, '');
  if (!normalizedRel) return null;
  return `${normalizedRoot}/${normalizedRel}`;
};

const normalizeLocalPath = (value: string): { path: string; isRelative: boolean; isAbsolute: boolean } | null => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const fileScheme = /^file:\/\//i.test(trimmed);
  const schemePresent = hasScheme(trimmed);
  if (schemePresent && !fileScheme && !isAbsolutePath(trimmed)) return null;
  let raw = trimmed;
  if (fileScheme) raw = stripFileProtocol(raw);
  raw = stripHashAndQuery(raw);
  const decoded = safeDecodeURIComponent(raw);
  const path = decoded || raw;
  if (!path) return null;
  return { path, isRelative: isRelativePath(path), isAbsolute: isAbsolutePath(path) };
};

const toAbsolutePathFromCwd = (filePath: string, cwd: string): string => {
  if (isAbsolutePath(filePath)) return filePath;
  return `${cwd.replace(/\/$/, '')}/${filePath.replace(/^\.\//, '')}`;
};

export const resolveLocalFilePath = (
  href: string,
  text: string,
  cwd?: string,
  executionMode?: string,
): string | null => {
  const hrefValue = typeof href === 'string' ? href.trim() : '';
  const textValue = typeof text === 'string' ? text.trim() : '';
  if (!hrefValue && !textValue) return null;

  const mapSandboxPath = (filePath: string): string => {
    if (executionMode !== 'sandbox' || !cwd) return filePath;
    return mapSandboxGuestPathToCwd(filePath, cwd) ?? filePath;
  };

  const hrefRootRelative = hrefValue ? parseRootRelativePath(hrefValue) : null;
  if (hrefRootRelative) return mapSandboxPath(hrefRootRelative);

  const hrefPath = hrefValue ? normalizeLocalPath(hrefValue) : null;
  if (hrefPath) {
    if (hrefPath.isRelative && cwd) return mapSandboxPath(toAbsolutePathFromCwd(hrefPath.path, cwd));
    if (hrefPath.isAbsolute) return mapSandboxPath(hrefPath.path);
  }

  const textRootRelative = textValue ? parseRootRelativePath(textValue) : null;
  if (textRootRelative) return mapSandboxPath(textRootRelative);

  const textPath = textValue ? normalizeLocalPath(textValue) : null;
  if (textPath) {
    if (textPath.isRelative && cwd) return mapSandboxPath(toAbsolutePathFromCwd(textPath.path, cwd));
    if (textPath.isAbsolute) return mapSandboxPath(textPath.path);
  }

  return null;
};

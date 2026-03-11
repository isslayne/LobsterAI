import { Database } from 'sql.js';
import { v4 as uuidv4 } from 'uuid';

// Transport types
export type McpTransportType = 'stdio' | 'sse' | 'http';

// MCP server row stored in SQLite
export interface McpServerRow {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  transportType: McpTransportType;
  config: McpServerConfig;
  createdAt: number;
  updatedAt: number;
}

// Transport-specific configurations
export interface StdioTransportConfig {
  command: string;
  args?: string[];
  env?: Record<string, string>;
}

export interface SseTransportConfig {
  url: string;
  headers?: Record<string, string>;
}

export interface HttpTransportConfig {
  url: string;
  headers?: Record<string, string>;
}

export type McpServerConfig = StdioTransportConfig | SseTransportConfig | HttpTransportConfig;

// Input types for create/update
export interface CreateMcpServerInput {
  name: string;
  description?: string;
  enabled?: boolean;
  transportType: McpTransportType;
  config: McpServerConfig;
}

export interface UpdateMcpServerInput {
  name?: string;
  description?: string;
  enabled?: boolean;
  transportType?: McpTransportType;
  config?: McpServerConfig;
}

export class McpStore {
  private db: Database;
  private save: () => void;

  constructor(db: Database, save: () => void) {
    this.db = db;
    this.save = save;
  }

  listServers(): McpServerRow[] {
    const result = this.db.exec(
      'SELECT id, name, description, enabled, transport_type, config_json, created_at, updated_at FROM mcp_servers ORDER BY created_at ASC'
    );
    if (!result[0]) return [];

    return result[0].values.map((row) => this.rowToServer(row));
  }

  getServer(id: string): McpServerRow | null {
    const result = this.db.exec(
      'SELECT id, name, description, enabled, transport_type, config_json, created_at, updated_at FROM mcp_servers WHERE id = ?',
      [id]
    );
    if (!result[0]?.values[0]) return null;
    return this.rowToServer(result[0].values[0]);
  }

  getEnabledServers(): McpServerRow[] {
    const result = this.db.exec(
      'SELECT id, name, description, enabled, transport_type, config_json, created_at, updated_at FROM mcp_servers WHERE enabled = 1 ORDER BY created_at ASC'
    );
    if (!result[0]) return [];

    return result[0].values.map((row) => this.rowToServer(row));
  }

  createServer(input: CreateMcpServerInput): McpServerRow {
    const id = uuidv4();
    const now = Date.now();
    const configJson = JSON.stringify(input.config);

    this.db.run(
      `INSERT INTO mcp_servers (id, name, description, enabled, transport_type, config_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.name,
        input.description ?? '',
        input.enabled !== false ? 1 : 0,
        input.transportType,
        configJson,
        now,
        now,
      ]
    );
    this.save();

    return this.getServer(id)!;
  }

  updateServer(id: string, input: UpdateMcpServerInput): McpServerRow | null {
    const existing = this.getServer(id);
    if (!existing) return null;

    const now = Date.now();
    const sets: string[] = ['updated_at = ?'];
    const params: (string | number)[] = [now];

    if (input.name !== undefined) {
      sets.push('name = ?');
      params.push(input.name);
    }
    if (input.description !== undefined) {
      sets.push('description = ?');
      params.push(input.description);
    }
    if (input.enabled !== undefined) {
      sets.push('enabled = ?');
      params.push(input.enabled ? 1 : 0);
    }
    if (input.transportType !== undefined) {
      sets.push('transport_type = ?');
      params.push(input.transportType);
    }
    if (input.config !== undefined) {
      sets.push('config_json = ?');
      params.push(JSON.stringify(input.config));
    }

    params.push(id);
    this.db.run(`UPDATE mcp_servers SET ${sets.join(', ')} WHERE id = ?`, params);
    this.save();

    return this.getServer(id);
  }

  deleteServer(id: string): boolean {
    const existing = this.getServer(id);
    if (!existing) return false;

    this.db.run('DELETE FROM mcp_servers WHERE id = ?', [id]);
    this.save();
    return true;
  }

  setEnabled(id: string, enabled: boolean): McpServerRow | null {
    return this.updateServer(id, { enabled });
  }

  private rowToServer(row: any[]): McpServerRow {
    let config: McpServerConfig;
    try {
      config = JSON.parse(row[5] as string);
    } catch {
      config = { command: '' } as StdioTransportConfig;
    }

    return {
      id: row[0] as string,
      name: row[1] as string,
      description: row[2] as string,
      enabled: row[3] === 1,
      transportType: row[4] as McpTransportType,
      config,
      createdAt: row[6] as number,
      updatedAt: row[7] as number,
    };
  }
}

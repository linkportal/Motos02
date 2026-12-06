export interface QueryOptions {
  columns?: string;
  eq?: Record<string, unknown>;
  order?: string;
  ascending?: boolean;
  limit?: number;
  ilike?: { column: string; value: string };
  in?: { column: string; values: (string | number)[] };
  maybeSingle?: boolean;
}

export interface IDataTransport {
  selectAll(table: string, options?: QueryOptions): Promise<unknown[]>;
  selectSingle(table: string, idColumn: string, idValue: unknown, columns?: string): Promise<unknown | null>;
  insert(table: string, data: Record<string, unknown> | Record<string, unknown>[]): Promise<unknown>;
  update(table: string, data: Record<string, unknown>, match: Record<string, unknown>): Promise<unknown>;
  delete(table: string, match: Record<string, unknown>): Promise<unknown>;
  invoke(functionName: string, body?: Record<string, unknown>): Promise<unknown>;
}
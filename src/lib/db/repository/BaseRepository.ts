import type { IDataTransport } from '@/lib/db/transport/IDataTransport';

export interface RepositoryOptions {
  order?: string;
  ascending?: boolean;
  limit?: number;
  eq?: Record<string, unknown>;
}

/**
 * BaseRepository abstrato — Herança + Encapsulamento.
 * Todo repositório concreto herda desta classe e recebe o transporte via injeção.
 */
export abstract class BaseRepository<T> {
  protected transport: IDataTransport;
  protected tableName: string;

  constructor(transport: IDataTransport, tableName: string) {
    this.transport = transport;
    this.tableName = tableName;
  }

  async findAll(options?: RepositoryOptions): Promise<T[]> {
    const rows = await this.transport.selectAll(this.tableName, {
      eq: options?.eq,
      order: options?.order,
      ascending: options?.ascending,
      limit: options?.limit,
    });
    return (rows as T[]) || [];
  }

  async findById(id: number | string, idColumn = 'id'): Promise<T | null> {
    const row = await this.transport.selectSingle(this.tableName, idColumn, id);
    return row as T | null;
  }

  async create(data: Record<string, unknown>): Promise<unknown> {
    return this.transport.insert(this.tableName, data);
  }

  async update(id: number | string, data: Record<string, unknown>, idColumn = 'id'): Promise<unknown> {
    return this.transport.update(this.tableName, data, { [idColumn]: id });
  }

  async remove(id: number | string, idColumn = 'id'): Promise<unknown> {
    return this.transport.delete(this.tableName, { [idColumn]: id });
  }

  async invoke(functionName: string, body?: Record<string, unknown>): Promise<unknown> {
    return this.transport.invoke(functionName, body);
  }
}
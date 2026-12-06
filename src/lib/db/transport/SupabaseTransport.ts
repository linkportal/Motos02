import supabase from '@/lib/supabase';
import type { IDataTransport, QueryOptions } from './IDataTransport';

/**
 * Transporte primário usando o cliente Supabase oficial (supabase-js).
 * Encapsula as chamadas REST enviando os headers corretos automaticamente,
 * incluindo apikey, X-Client-Info e Authorization quando autenticado.
 */
export class SupabaseTransport implements IDataTransport {
  private client = supabase;

  async selectAll(table: string, options?: QueryOptions): Promise<unknown[]> {
    let q = this.client.from(table).select(options?.columns || '*');

    if (options?.eq) {
      for (const [col, val] of Object.entries(options.eq)) {
        q = q.eq(col, val as string | number | boolean);
      }
    }

    if (options?.ilike) {
      q = q.ilike(options.ilike.column, options.ilike.value);
    }

    if (options?.in) {
      q = q.in(options.in.column, options.in.values);
    }

    if (options?.order) {
      q = q.order(options.order, { ascending: options.ascending !== false });
    }

    if (options?.limit) {
      q = q.limit(options.limit);
    }

    const { data, error } = await q;
    if (error) throw error;
    return (data as unknown[]) || [];
  }

  async selectSingle(
    table: string,
    idColumn: string,
    idValue: unknown,
    columns = '*'
  ): Promise<unknown | null> {
    const { data, error } = await this.client
      .from(table)
      .select(columns)
      .eq(idColumn, idValue as string | number)
      .maybeSingle();
    if (error) throw error;
    return data as unknown | null;
  }

  async insert(table: string, data: Record<string, unknown> | Record<string, unknown>[]): Promise<unknown> {
    const { data: result, error } = await this.client.from(table).insert(data).select();
    if (error) throw error;
    return result;
  }

  async update(table: string, data: Record<string, unknown>, match: Record<string, unknown>): Promise<unknown> {
    let q = this.client.from(table).update(data);
    for (const [col, val] of Object.entries(match)) {
      q = q.eq(col, val as string | number | boolean);
    }
    const { data: result, error } = await q.select();
    if (error) throw error;
    return result;
  }

  async delete(table: string, match: Record<string, unknown>): Promise<unknown> {
    let q = this.client.from(table).delete();
    for (const [col, val] of Object.entries(match)) {
      q = q.eq(col, val as string | number | boolean);
    }
    const { data: result, error } = await q.select();
    if (error) throw error;
    return result;
  }

  async invoke(functionName: string, body?: Record<string, unknown>): Promise<unknown> {
    const { data, error } = await this.client.functions.invoke(functionName, { body });
    if (error) throw error;
    return data;
  }
}
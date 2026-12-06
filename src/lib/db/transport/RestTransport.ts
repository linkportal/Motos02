import { supabaseUrl, supabaseAnonKey } from '@/lib/supabase';
import { fetchWithRetry } from '@/lib/db/fetchWithRetry';
import type { IDataTransport, QueryOptions } from './IDataTransport';

/**
 * Transporte de fallback via fetch nativo com headers idênticos ao supabase-js.
 * Isso corrige o erro 403 do gateway Readdy Backend que valida X-Client-Info.
 */
export class RestTransport implements IDataTransport {
  private async getAuthToken(): Promise<string | null> {
    try {
      const { data } = await (await import('@/lib/supabase')).default.auth.getSession();
      return data.session?.access_token ?? null;
    } catch {
      return null;
    }
  }

  private buildQueryString(table: string, options?: QueryOptions): string {
    const parts: string[] = [];
    parts.push(`select=${encodeURIComponent(options?.columns || '*')}`);

    if (options?.eq) {
      for (const [col, val] of Object.entries(options.eq)) {
        parts.push(`${encodeURIComponent(col)}=eq.${encodeURIComponent(String(val))}`);
      }
    }

    if (options?.ilike) {
      parts.push(`${encodeURIComponent(options.ilike.column)}=ilike.${encodeURIComponent(options.ilike.value)}`);
    }

    if (options?.in && options.in.values.length > 0) {
      const vals = options.in.values.map((v) => encodeURIComponent(String(v))).join(',');
      parts.push(`${encodeURIComponent(options.in.column)}=in.(${vals})`);
    }

    if (options?.order) {
      const dir = options.ascending === false ? 'desc' : 'asc';
      parts.push(`order=${encodeURIComponent(options.order)}.${dir}`);
    }

    if (options?.limit) {
      parts.push(`limit=${options.limit}`);
    }

    return parts.join('&');
  }

  private async fetchJson(url: string, headers: Record<string, string>): Promise<unknown> {
    const res = await fetchWithRetry(url, { method: 'GET', headers });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`HTTP ${res.status}: ${text || 'Sem resposta'}`);
    }
    return res.json();
  }

  private async postJson(url: string, body: unknown, headers: Record<string, string>): Promise<unknown> {
    const res = await fetchWithRetry(url, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`HTTP ${res.status}: ${text || 'Sem resposta'}`);
    }
    return res.json();
  }

  private async makeHeaders(withAuth = true): Promise<Record<string, string>> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      apikey: supabaseAnonKey,
      'X-Client-Info': 'supabase-js/2.57.4',
      Prefer: 'return=representation',
    };
    if (withAuth) {
      const token = await this.getAuthToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  }

  async selectAll(table: string, options?: QueryOptions): Promise<unknown[]> {
    const qs = this.buildQueryString(table, options);
    // Adiciona apikey na query string também como fallback do gateway
    const url = `${supabaseUrl}/rest/v1/${table}?${qs}&apikey=${encodeURIComponent(supabaseAnonKey)}`;
    const result = await this.fetchJson(url, await this.makeHeaders(true));
    return (result as unknown[]) || [];
  }

  async selectSingle(table: string, idColumn: string, idValue: unknown, columns = '*'): Promise<unknown | null> {
    const headers = await this.makeHeaders(true);
    headers.Accept = 'application/vnd.pgrst.object+json, application/json';
    const result = await this.selectAll(table, { columns, eq: { [idColumn]: idValue }, limit: 1, maybeSingle: true });
    return result[0] ?? null;
  }

  async insert(table: string, data: Record<string, unknown> | Record<string, unknown>[]): Promise<unknown> {
    const url = `${supabaseUrl}/rest/v1/${table}`;
    return this.postJson(url, data, await this.makeHeaders(true));
  }

  async update(table: string, data: Record<string, unknown>, match: Record<string, unknown>): Promise<unknown> {
    const parts: string[] = [];
    for (const [col, val] of Object.entries(match)) {
      parts.push(`${encodeURIComponent(col)}=eq.${encodeURIComponent(String(val))}`);
    }
    const url = `${supabaseUrl}/rest/v1/${table}?${parts.join('&')}`;
    const res = await fetchWithRetry(url, {
      method: 'PATCH',
      headers: { ...(await this.makeHeaders(true)), 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`HTTP ${res.status}: ${text || 'Sem resposta'}`);
    }
    return res.json();
  }

  async delete(table: string, match: Record<string, unknown>): Promise<unknown> {
    const parts: string[] = [];
    for (const [col, val] of Object.entries(match)) {
      parts.push(`${encodeURIComponent(col)}=eq.${encodeURIComponent(String(val))}`);
    }
    const url = `${supabaseUrl}/rest/v1/${table}?${parts.join('&')}`;
    const res = await fetchWithRetry(url, {
      method: 'DELETE',
      headers: { ...(await this.makeHeaders(true)), Prefer: 'return=representation' },
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`HTTP ${res.status}: ${text || 'Sem resposta'}`);
    }
    return res.json();
  }

  async invoke(functionName: string, body?: Record<string, unknown>): Promise<unknown> {
    const url = `${supabaseUrl}/functions/v1/${functionName}`;
    const res = await fetchWithRetry(url, {
      method: 'POST',
      headers: { ...(await this.makeHeaders(true)), 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
    });
    const text = await res.text();
    let parsed: unknown;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = undefined;
      }
    }
    if (!res.ok) {
      const parsedObj = parsed as { error?: string; message?: string } | undefined;
      const msg = parsedObj?.error || parsedObj?.message || (text && text.trim()) || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    if (parsed === undefined) return {};
    return parsed;
  }
}
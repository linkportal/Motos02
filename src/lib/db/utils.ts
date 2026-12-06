export function extractErrorMessage(err: unknown): string {
  if (err && typeof err === 'object') {
    const e = err as Record<string, unknown>;
    if (typeof e.message === 'string') {
      const trimmed = e.message.trim();
      if (trimmed.startsWith('{')) {
        try {
          const parsed = JSON.parse(trimmed) as Record<string, unknown>;
          if (!parsed || Object.keys(parsed).length === 0) {
            return 'O servidor não retornou uma resposta válida.';
          }
          const inner = parsed.error || parsed.message || parsed.msg || parsed.Message;
          if (typeof inner === 'string' && inner.trim()) return inner.trim();
        } catch {
          return trimmed;
        }
      }
      return e.message;
    }
    if (typeof e.error === 'string') return e.error;
    if (typeof e.msg === 'string') return e.msg;
    if (typeof e.Message === 'string' && e.Message) return e.Message;
    if (typeof e.details === 'string') return e.details;
    if (typeof e.hint === 'string') return e.hint;
    if (e.error && typeof e.error === 'object') {
      const sub = e.error as Record<string, unknown>;
      if (typeof sub.message === 'string') return sub.message;
    }
  }
  if (err instanceof Error) return err.message;
  try {
    const s = JSON.stringify(err);
    if (s && s !== '') return s;
  } catch {
    // ignore
  }
  return 'Erro desconhecido ao carregar dados';
}

/**
 * Lê a mensagem real de erro devolvida por uma Edge Function.
 * Quando a função responde com status não-2xx, o supabase-js esconde o corpo
 * atrás de "Edge Function returned a non-2xx status code"; aqui extraímos a
 * mensagem verdadeira do corpo da resposta (error.context).
 */
export async function extractFunctionError(error: unknown): Promise<string> {
  if (error && typeof error === 'object') {
    const ctx = (error as { context?: unknown }).context;
    if (ctx && typeof (ctx as Response).json === 'function') {
      const response = ctx as Response;
      try {
        const parsed = (await response.clone().json()) as Record<string, unknown>;
        const msg = parsed?.error || parsed?.message;
        if (typeof msg === 'string' && msg.trim()) return msg.trim();
      } catch {
        try {
          const text = await response.clone().text();
          if (text && text.trim()) return text.trim();
        } catch {
          // ignore
        }
      }
    }
  }
  return extractErrorMessage(error);
}
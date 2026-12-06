/**
 * fetchWithRetry — wrapper resiliente do fetch global.
 *
 * Erros do tipo "TypeError: Failed to fetch" acontecem quando a requisição
 * nem chega a completar (blip de rede/gateway, conexão derrubada, cold start).
 * São transitórios: repetir a chamada logo em seguida normalmente resolve.
 *
 * Regras de segurança:
 * - Erros de REDE só são repetidos em métodos idempotentes (GET/HEAD/OPTIONS),
 *   para nunca duplicar escrita (POST/PATCH/DELETE).
 * - Status 502/503/504 também são repetidos apenas em métodos idempotentes.
 * - Erros de negócio (400/401/403/404/422) NUNCA são repetidos.
 */

const RETRYABLE_STATUS = new Set([502, 503, 504]);
const MAX_RETRIES = 3;
/** Renovação de sessão merece mais insistência: se falhar, o usuário é deslogado. */
const REFRESH_MAX_RETRIES = 5;
const BASE_DELAY_MS = 300;

/**
 * Quando a renovação do token falha por rede, o supabase-js gera uma promise
 * rejeitada que ninguém espera. Guardamos a hora dessa falha para que a camada
 * de auth saiba diferenciar "rede caiu por um instante" de "token realmente
 * inválido" — e não derrube a sessão do usuário por causa de um blip.
 */
let lastRefreshNetworkFailureAt = 0;

export function hadRecentAuthRefreshNetworkFailure(windowMs = 30000): boolean {
  return lastRefreshNetworkFailureAt > 0 && Date.now() - lastRefreshNetworkFailureAt < windowMs;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isNetworkError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message || '';
  return (
    err.name === 'TypeError' ||
    /failed to fetch|networkerror|network request failed|load failed|fetch failed/i.test(msg)
  );
}

type FetchInput = Parameters<typeof fetch>[0];
type FetchInit = Parameters<typeof fetch>[1];

function methodOf(input: FetchInput, init?: FetchInit): string {
  if (init?.method) return init.method.toUpperCase();
  if (typeof Request !== 'undefined' && input instanceof Request) return input.method.toUpperCase();
  return 'GET';
}

function isIdempotent(method: string): boolean {
  return method === 'GET' || method === 'HEAD' || method === 'OPTIONS';
}

function urlOf(input: FetchInput): string {
  if (typeof input === 'string') return input;
  if (typeof URL !== 'undefined' && input instanceof URL) return input.toString();
  if (typeof Request !== 'undefined' && input instanceof Request) return input.url;
  return String(input);
}

/**
 * POST /auth/v1/token?grant_type=refresh_token é seguro de repetir (renovar
 * token não cria nada duplicado), então liberamos retry de rede para ele.
 */
function isAuthRefreshRequest(input: FetchInput, init?: FetchInit): boolean {
  if (methodOf(input, init) !== 'POST') return false;
  const url = urlOf(input);
  return url.includes('/auth/v1/token') && url.includes('grant_type=refresh_token');
}

export async function fetchWithRetry(
  input: FetchInput,
  init?: FetchInit
): Promise<Response> {
  const method = methodOf(input, init);
  const idempotent = isIdempotent(method);
  const isRefresh = isAuthRefreshRequest(input, init);
  const canRetry = idempotent || isRefresh;
  const maxRetries = isRefresh ? REFRESH_MAX_RETRIES : MAX_RETRIES;
  let attempt = 0;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      const res = await globalThis.fetch(input, init);
      if (canRetry && RETRYABLE_STATUS.has(res.status) && attempt < maxRetries) {
        attempt += 1;
        await sleep(BASE_DELAY_MS * 2 ** (attempt - 1));
        continue;
      }
      return res;
    } catch (err) {
      if (canRetry && isNetworkError(err) && attempt < maxRetries) {
        if (isRefresh) lastRefreshNetworkFailureAt = Date.now();
        attempt += 1;
        await sleep(BASE_DELAY_MS * 2 ** (attempt - 1));
        continue;
      }
      if (isRefresh && isNetworkError(err)) lastRefreshNetworkFailureAt = Date.now();
      throw err;
    }
  }
}
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Caminho usado para falar com o agente local de deploy.
 *
 * Por padrão usa "/deploy-api", que é um proxy do próprio Vite para
 * http://127.0.0.1:3060. Assim o painel funciona tanto em localhost quanto
 * quando o site é aberto por outro computador da rede (IP da máquina).
 * VITE_DEPLOY_AGENT_URL permite apontar para outro endereço absoluto.
 */
const AGENT_URL = (
  (import.meta.env.VITE_DEPLOY_AGENT_URL as string | undefined) || '/deploy-api'
).replace(/\/+$/, '');

export interface DeployChange {
  status: string;
  path: string;
}

export interface DeployCommit {
  hash: string;
  short: string;
  subject: string;
  author: string;
  date: string;
}

export interface DeployStatus {
  ok: boolean;
  branch: string;
  remote: string;
  remoteUrl: string;
  lastCommit: DeployCommit | null;
  changes: DeployChange[];
  dirty: boolean;
  ahead: number;
  behind: number;
  checkedAt: string;
}

export interface DeployStep {
  label: string;
  command: string;
  ok: boolean;
  output: string;
}

export interface DeployResult {
  ok: boolean;
  summary: string;
  commit: DeployCommit | null;
  startedAt: string;
  finishedAt: string;
  steps: DeployStep[];
}

interface AgentError {
  ok: false;
  error: string;
}

interface RequestOptions {
  method?: string;
  body?: string;
  headers?: Record<string, string>;
}

async function request<T>(path: string, init: RequestOptions = {}, timeoutMs = 15000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${AGENT_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'X-Deploy-Client': 'motos02-painel',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers || {}),
      },
    });
    const text = await response.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      throw new Error(`Resposta inválida do agente (HTTP ${response.status}).`);
    }
    if (!response.ok) {
      const message =
        (data as AgentError | null)?.error || `O agente respondeu HTTP ${response.status}.`;
      throw new Error(message);
    }
    return data as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('O agente demorou demais para responder.');
    }
    if (err instanceof TypeError) {
      throw new Error(
        `Não foi possível falar com o agente de deploy. Confira se o agente está rodando e se o site foi reiniciado (pm2 restart motos02 motos02-deploy-agent).`,
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export function useDeployAgent() {
  const [status, setStatus] = useState<DeployStatus | null>(null);
  const [result, setResult] = useState<DeployResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [online, setOnline] = useState<boolean | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refresh = useCallback(async (withFetch = false) => {
    setLoadingStatus(true);
    try {
      const data = await request<DeployStatus>(`/status${withFetch ? '?fetch=1' : ''}`);
      if (!mounted.current) return null;
      setStatus(data);
      setOnline(true);
      setError(null);
      return data;
    } catch (err) {
      if (!mounted.current) return null;
      setOnline(false);
      setError(err instanceof Error ? err.message : 'Falha ao consultar o agente de deploy.');
      return null;
    } finally {
      if (mounted.current) setLoadingStatus(false);
    }
  }, []);

  const deploy = useCallback(async (message: string) => {
    setDeploying(true);
    setError(null);
    setResult(null);
    try {
      const data = await request<DeployResult>(
        '/deploy',
        { method: 'POST', body: JSON.stringify({ message }) },
        300000,
      );
      if (mounted.current) {
        setResult(data);
        setOnline(true);
      }
      return data;
    } catch (err) {
      if (mounted.current) {
        setError(err instanceof Error ? err.message : 'Falha ao publicar.');
      }
      return null;
    } finally {
      if (mounted.current) setDeploying(false);
    }
  }, []);

  return {
    agentUrl: AGENT_URL,
    status,
    result,
    error,
    loadingStatus,
    deploying,
    online,
    refresh,
    deploy,
    clearResult: () => setResult(null),
    clearError: () => setError(null),
  };
}

export default useDeployAgent;

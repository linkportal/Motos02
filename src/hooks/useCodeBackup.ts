import { useCallback, useEffect, useRef, useState } from 'react';
import { saveBlobFile } from '@/utils/download';
import type { SaveOutcome } from '@/utils/download';

/**
 * O backup de código só existe na versão local do site: ele é feito pelo agente
 * em scripts/deploy-agent.cjs, que roda nesta máquina. No site publicado
 * (GitHub Pages) o proxy /deploy-api não existe e a seção fica indisponível.
 */
const AGENT_URL = (
  (import.meta.env.VITE_DEPLOY_AGENT_URL as string | undefined) || '/deploy-api'
).replace(/\/+$/, '');

export interface CodeBackupInfo {
  name: string;
  size: number;
  createdAt: string;
  entries?: number;
}

export interface CodeBackupRequired {
  name: string;
  present: boolean;
}

export interface CodeTestReport {
  ok: boolean;
  backup: { name: string; size: number; createdAt: string };
  count: number;
  totalBytes: number;
  required: CodeBackupRequired[];
  summary: {
    new: number;
    changed: number;
    unchanged: number;
    ignored: number;
    localOnly: number;
  };
  created: string[];
  changed: string[];
  localOnly: string[];
}

export interface CodeRestoreResult {
  ok: boolean;
  restored: string;
  safetyBackup: string;
  written: number;
  files: string[];
  gitChanges: { status: string; path: string }[];
  finishedAt: string;
}

interface RequestOptions {
  method?: string;
  body?: string;
}

async function request<T>(path: string, init: RequestOptions = {}, timeoutMs = 30000): Promise<T> {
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
      },
    });
    const text = await response.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      throw new Error('O agente local respondeu de forma inesperada (conteúdo não é JSON).');
    }
    if (!response.ok) {
      const message =
        (data as { error?: string } | null)?.error ||
        `O agente local respondeu HTTP ${response.status}.`;
      throw new Error(message);
    }
    return data as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('O agente local demorou demais para responder.');
    }
    if (err instanceof TypeError) {
      throw new Error(
        'Não foi possível falar com o agente local. O backup de código só funciona na versão local do site (pm2 restart motos02 motos02-deploy-agent).',
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

async function downloadBackup(name: string): Promise<SaveOutcome> {
  const response = await fetch(
    `${AGENT_URL}/backup/code/download?name=${encodeURIComponent(name)}`,
    { headers: { 'X-Deploy-Client': 'motos02-painel' } },
  );
  if (!response.ok) {
    let message = `O agente local respondeu HTTP ${response.status}.`;
    try {
      const data = (await response.json()) as { error?: string };
      if (data?.error) message = data.error;
    } catch {
      // mantém a mensagem padrão
    }
    throw new Error(message);
  }
  const blob = await response.blob();
  return saveBlobFile({
    filename: name,
    blob,
    mime: 'application/zip',
    description: 'Backup do código',
    extension: '.zip',
  });
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function useCodeBackup() {
  const [online, setOnline] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(true);
  const [backups, setBackups] = useState<CodeBackupInfo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [testing, setTesting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [report, setReport] = useState<CodeTestReport | null>(null);
  const [restoreResult, setRestoreResult] = useState<CodeRestoreResult | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    setChecking(true);
    try {
      const data = await request<{ ok: boolean; backups: CodeBackupInfo[] }>(
        '/backup/code',
        {},
        20000,
      );
      if (!mounted.current) return [];
      setBackups(Array.isArray(data.backups) ? data.backups : []);
      setOnline(true);
      setError(null);
      return data.backups || [];
    } catch (err) {
      if (!mounted.current) return [];
      setOnline(false);
      setBackups([]);
      setError(err instanceof Error ? err.message : 'Falha ao consultar o agente local.');
      return [];
    } finally {
      if (mounted.current) setChecking(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const create = useCallback(async () => {
    setCreating(true);
    setError(null);
    setNotice(null);
    setReport(null);
    setRestoreResult(null);
    try {
      const data = await request<{ ok: boolean; backup: CodeBackupInfo }>(
        '/backup/code/create',
        { method: 'POST', body: '{}' },
        180000,
      );
      const backup = data.backup;
      await refresh();
      let outcome: SaveOutcome | null = null;
      try {
        outcome = await downloadBackup(backup.name);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'O backup foi criado, mas o download falhou.');
      }
      if (mounted.current) {
        const details = `${formatBytes(backup.size)}, ${backup.entries || 0} arquivos`;
        setNotice(
          outcome === null
            ? `Backup ${backup.name} criado no servidor (${details}), mas o download falhou — use "Baixar .zip" na lista.`
            : outcome === 'cancelled'
              ? `Backup ${backup.name} criado no servidor (${details}). Download cancelado — use "Baixar .zip" na lista.`
              : `Backup ${backup.name} criado (${details}) e baixado.`,
        );
      }
      return backup;
    } catch (err) {
      if (mounted.current) {
        setError(err instanceof Error ? err.message : 'Falha ao gerar o backup do código.');
      }
      return null;
    } finally {
      if (mounted.current) setCreating(false);
    }
  }, [refresh]);

  const download = useCallback(async (name: string) => {
    setError(null);
    try {
      const outcome = await downloadBackup(name);
      if (mounted.current && outcome === 'saved') setNotice(`Backup ${name} salvo.`);
      return outcome;
    } catch (err) {
      if (mounted.current) {
        setError(err instanceof Error ? err.message : 'Falha ao baixar o backup.');
      }
      return null;
    }
  }, []);

  const test = useCallback(async (name: string) => {
    setTesting(true);
    setError(null);
    setNotice(null);
    setReport(null);
    setRestoreResult(null);
    try {
      const data = await request<CodeTestReport>(
        '/backup/code/test',
        { method: 'POST', body: JSON.stringify({ name }) },
        180000,
      );
      if (mounted.current) setReport(data);
      return data;
    } catch (err) {
      if (mounted.current) {
        setError(err instanceof Error ? err.message : 'Falha ao testar o backup.');
      }
      return null;
    } finally {
      if (mounted.current) setTesting(false);
    }
  }, []);

  const restore = useCallback(
    async (name: string) => {
      setRestoring(true);
      setError(null);
      setNotice(null);
      setReport(null);
      setRestoreResult(null);
      try {
        const data = await request<CodeRestoreResult>(
          '/backup/code/restore',
          { method: 'POST', body: JSON.stringify({ name, confirm: 'RESTAURAR' }) },
          300000,
        );
        if (mounted.current) {
          setRestoreResult(data);
          setNotice(`Código restaurado de ${data.restored}: ${data.written} arquivo(s) atualizado(s).`);
        }
        await refresh();
        return data;
      } catch (err) {
        if (mounted.current) {
          setError(err instanceof Error ? err.message : 'Falha ao restaurar o código.');
        }
        return null;
      } finally {
        if (mounted.current) setRestoring(false);
      }
    },
    [refresh],
  );

  return {
    agentUrl: AGENT_URL,
    online,
    checking,
    backups,
    error,
    notice,
    creating,
    testing,
    restoring,
    report,
    restoreResult,
    refresh,
    create,
    download,
    test,
    restore,
    clearNotice: () => setNotice(null),
    clearError: () => setError(null),
    clearReport: () => setReport(null),
    clearRestoreResult: () => setRestoreResult(null),
  };
}

export default useCodeBackup;

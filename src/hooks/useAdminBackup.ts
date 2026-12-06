import { useState, useCallback, useEffect } from 'react';
import supabase from '@/lib/supabase';
import { extractFunctionError } from '@/lib/db/utils';

export type BackupSummary = Record<string, number>;
export type RestoreResult = Record<string, { inserted: number; error?: string }>;

export interface BackupFile {
  app: string;
  version: number;
  created_at: string;
  tables: Record<string, unknown[]>;
}

export interface ExportReport {
  summary: BackupSummary;
  errors: Record<string, string>;
  totalRows: number;
  readableTables: number;
  totalTables: number;
}

export interface DiagnoseRow {
  table: string;
  count: number;
  error?: string;
}

export interface LastBackupInfo {
  at: string;
  rows: number;
  tables: number;
}

/** Chave usada na tabela `settings` para guardar quando foi o último backup. */
const LAST_BACKUP_KEY = 'backup_last_export';

function parseLastBackup(raw: string | null | undefined): LastBackupInfo | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<LastBackupInfo>;
    if (!parsed?.at) return null;
    return {
      at: String(parsed.at),
      rows: Number(parsed.rows || 0),
      tables: Number(parsed.tables || 0),
    };
  } catch {
    return null;
  }
}

/** Gera e restaura backups completos do banco via Edge Function `admin-backup`. */
export function useAdminBackup() {
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [diagnosing, setDiagnosing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastBackup, setLastBackup] = useState<LastBackupInfo | null>(null);

  const loadLastBackup = useCallback(async () => {
    try {
      const { data, error: err } = await supabase
        .from('settings')
        .select('value')
        .eq('key', LAST_BACKUP_KEY)
        .maybeSingle();
      if (err) return;
      setLastBackup(parseLastBackup((data as { value?: string } | null)?.value));
    } catch {
      // sem data registrada ainda
    }
  }, []);

  useEffect(() => {
    loadLastBackup();
  }, [loadLastBackup]);

  const recordBackup = useCallback(
    async (rows: number, tables: number): Promise<void> => {
      const info: LastBackupInfo = { at: new Date().toISOString(), rows, tables };
      setLastBackup(info);
      try {
        await supabase.from('settings').upsert(
          { key: LAST_BACKUP_KEY, value: JSON.stringify(info), updated_at: new Date().toISOString() },
          { onConflict: 'key' },
        );
      } catch {
        // o registro é informativo: falhar aqui não deve impedir o backup
      }
    },
    [],
  );

  const exportBackup = useCallback(async (): Promise<{
    payload: BackupFile;
    report: ExportReport;
  }> => {
    setExporting(true);
    setError(null);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('admin-backup', {
        body: { action: 'export' },
      });
      if (fnErr) throw new Error(await extractFunctionError(fnErr));
      const d = data as {
        ok?: boolean;
        payload?: BackupFile;
        summary?: BackupSummary;
        errors?: Record<string, string>;
        total_rows?: number;
        readable_tables?: number;
        total_tables?: number;
        error?: string;
      };
      if (!d?.ok || !d.payload) throw new Error(d?.error || 'Falha ao gerar o backup.');

      const summary = d.summary || {};
      const totalRows = d.total_rows ?? Object.values(summary).reduce((s, n) => s + n, 0);
      if (totalRows === 0) {
        throw new Error(
          'O backup voltou sem nenhum registro. Nada foi baixado para você não guardar um arquivo vazio.',
        );
      }

      const report = {
        summary,
        errors: d.errors || {},
        totalRows,
        readableTables: d.readable_tables ?? Object.keys(summary).length,
        totalTables: d.total_tables ?? Object.keys(summary).length,
      };

      // Guarda a data/hora do último backup para exibir na tela de Backup.
      void recordBackup(totalRows, report.readableTables);

      return { payload: d.payload, report };
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao gerar o backup.');
      throw e;
    } finally {
      setExporting(false);
    }
  }, []);

  const importBackup = useCallback(async (payload: BackupFile): Promise<RestoreResult> => {
    setImporting(true);
    setError(null);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('admin-backup', {
        body: { action: 'import', payload },
      });
      if (fnErr) throw new Error(await extractFunctionError(fnErr));
      const d = data as { ok?: boolean; results?: RestoreResult; error?: string };
      if (!d?.ok) throw new Error(d?.error || 'Falha ao restaurar o backup.');
      return d.results || {};
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao restaurar o backup.');
      throw e;
    } finally {
      setImporting(false);
    }
  }, []);

  const diagnose = useCallback(async (): Promise<DiagnoseRow[]> => {
    setDiagnosing(true);
    setError(null);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('admin-backup', {
        body: { action: 'diagnose' },
      });
      if (fnErr) throw new Error(await extractFunctionError(fnErr));
      const d = data as { ok?: boolean; tables?: DiagnoseRow[]; error?: string };
      if (!d?.ok) throw new Error(d?.error || 'Falha ao verificar o backup.');
      return d.tables || [];
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao verificar o backup.');
      throw e;
    } finally {
      setDiagnosing(false);
    }
  }, []);

  return {
    exporting,
    importing,
    diagnosing,
    error,
    lastBackup,
    exportBackup,
    importBackup,
    diagnose,
  };
}
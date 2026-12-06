import { useRef, useState } from 'react';
import { exportCsv, parseCsv } from '@/utils/csv';

export interface CsvColumn {
  key: string;
  label: string;
  required?: boolean;
  example?: string;
}

export interface ImportSummary {
  created: number;
  updated: number;
  errors: string[];
}

interface ImportCsvModalProps {
  title: string;
  description: string;
  templateName: string;
  columns: CsvColumn[];
  onImport: (rows: Record<string, string>[]) => Promise<ImportSummary>;
  onClose: () => void;
}

export default function ImportCsvModal({
  title,
  description,
  templateName,
  columns,
  onImport,
  onClose,
}: ImportCsvModalProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Record<string, string>[] | null>(null);
  const [fileName, setFileName] = useState('');
  const [missing, setMissing] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [importing, setImporting] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);

  const handleFile = (file: File | undefined | null) => {
    if (!file) return;
    setError('');
    setSummary(null);
    setRows(null);
    setMissing([]);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseCsv(String(reader.result || ''));
        if (parsed.length === 0) {
          setFileName(file.name);
          setError('O arquivo CSV está vazio ou não foi possível identificar linhas.');
          return;
        }
        setRows(parsed);
        setFileName(file.name);
        const headers = Object.keys(parsed[0]).map((h) => h.toLowerCase());
        const required = columns
          .filter((c) => c.required)
          .filter((c) => !headers.includes(c.label.toLowerCase()) && !headers.includes(c.key.toLowerCase()))
          .map((c) => c.label);
        setMissing(required);
      } catch {
        setFileName(file.name);
        setError('Não foi possível ler o arquivo. Confira se ele é um CSV válido.');
      }
    };
    reader.readAsText(file);
  };

  const downloadTemplate = () => {
    exportCsv(templateName, columns.map((c) => ({ [c.label]: c.example ?? '' })));
  };

  const runImport = async () => {
    if (!rows || rows.length === 0) return;
    setImporting(true);
    setError('');
    try {
      const result = await onImport(rows);
      setSummary(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro inesperado ao importar.');
    } finally {
      setImporting(false);
    }
  };

  const preview = rows ? rows.slice(0, 3) : [];
  const previewHeaders = rows && rows.length > 0 ? Object.keys(rows[0]).slice(0, 6) : [];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 md:p-6">
      <div className="bg-background-50 w-full max-w-xl rounded-xl my-4">
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />

        <div className="flex items-center justify-between px-5 py-4 border-b border-background-200/70">
          <div>
            <h2 className="font-heading font-semibold text-foreground-900">{title}</h2>
            <p className="text-xs text-foreground-400 mt-0.5">{description}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-md hover:bg-background-100 text-foreground-500 cursor-pointer"
          >
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <div className="px-5 py-4 max-h-[60vh] overflow-y-auto">
          {!rows && !error && (
            <>
              <div
                onClick={() => inputRef.current?.click()}
                className="border-2 border-dashed border-background-200/70 rounded-lg p-8 text-center cursor-pointer hover:border-primary-300 transition-colors"
              >
                <span className="w-12 h-12 flex items-center justify-center mx-auto mb-3">
                  <i className="ri-upload-cloud-2-line text-2xl text-foreground-300"></i>
                </span>
                <p className="text-sm text-foreground-600 mb-1">Clique para escolher o arquivo CSV</p>
                <p className="text-xs text-foreground-400">Apenas arquivos .csv (separados por vírgula)</p>
              </div>
              <button
                onClick={downloadTemplate}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-primary-600 hover:text-primary-700 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="w-4 h-4 flex items-center justify-center">
                  <i className="ri-download-2-line"></i>
                </span>
                Baixar modelo de planilha
              </button>
            </>
          )}

          {error && (
            <div className="mb-4 bg-accent-50 border border-accent-200 rounded-lg p-3 flex items-start gap-2">
              <span className="w-4 h-4 flex items-center justify-center mt-0.5 flex-shrink-0">
                <i className="ri-error-warning-line text-accent-600"></i>
              </span>
              <div className="flex-1">
                <p className="text-xs text-accent-700">{error}</p>
                <button
                  onClick={() => {
                    setRows(null);
                    setError('');
                    setFileName('');
                  }}
                  className="mt-1 text-xs font-semibold text-accent-600 hover:text-accent-800 cursor-pointer"
                >
                  Escolher outro arquivo
                </button>
              </div>
            </div>
          )}

          {rows && rows.length > 0 && !error && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-8 h-8 flex items-center justify-center rounded-lg bg-background-100 flex-shrink-0">
                    <i className="ri-file-text-line text-foreground-500"></i>
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground-800 truncate max-w-[200px]">{fileName}</p>
                    <p className="text-xs text-foreground-400">{rows.length} linha(s) identificada(s)</p>
                  </div>
                </div>
                <button
                  onClick={() => inputRef.current?.click()}
                  className="text-xs font-medium text-primary-600 hover:text-primary-700 transition-colors cursor-pointer whitespace-nowrap flex-shrink-0"
                >
                  Trocar arquivo
                </button>
              </div>

              {missing.length > 0 && (
                <div className="mb-3 bg-accent-50 border border-accent-200 rounded-lg p-3">
                  <p className="text-xs font-semibold text-accent-700 mb-1">Colunas obrigatórias ausentes:</p>
                  <p className="text-xs text-accent-700">{missing.join(', ')}</p>
                </div>
              )}

              {previewHeaders.length > 0 && (
                <div className="mb-4 overflow-x-auto">
                  <table className="w-full text-xs border border-background-200/70 rounded-lg overflow-hidden">
                    <thead>
                      <tr className="bg-background-100">
                        {previewHeaders.map((h) => (
                          <th key={h} className="px-2 py-1.5 text-left text-[10px] uppercase tracking-wide text-foreground-400 font-semibold whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {preview.map((row, i) => (
                        <tr key={i} className="border-t border-background-100">
                          {previewHeaders.map((h) => (
                            <td key={h} className="px-2 py-1.5 text-foreground-600 truncate max-w-[140px]">
                              {row[h]}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {summary && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-4">
                  <p className="text-xs font-semibold text-green-700 mb-1">
                    Importação concluída: {summary.created} criado(s), {summary.updated} atualizado(s)
                  </p>
                  {summary.errors.length > 0 && (
                    <div className="mt-2 max-h-32 overflow-y-auto space-y-1">
                      {summary.errors.slice(0, 20).map((e, i) => (
                        <p key={i} className="text-[11px] text-accent-700">• {e}</p>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 px-5 py-4 border-t border-background-200/70">
          <button
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            {summary ? 'Concluir' : 'Cancelar'}
          </button>
          {!summary && (
            <button
              onClick={runImport}
              disabled={!rows || rows.length === 0 || importing}
              className="px-5 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              {importing ? 'Importando...' : 'Importar'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
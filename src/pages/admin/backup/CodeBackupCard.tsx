import { useEffect, useState } from 'react';
import { formatDateTime } from '@/utils/text';
import { formatBytes, useCodeBackup } from '@/hooks/useCodeBackup';

function FileList({ title, files, tone }: { title: string; files: string[]; tone: string }) {
  if (!files.length) return null;
  return (
    <div>
      <p className={`text-[11px] font-semibold mb-1 ${tone}`}>{title}</p>
      <ul className="space-y-0.5">
        {files.slice(0, 12).map((file) => (
          <li key={file} className="text-[11px] font-mono text-foreground-600 break-all">
            {file}
          </li>
        ))}
      </ul>
      {files.length > 12 && (
        <p className="text-[11px] text-foreground-400 mt-1">+ {files.length - 12} arquivo(s)</p>
      )}
    </div>
  );
}

export default function CodeBackupCard() {
  const {
    agentUrl,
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
    clearNotice,
  } = useCodeBackup();

  const [selected, setSelected] = useState('');
  const [confirmText, setConfirmText] = useState('');

  useEffect(() => {
    if (backups.length && !backups.some((backup) => backup.name === selected)) {
      setSelected(backups[0].name);
      setConfirmText('');
    }
  }, [backups, selected]);

  const current = backups.find((backup) => backup.name === selected) || null;
  const busy = creating || testing || restoring;
  const confirmed = confirmText.trim().toUpperCase() === 'RESTAURAR';
  const missingRequired = report ? report.required.filter((item) => !item.present) : [];

  const handleRestore = async () => {
    if (!current || !confirmed) return;
    const result = await restore(current.name);
    if (result) setConfirmText('');
  };

  return (
    <section className="bg-background-50 border border-background-200/70 rounded-xl p-5">
      <div className="flex items-start gap-3 mb-4">
        <span className="w-11 h-11 rounded-full flex items-center justify-center bg-secondary-100 text-secondary-700 flex-shrink-0">
          <i className="ri-code-s-slash-line text-lg"></i>
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-heading font-semibold text-foreground-900 text-base">
              Backup do código (.zip)
            </h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-background-100 border border-background-200/70 text-[10px] font-semibold uppercase tracking-wide text-foreground-500">
              <i className="ri-computer-line"></i> somente local
            </span>
          </div>
          <p className="text-xs text-foreground-500 mt-1 leading-relaxed">
            Gera um .zip com o código-fonte do projeto (sem <code>node_modules</code>,{' '}
            <code>out</code>, <code>.env</code> e <code>.git</code>), valida o arquivo e permite
            restaurar o código. Funciona apenas na versão local do site, porque quem lê os arquivos
            é o agente nesta máquina.
          </p>
        </div>
      </div>

      {checking && (
        <p className="text-xs text-foreground-500 flex items-center gap-2">
          <span className="w-4 h-4 flex items-center justify-center animate-spin">
            <i className="ri-loader-4-line"></i>
          </span>
          Verificando o agente local...
        </p>
      )}

      {!checking && online === false && (
        <div className="rounded-lg border border-background-200/70 bg-background-100 p-3">
          <p className="text-xs font-semibold text-foreground-700">
            Indisponível aqui (versão publicada na internet).
          </p>
          <p className="text-xs text-foreground-500 mt-1 leading-relaxed">
            O backup e a restauração do código usam os arquivos desta máquina. Abra o painel em{' '}
            <span className="font-mono">http://localhost:3050</span> ou{' '}
            <span className="font-mono">http://&lt;IP-da-máquina&gt;:3050</span>, com o agente
            ligado:
          </p>
          <p className="font-mono text-xs text-foreground-700 mt-1.5">
            pm2 restart motos02 motos02-deploy-agent
          </p>
          <p className="text-[11px] text-foreground-400 mt-2 break-all">Endereço usado: {agentUrl}</p>
        </div>
      )}

      {!checking && online === true && (
        <div className="space-y-4">
          {notice && (
            <div className="px-3 py-2.5 rounded-lg text-xs bg-green-50 text-green-700 border border-green-200 flex items-start gap-2">
              <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                <i className="ri-checkbox-circle-line"></i>
              </span>
              <span className="flex-1">{notice}</span>
              <button
                onClick={clearNotice}
                className="w-5 h-5 flex items-center justify-center cursor-pointer"
              >
                <i className="ri-close-line"></i>
              </button>
            </div>
          )}

          {error && (
            <div className="px-3 py-2.5 rounded-lg text-xs bg-red-50 text-red-700 border border-red-200 flex items-start gap-2">
              <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                <i className="ri-error-warning-line"></i>
              </span>
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={create}
              disabled={busy}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-secondary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-secondary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              {creating ? (
                <>
                  <span className="w-4 h-4 flex items-center justify-center animate-spin">
                    <i className="ri-loader-4-line"></i>
                  </span>
                  Gerando e baixando...
                </>
              ) : (
                <>
                  <span className="w-4 h-4 flex items-center justify-center">
                    <i className="ri-archive-drawer-line"></i>
                  </span>
                  Fazer backup do código
                </>
              )}
            </button>
            <button
              onClick={refresh}
              disabled={busy}
              className="inline-flex items-center gap-2 px-3 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="w-4 h-4 flex items-center justify-center">
                <i className="ri-refresh-line"></i>
              </span>
              Atualizar lista
            </button>
            <span className="text-[11px] text-foreground-400">
              {backups.length} backup(s) · últimos arquivos em <code>backups/code</code>
            </span>
          </div>

          {backups.length === 0 ? (
            <p className="text-xs text-foreground-500">
              Nenhum backup de código ainda. Clique em <strong>Fazer backup do código</strong> para
              criar o primeiro.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <label className="text-xs font-medium text-foreground-600 whitespace-nowrap" htmlFor="code_backup_select">
                  Backup:
                </label>
                <select
                  id="code_backup_select"
                  value={selected}
                  onChange={(event) => {
                    setSelected(event.target.value);
                    setConfirmText('');
                  }}
                  disabled={busy}
                  className="flex-1 min-w-0 text-xs px-3 py-2 rounded-lg border border-background-200/70 bg-background-100 text-foreground-700"
                >
                  {backups.map((backup) => (
                    <option key={backup.name} value={backup.name}>
                      {backup.name} · {formatBytes(backup.size)} · {formatDateTime(backup.createdAt)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => current && download(current.name)}
                  disabled={!current || busy}
                  className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className="w-4 h-4 flex items-center justify-center">
                    <i className="ri-download-2-line"></i>
                  </span>
                  Baixar .zip
                </button>
                <button
                  onClick={() => current && test(current.name)}
                  disabled={!current || busy}
                  className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                >
                  {testing ? (
                    <>
                      <span className="w-4 h-4 flex items-center justify-center animate-spin">
                        <i className="ri-loader-4-line"></i>
                      </span>
                      Testando...
                    </>
                  ) : (
                    <>
                      <span className="w-4 h-4 flex items-center justify-center">
                        <i className="ri-stethoscope-line"></i>
                      </span>
                      Testar (sem alterar)
                    </>
                  )}
                </button>
                {current && (
                  <span className="text-[11px] text-foreground-400">
                    {formatDateTime(current.createdAt)} · {formatBytes(current.size)}
                  </span>
                )}
              </div>

              {report && (
                <div className="rounded-lg border border-background-200/70 bg-background-100 p-3 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-foreground-700">Resultado do teste</span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        missingRequired.length
                          ? 'bg-red-100 text-red-700'
                          : 'bg-green-100 text-green-700'
                      }`}
                    >
                      <i className={missingRequired.length ? 'ri-error-warning-line' : 'ri-shield-check-line'}></i>
                      {missingRequired.length
                        ? `Faltam: ${missingRequired.map((item) => item.name).join(', ')}`
                        : 'Arquivos essenciais presentes'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { label: 'Novos', value: report.summary.new },
                      { label: 'Alterados', value: report.summary.changed },
                      { label: 'Iguais', value: report.summary.unchanged },
                      { label: 'Só no projeto', value: report.summary.localOnly },
                    ].map((item) => (
                      <div key={item.label} className="bg-background-50 rounded-lg px-3 py-2 border border-background-200/60">
                        <p className="text-[10px] uppercase tracking-wide text-foreground-400">{item.label}</p>
                        <p className="text-sm font-semibold text-foreground-900 tabular-nums">
                          {item.value.toLocaleString('pt-BR')}
                        </p>
                      </div>
                    ))}
                  </div>

                  <p className="text-[11px] text-foreground-500 leading-relaxed">
                    {report.count.toLocaleString('pt-BR')} arquivo(s) no .zip ·{' '}
                    {formatBytes(report.totalBytes)}. “Só no projeto” são arquivos atuais que não
                    estão nesse backup (não são apagados ao restaurar).
                  </p>

                  <div className="grid sm:grid-cols-3 gap-3">
                    <FileList title="Serão criados" files={report.created} tone="text-green-700" />
                    <FileList title="Serão sobrescritos" files={report.changed} tone="text-accent-700" />
                    <FileList title="Só no projeto" files={report.localOnly} tone="text-foreground-500" />
                  </div>
                </div>
              )}

              <div className="rounded-lg border border-accent-200/70 bg-accent-100/40 p-3 space-y-3">
                <div className="flex items-start gap-2">
                  <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5 text-accent-700">
                    <i className="ri-alert-line"></i>
                  </span>
                  <p className="text-xs leading-relaxed text-accent-900">
                    Restaurar sobrescreve os arquivos atuais com os do .zip. Antes disso, o agente
                    cria automaticamente um backup do estado atual. <code>.env</code>,{' '}
                    <code>node_modules</code>, <code>out</code> e <code>.git</code> nunca são
                    tocados.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <input
                    value={confirmText}
                    onChange={(event) => setConfirmText(event.target.value)}
                    disabled={busy}
                    placeholder="Digite RESTAURAR para confirmar"
                    className="flex-1 min-w-0 text-xs px-3 py-2 rounded-lg border border-background-200/70 bg-background-50 text-foreground-700"
                  />
                  <button
                    onClick={handleRestore}
                    disabled={!current || !confirmed || busy}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-accent-500 text-background-50 hover:bg-accent-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {restoring ? (
                      <>
                        <span className="w-4 h-4 flex items-center justify-center animate-spin">
                          <i className="ri-loader-4-line"></i>
                        </span>
                        Restaurando...
                      </>
                    ) : (
                      <>
                        <span className="w-4 h-4 flex items-center justify-center">
                          <i className="ri-restart-line"></i>
                        </span>
                        Restaurar este backup
                      </>
                    )}
                  </button>
                </div>
              </div>

              {restoreResult && (
                <div className="rounded-lg border border-green-200 bg-green-50 p-3 space-y-2">
                  <p className="text-xs font-semibold text-green-700 flex items-center gap-2">
                    <i className="ri-checkbox-circle-line"></i>
                    {restoreResult.written.toLocaleString('pt-BR')} arquivo(s) restaurado(s) de{' '}
                    {restoreResult.restored}
                  </p>
                  <p className="text-[11px] text-green-700/90">
                    Backup de segurança do estado anterior: <code>{restoreResult.safetyBackup}</code>
                  </p>
                  {restoreResult.gitChanges.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold text-green-700 mt-1">
                        Alterações no Git depois da restauração:
                      </p>
                      <ul className="mt-1 space-y-0.5 max-h-40 overflow-y-auto">
                        {restoreResult.gitChanges.map((change) => (
                          <li
                            key={`${change.status}-${change.path}`}
                            className="text-[11px] font-mono text-foreground-600 break-all"
                          >
                            <span className="text-foreground-400">{change.status}</span> {change.path}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

import { useEffect, useState } from 'react';
import AdminLayout from '@/components/feature/AdminLayout';
import ConfirmDialog from '@/components/base/ConfirmDialog';
import { useDeployAgent, type DeployChange } from '@/hooks/useDeployAgent';
import { formatDateTime } from '@/utils/text';

const STATUS_LABEL: Record<string, string> = {
  M: 'modificado',
  A: 'adicionado',
  D: 'removido',
  R: 'renomeado',
  C: 'copiado',
  U: 'conflito',
  '??': 'novo',
  '!!': 'ignorado',
};

function describeStatus(code: string): string {
  return STATUS_LABEL[code] || code;
}

function statusColor(code: string): string {
  if (code === 'D') return 'bg-red-100 text-red-700';
  if (code === '??' || code === 'A') return 'bg-green-100 text-green-700';
  if (code === 'U') return 'bg-red-100 text-red-700';
  return 'bg-accent-100 text-accent-900';
}

function defaultMessage(): string {
  return `Publicado pelo painel - ${new Date().toLocaleString('pt-BR')}`;
}

export default function AdminDeploy() {
  const {
    agentUrl,
    status,
    result,
    error,
    loadingStatus,
    deploying,
    online,
    refresh,
    deploy,
  } = useDeployAgent();

  const [message, setMessage] = useState(defaultMessage);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(() => {
      if (!deploying) refresh();
    }, 20000);
    return () => window.clearInterval(timer);
  }, [refresh, deploying]);

  const changes = status?.changes || [];
  const visible: DeployChange[] = changes.slice(0, 15);
  const hiddenCount = Math.max(0, changes.length - visible.length);

  const ahead = status?.ahead || 0;
  const behind = status?.behind || 0;

  const handleConfirm = async () => {
    setConfirmOpen(false);
    const outcome = await deploy(message);
    if (outcome?.ok) {
      setMessage(defaultMessage());
      refresh(true);
    }
  };

  return (
    <AdminLayout>
      <div className="p-4 md:p-6 max-w-4xl">
        <div className="mb-6">
          <h1 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-1">
            Deploy / Publicar
          </h1>
          <p className="text-sm text-foreground-500">
            Envia o código deste computador para o repositório do GitHub com um clique
            (git add, commit e push).
          </p>
        </div>

        {error && (
          <div className="mb-6 px-4 py-3 rounded-lg text-sm bg-red-50 text-red-700 border border-red-200 flex items-start gap-2">
            <span className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
              <i className="ri-error-warning-line"></i>
            </span>
            <span>{error}</span>
          </div>
        )}

        {/* Agente local */}
        <section className="bg-background-50 border border-background-200/70 rounded-xl p-5 mb-6">
          <div className="flex items-start gap-3">
            <span
              className={`w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0 ${
                online ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'
              }`}
            >
              <i className={online ? 'ri-cloud-line text-lg' : 'ri-cloud-off-line text-lg'}></i>
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-heading font-semibold text-foreground-900 text-base">
                Agente de deploy {online === null ? '' : online ? 'conectado' : 'desconectado'}
              </h2>
              <p className="text-xs text-foreground-500 mt-1 leading-relaxed break-all">
                Endereço: <span className="font-mono text-foreground-700">{agentUrl}</span>
                {' · '}o site repassa automaticamente para o agente local na porta 3060, então
                funciona neste computador e também quando o painel é aberto por outro dispositivo da rede.
              </p>
              {online === false && (
                <div className="mt-3 text-xs text-foreground-600 bg-background-100 border border-background-200/70 rounded-lg p-3 leading-relaxed">
                  <p className="font-semibold text-foreground-800 mb-1">
                    No computador onde o site está instalado:
                  </p>
                  <p className="font-mono">npm run deploy:agent</p>
                  <p className="mt-1">ou, com o PM2 já configurado:</p>
                  <p className="font-mono">pm2 restart motos02 motos02-deploy-agent</p>
                  <p className="mt-2 text-foreground-500">
                    Depois de mudar o vite.config.ts é preciso reiniciar o site (pm2 restart motos02).
                  </p>
                </div>
              )}
            </div>
            <div className="flex flex-col items-end gap-2 flex-shrink-0">
              <button
                onClick={() => refresh(true)}
                disabled={loadingStatus || deploying}
                className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                title="Consultar o agente e atualizar as informações do GitHub"
              >
                <span className={`w-4 h-4 flex items-center justify-center ${loadingStatus ? 'animate-spin' : ''}`}>
                  <i className="ri-refresh-line"></i>
                </span>
                Atualizar
              </button>
            </div>
          </div>
        </section>

        {/* Situação do repositório */}
        <section className="bg-background-50 border border-background-200/70 rounded-xl p-5 mb-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="font-heading font-semibold text-foreground-900 text-base">
              Situação do repositório
            </h2>
            {status?.remoteUrl && (
              <a
                href={status.remoteUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-primary-600 hover:text-primary-700"
              >
                <span className="w-4 h-4 flex items-center justify-center"><i className="ri-github-line"></i></span>
                Abrir no GitHub
              </a>
            )}
          </div>

          {!status ? (
            <p className="text-sm text-foreground-500">
              {online === false
                ? 'Sem conexão com o agente de deploy.'
                : 'Carregando informações do repositório…'}
            </p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 mb-4">
                <div className="rounded-lg border border-background-200/70 bg-background-100/60 px-4 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-foreground-500">Branch</p>
                  <p className="font-mono text-sm text-foreground-900 mt-1">{status.branch || '—'}</p>
                </div>
                <div className="rounded-lg border border-background-200/70 bg-background-100/60 px-4 py-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-foreground-500">Sincronização</p>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                    {ahead > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent-100 text-accent-900 text-[11px] font-semibold">
                        {ahead} para enviar
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-100 text-green-700 text-[11px] font-semibold">
                        <i className="ri-check-line text-[10px]"></i> enviado
                      </span>
                    )}
                    {behind > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-background-200 text-foreground-700 text-[11px] font-semibold">
                        {behind} atrás do GitHub
                      </span>
                    )}
                    {ahead === 0 && behind === 0 && (
                      <span className="text-xs text-foreground-500">local e GitHub iguais</span>
                    )}
                  </div>
                </div>
              </div>

              {status.lastCommit && (
                <div className="rounded-lg border border-background-200/70 px-4 py-3 mb-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-foreground-500">
                    Último commit
                  </p>
                  <p className="text-sm text-foreground-900 mt-1 break-words">
                    <span className="font-mono text-xs text-foreground-500 mr-2">{status.lastCommit.short}</span>
                    {status.lastCommit.subject}
                  </p>
                  <p className="text-xs text-foreground-500 mt-1">
                    {status.lastCommit.author} · {formatDateTime(status.lastCommit.date)}
                  </p>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-foreground-500">
                    Alterações pendentes
                  </p>
                  <span className="text-xs text-foreground-500">
                    {changes.length === 0 ? 'nenhuma' : `${changes.length} arquivo(s)`}
                  </span>
                </div>
                {changes.length === 0 ? (
                  <p className="text-sm text-foreground-500">
                    Nada para publicar. O código local já está igual ao do GitHub.
                  </p>
                ) : (
                  <ul className="rounded-lg border border-background-200/70 divide-y divide-background-200/60 max-h-72 overflow-auto">
                    {visible.map((change) => (
                      <li key={`${change.status}-${change.path}`} className="flex items-center gap-2 px-3 py-1.5">
                        <span
                          className={`inline-flex items-center justify-center px-1.5 py-0.5 rounded text-[10px] font-semibold font-mono flex-shrink-0 ${statusColor(change.status)}`}
                          title={describeStatus(change.status)}
                        >
                          {change.status}
                        </span>
                        <span className="font-mono text-xs text-foreground-700 truncate" title={change.path}>
                          {change.path}
                        </span>
                      </li>
                    ))}
                    {hiddenCount > 0 && (
                      <li className="px-3 py-1.5 text-xs text-foreground-500">
                        … e mais {hiddenCount} arquivo(s).
                      </li>
                    )}
                  </ul>
                )}
              </div>
            </>
          )}
        </section>

        {/* Publicar */}
        <section className="bg-background-50 border border-background-200/70 rounded-xl p-5 mb-6">
          <div className="flex items-start gap-3 mb-4">
            <span className="w-11 h-11 rounded-full flex items-center justify-center bg-primary-100 text-primary-700 flex-shrink-0">
              <i className="ri-rocket-2-line text-lg"></i>
            </span>
            <div>
              <h2 className="font-heading font-semibold text-foreground-900 text-base">Publicar no GitHub</h2>
              <p className="text-xs text-foreground-500 mt-1 leading-relaxed">
                Tudo o que estiver salvo na pasta do projeto (fora do .gitignore) será commitado e enviado
                para o repositório remoto.
              </p>
            </div>
          </div>

          <label className="block text-[11px] font-semibold uppercase tracking-wide text-foreground-500 mb-1.5">
            Mensagem do commit
          </label>
          <input
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            maxLength={200}
            placeholder="Descreva o que foi alterado"
            className="w-full px-3 py-2.5 rounded-lg border border-background-200/70 bg-background-50 text-sm text-foreground-800 focus:outline-none focus:ring-2 focus:ring-primary-200 mb-4"
          />

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setConfirmOpen(true)}
              disabled={deploying || online === false || changes.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              {deploying ? (
                <>
                  <span className="w-4 h-4 flex items-center justify-center animate-spin">
                    <i className="ri-loader-4-line"></i>
                  </span>
                  Publicando…
                </>
              ) : (
                <>
                  <span className="w-4 h-4 flex items-center justify-center"><i className="ri-upload-cloud-2-line"></i></span>
                  Publicar agora
                </>
              )}
            </button>
            {changes.length === 0 && !deploying && status && (
              <span className="text-xs text-foreground-500">Não há alterações para enviar.</span>
            )}
          </div>
        </section>

        {/* Resultado */}
        {result && (
          <section
            className={`rounded-xl border p-5 mb-6 ${
              result.ok ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'
            }`}
          >
            <div className="flex items-start gap-3 mb-3">
              <span
                className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                  result.ok ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                }`}
              >
                <i className={result.ok ? 'ri-checkbox-circle-line text-lg' : 'ri-error-warning-line text-lg'}></i>
              </span>
              <div className="min-w-0">
                <h2 className="font-heading font-semibold text-foreground-900 text-base">
                  {result.ok ? 'Deploy concluído' : 'O deploy falhou'}
                </h2>
                <p className={`text-sm mt-1 ${result.ok ? 'text-green-700' : 'text-red-700'}`}>
                  {result.summary}
                </p>
              </div>
            </div>
            <div className="space-y-2">
              {result.steps.map((step, index) => (
                <div key={`${index}-${step.label}`} className="rounded-lg bg-background-50/80 border border-background-200/60 p-3">
                  <p className="text-xs font-semibold text-foreground-800 flex items-center gap-1.5">
                    <span className={step.ok ? 'text-green-600' : 'text-red-600'}>
                      <i className={step.ok ? 'ri-check-line' : 'ri-close-line'}></i>
                    </span>
                    {step.label}
                  </p>
                  <pre className="mt-1 text-[11px] leading-relaxed text-foreground-600 whitespace-pre-wrap break-words font-mono">
                    {step.output}
                  </pre>
                </div>
              ))}
            </div>
          </section>
        )}

        {confirmOpen && (
          <ConfirmDialog
            title="Publicar no GitHub?"
            message={`Serão enviados ${changes.length} arquivo(s) alterado(s) com a mensagem "${message}".`}
            confirmLabel="Publicar"
            danger={false}
            busy={deploying}
            onConfirm={handleConfirm}
            onClose={() => setConfirmOpen(false)}
          />
        )}
      </div>
    </AdminLayout>
  );
}

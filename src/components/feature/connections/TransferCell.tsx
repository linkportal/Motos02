import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useChannelSync } from '@/hooks/useChannelSync';
import { useWixIntegration } from '@/hooks/useWixIntegration';
import type { ChannelSite } from '@/hooks/useChannelSites';

interface TransferCellProps {
  site: ChannelSite;
  mode: 'send' | 'receive';
  storeCode?: string;
  onResult: (type: 'success' | 'error', text: string) => void;
  /** Chamado após um envio/recebimento bem-sucedido (marca o timestamp). */
  onDone?: () => void;
  /** Canais de compra não têm API de catálogo: a página informa o que fazer. */
  onPurchaseTransfer?: (site: ChannelSite) => Promise<{ ok: boolean; error?: string }>;
}

const btn =
  'inline-flex items-center justify-center w-7 h-7 rounded-md border border-background-200/70 bg-background-50 text-foreground-500 hover:text-primary-600 hover:border-primary-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer';

/**
 * Botão de ENVIAR / RECEBER de uma conexão, usado como coluna própria na grade
 * de Sincronização de Canais. O que é enviado/recebido é definido em
 * "Sincronização por Assunto".
 */
export default function TransferCell({
  site,
  mode,
  storeCode,
  onResult,
  onDone,
  onPurchaseTransfer,
}: TransferCellProps) {
  const wix = useWixIntegration();
  const sync = useChannelSync(site.channelKey, storeCode, site.id);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const icon = mode === 'send' ? 'ri-upload-cloud-2-line' : 'ri-download-cloud-2-line';
  const label = mode === 'send' ? 'Enviar' : 'Receber';

  if (site.channelType === 'purchase') {
    return (
      <button
        type="button"
        disabled={busy}
        title={`${label} do canal de compra`}
        onClick={async () => {
          if (!onPurchaseTransfer) {
            onResult('error', 'Sincronização de compras indisponível nesta conexão.');
            return;
          }
          setBusy(true);
          const res = await onPurchaseTransfer(site);
          setBusy(false);
          if (res.ok) {
            setDone(true);
            onResult('success', `${label} concluído para "${site.name}".`);
            onDone?.();
          } else {
            onResult('error', res.error || `Falha ao ${label.toLowerCase()} "${site.name}".`);
          }
        }}
        className={btn}
      >
        {busy ? (
          <span className="w-3.5 h-3.5 flex items-center justify-center animate-spin">
            <i className="ri-loader-4-line text-sm"></i>
          </span>
        ) : done ? (
          <i className="ri-checkbox-circle-line text-sm text-green-600"></i>
        ) : (
          <i className={`${icon} text-sm`}></i>
        )}
      </button>
    );
  }

  if (site.channelKey === 'whatsapp') {
    return (
      <Link
        to="/admin/crm/inbox"
        className={btn}
        title={`Abrir o Inbox do CRM para ${mode === 'send' ? 'enviar' : 'receber'} pelo WhatsApp`}
      >
        <i className={`${icon} text-sm`}></i>
      </Link>
    );
  }

  const run = async () => {
    setBusy(true);
    if (site.channelKey === 'wix') {
      const res = await wix.sync('products');
      setBusy(false);
      if (!res.ok) onResult('error', res.error || `Falha ao sincronizar o Wix (${label.toLowerCase()}).`);
      else {
        setDone(true);
        onResult('success', `Wix sincronizado (${label.toLowerCase()}) para "${site.name}".`);
        onDone?.();
      }
      return;
    }
    const ok = mode === 'send' ? await sync.push() : await sync.pull();
    setBusy(false);
    if (ok) {
      setDone(true);
      onResult('success', `${label} concluído para "${site.name}".`);
      onDone?.();
    } else {
      onResult('error', sync.error || `Falha ao ${label.toLowerCase()} "${site.name}".`);
    }
  };

  return (
    <button
      type="button"
      onClick={run}
      disabled={busy}
      className={btn}
      title={`${label} — ${site.name}`}
    >
      {busy ? (
        <span className="w-3.5 h-3.5 flex items-center justify-center animate-spin">
          <i className="ri-loader-4-line text-sm"></i>
        </span>
      ) : done ? (
        <i className="ri-checkbox-circle-line text-sm text-green-600"></i>
      ) : (
        <i className={`${icon} text-sm`}></i>
      )}
    </button>
  );
}
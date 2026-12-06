import AdminLayout from '@/components/feature/AdminLayout';
import WhatsAppCard from '@/pages/admin/channels/components/WhatsAppCard';
import ChannelGuide from '@/pages/admin/channels/components/ChannelGuide';
import ChannelIndicators from '@/pages/admin/purchase-channels/components/ChannelIndicators';

/**
 * Lembretes de Canais: aqui ficam TODOS os resumos que não devem aparecer em
 * cima das grades — os totais de canais (cadastro, acesso e assuntos), a
 * configuração do WhatsApp do CRM e os guias de cada canal.
 *
 * Regra do sistema: grade é 100% tabela; cartão, total e lembrete moram aqui.
 */
export default function AdminChannelReminders() {
  return (
    <AdminLayout>
      <div className="p-4 md:p-6 max-w-5xl">
        <div className="mb-6">
          <h1 className="font-heading font-bold text-2xl md:text-3xl text-foreground-900 mb-1">Lembretes</h1>
          <p className="text-sm text-foreground-500">
            Totais, pendências e o passo a passo de cada canal. A tela de Canais fica só com a tabela.
          </p>
        </div>

        <ChannelIndicators />

        <WhatsAppCard />

        <ChannelGuide />
      </div>
    </AdminLayout>
  );
}
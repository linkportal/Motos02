import AdminLayout from '@/components/feature/AdminLayout';
import ChannelsTablePanel from '@/pages/admin/channels/components/ChannelsTablePanel';

/**
 * CANAIS — uma linha por CANAL.
 *
 * Canal e site são o mesmo registro: nome, ID, chave, país, moeda, histórico de
 * código e as cinco tabelas (Produtos, Categorias, Inbox, Contatos, Pedidos)
 * pertencem a ele. Não há mais cadastro de "site" separado.
 */
export default function AdminChannelsHub() {
  return (
    <AdminLayout>
      <ChannelsTablePanel />
    </AdminLayout>
  );
}
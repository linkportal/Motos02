import { Navigate } from 'react-router-dom';

/**
 * A sincronização de compras foi unificada com a de vendas: as duas são
 * CONEXÕES de canal. Esta rota antiga apenas redireciona para a grade única.
 */
export default function PurchaseChannelsSync() {
  return <Navigate to="/admin/channels/sync" replace />;
}
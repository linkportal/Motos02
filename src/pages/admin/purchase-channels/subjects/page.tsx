import { Navigate } from 'react-router-dom';

/**
 * As tabelas afetadas (assuntos) são as mesmas para vendas e compras.
 * Esta rota antiga redireciona para a grade única de assuntos.
 */
export default function PurchaseChannelSubjects() {
  return <Navigate to="/admin/channels/subjects" replace />;
}
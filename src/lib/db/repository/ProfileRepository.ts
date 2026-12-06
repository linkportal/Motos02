import type { IDataTransport } from '@/lib/db/transport/IDataTransport';

/**
 * Dados de contato/entrega salvos no perfil do usuário.
 * São usados para pré-preencher o checkout nas próximas compras.
 */
export interface ProfileContact {
  name?: string;
  email?: string;
  phone?: string;
  cpf?: string;
  cep?: string;
  address?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
}

export interface UserProfile extends ProfileContact {
  id?: string;
  role?: string;
  created_at?: string;
}

/**
 * ProfileRepository — encapsula leitura/escrita do cadastro do usuário na
 * tabela única `contacts` (a coluna `user_id` liga o contato à conta de login).
 * Usado pelo hook de autenticação (papel admin) e pelo checkout
 * (dados de contato para pré-preencher e salvar).
 */
export class ProfileRepository {
  private transport: IDataTransport;

  constructor(transport: IDataTransport) {
    this.transport = transport;
  }

  async getRole(userId: string): Promise<string | null> {
    const row = await this.transport.selectSingle('contacts', 'user_id', userId, 'role');
    return (row as { role?: string } | null)?.role ?? null;
  }

  async getProfile(userId: string): Promise<UserProfile | null> {
    const row = (await this.transport.selectSingle('contacts', 'user_id', userId, '*')) as
      | (UserProfile & { user_id?: string; document?: string | null; cpf?: string | null })
      | null;
    if (!row) return null;
    return {
      ...row,
      id: row.user_id || row.id,
      cpf: row.cpf || row.document || '',
    };
  }

  async createProfile(
    userId: string,
    role = 'user',
    extra: Record<string, unknown> = {}
  ): Promise<unknown> {
    const { cpf, ...rest } = extra as Record<string, unknown> & { cpf?: string };
    const payload: Record<string, unknown> = {
      user_id: userId,
      role,
      plataforma: 'Loja',
      canal: 'Site',
      ...rest,
      ...(cpf ? { document: cpf } : {}),
      updated_at: new Date().toISOString(),
    };
    try {
      return await this.transport.insert('contacts', payload);
    } catch {
      // Contato já existe (ou e-mail ainda não confirmado) — atualiza só o que veio
      return this.transport.update('contacts', payload, { user_id: userId });
    }
  }

  async saveContactInfo(userId: string, data: ProfileContact): Promise<void> {
    const { cpf, ...rest } = data;
    const payload: Record<string, unknown> = {
      ...rest,
      ...(cpf ? { document: cpf } : {}),
      updated_at: new Date().toISOString(),
    };
    const updated = await this.transport.update('contacts', payload, { user_id: userId });
    if (Array.isArray(updated) && updated.length === 0) {
      const existing = await this.getProfile(userId);
      await this.transport.insert('contacts', {
        user_id: userId,
        role: existing?.role || 'user',
        plataforma: 'Loja',
        canal: 'Site',
        ...payload,
      });
    }
  }

  async getMyRoleViaEdgeFunction(): Promise<{ role: string; id?: string; email?: string } | null> {
    try {
      const result = await this.transport.invoke('get-my-role', {});
      const data = result as { role?: string; id?: string; email?: string };
      if (data?.role) return { role: data.role, id: data.id, email: data.email };
      return null;
    } catch {
      return null;
    }
  }
}
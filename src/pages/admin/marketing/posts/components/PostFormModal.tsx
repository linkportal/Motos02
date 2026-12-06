import { useMemo, useState } from 'react';
import type { MarketingPost, PostStatus } from '@/hooks/useMarketingPosts';
import { CHANNELS, STATUS_LABELS, channelMeta } from '@/hooks/useMarketingPosts';

interface PostFormModalProps {
  post: MarketingPost | null;
  defaultChannel: string;
  onSave: (post: Partial<MarketingPost>) => Promise<void>;
  onClose: () => void;
}

const STATUS_ORDER: PostStatus[] = ['draft', 'scheduled', 'published'];

export default function PostFormModal({ post, defaultChannel, onSave, onClose }: PostFormModalProps) {
  const [form, setForm] = useState(() => {
    const now = new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16);
    return post
      ? {
          title: post.title || '',
          content: post.content || '',
          image_url: post.image_url || '',
          channel: post.channel || defaultChannel,
          status: post.status,
          scheduled_at: post.scheduled_at ? post.scheduled_at.slice(0, 16) : now,
          hashtags: post.hashtags?.join(', ') || '',
          link: post.link || '',
          author: post.author || '',
        }
      : {
          title: '',
          content: '',
          image_url: '',
          channel: defaultChannel,
          status: 'draft' as PostStatus,
          scheduled_at: now,
          hashtags: '',
          link: '',
          author: 'Equipe E-MotoStore',
        };
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const charCount = useMemo(() => form.content.length, [form.content]);
  const meta = channelMeta(form.channel);

  const handleSubmit = async () => {
    setFormError(null);
    if (!form.title.trim() && !form.content.trim()) {
      setFormError('Informe pelo menos um título ou conteúdo para a postagem.');
      return;
    }
    setSubmitting(true);
    try {
      await onSave({
        id: post?.id,
        title: form.title.trim() || 'Postagem sem título',
        content: form.content.trim(),
        image_url: form.image_url.trim() || null,
        channel: form.channel,
        status: form.status,
        scheduled_at: form.status === 'scheduled' && form.scheduled_at ? new Date(form.scheduled_at).toISOString() : null,
        published_at: form.status === 'published' ? new Date().toISOString() : post?.published_at || null,
        hashtags: form.hashtags.split(',').map((t) => t.trim()).filter(Boolean),
        link: form.link.trim() || null,
        author: form.author.trim() || null,
      });
      onClose();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : 'Erro ao salvar.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls = "w-full px-3 py-2 text-sm bg-background-50 border border-background-200/70 rounded-lg focus:outline-none focus:border-primary-400 text-foreground-900";
  const labelCls = "block text-[10px] uppercase tracking-wide text-foreground-400 mb-1.5";

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose}></div>
      <div className="relative bg-background-50 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-background-200/70 sticky top-0 bg-background-50 z-10">
          <div>
            <h3 className="font-heading font-semibold text-foreground-900 text-lg">
              {post ? 'Editar Postagem' : 'Nova Postagem'}
            </h3>
            <p className="text-xs text-foreground-500">Crie ou edite uma postagem para suas redes sociais</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-background-100 text-foreground-500 cursor-pointer">
            <i className="ri-close-line text-lg"></i>
          </button>
        </div>

        <div className="p-6 space-y-5">
          {formError && (
            <div className="px-4 py-3 rounded-lg text-sm font-medium bg-red-50 text-red-700 border border-red-200 flex items-center gap-2">
              <span className="w-4 h-4 flex items-center justify-center"><i className="ri-error-warning-line"></i></span>
              {formError}
            </div>
          )}

          <div>
            <label className={labelCls}>Título</label>
            <input className={inputCls} placeholder="Ex.: Nova moto elétrica E-Moto X1" value={form.title} onChange={(e) => set('title', e.target.value)} />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className={labelCls}>Conteúdo da Postagem</label>
              <span className="text-[10px] text-foreground-400">{charCount}/500</span>
            </div>
            <textarea
              className={`${inputCls} resize-none`}
              rows={5}
              maxLength={500}
              placeholder="Escreva o texto da postagem..."
              value={form.content}
              onChange={(e) => set('content', e.target.value)}
            ></textarea>
          </div>

          <div>
            <label className={labelCls}>Canal</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CHANNELS.map((c) => (
                <button
                  key={c.value}
                  onClick={() => set('channel', c.value)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    form.channel === c.value
                      ? 'bg-primary-100 border-primary-300 text-primary-800'
                      : 'bg-background-50 border-background-200/70 text-foreground-600 hover:bg-background-100'
                  }`}
                >
                  <span className="w-4 h-4 flex items-center justify-center"><i className={`${c.icon} text-sm`}></i></span>
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className={labelCls}>Imagem (URL)</label>
            <input className={inputCls} placeholder="https://..." value={form.image_url} onChange={(e) => set('image_url', e.target.value)} />
            {form.image_url && (
              <span className="mt-2 inline-block w-48 h-28 rounded-lg overflow-hidden bg-background-100 flex items-center justify-center">
                <img src={form.image_url} alt="Prévia" className="w-full h-full object-cover" />
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Status</label>
              <select className={inputCls} value={form.status} onChange={(e) => set('status', e.target.value as PostStatus)}>
                {STATUS_ORDER.map((s) => (
                  <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Agendar para</label>
              <input
                className={inputCls}
                type="datetime-local"
                value={form.scheduled_at}
                onChange={(e) => set('scheduled_at', e.target.value)}
                disabled={form.status !== 'scheduled'}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Hashtags (separadas por vírgula)</label>
              <input className={inputCls} placeholder="emoto, motoeletrica" value={form.hashtags} onChange={(e) => set('hashtags', e.target.value)} />
            </div>
            <div>
              <label className={labelCls}>Link (opcional)</label>
              <input className={inputCls} placeholder="https://..." value={form.link} onChange={(e) => set('link', e.target.value)} />
            </div>
          </div>

          <div>
            <label className={labelCls}>Autor</label>
            <input className={inputCls} value={form.author} onChange={(e) => set('author', e.target.value)} />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-background-200/70">
          <button onClick={onClose} className="inline-flex items-center px-4 py-2.5 text-sm font-medium text-foreground-600 border border-background-200/70 rounded-lg hover:bg-background-100 transition-colors cursor-pointer whitespace-nowrap">
            Cancelar
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="w-4 h-4 flex items-center justify-center">
              {submitting ? <i className="ri-loader-4-line animate-spin"></i> : <i className="ri-check-line"></i>}
            </span>
            {submitting ? 'Salvando...' : post ? 'Salvar Alterações' : 'Criar Postagem'}
          </button>
        </div>
      </div>
    </div>
  );
}
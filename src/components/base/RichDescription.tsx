import { useMemo } from 'react';

const ALLOWED_TAGS = new Set([
  'P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S',
  'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
  'SPAN', 'DIV', 'BLOCKQUOTE', 'A', 'HR', 'TABLE', 'TBODY', 'THEAD', 'TR', 'TD', 'TH',
]);

const HTML_HINT = /<\/?(p|br|div|span|ul|ol|li|strong|em|b|i|h[1-6]|a|table|tr|td)\b/i;

const PROSE_CLASSES = [
  'text-sm text-foreground-600 leading-relaxed break-words',
  '[&_p]:mb-3 [&_p:last-child]:mb-0',
  '[&_strong]:font-semibold [&_strong]:text-foreground-900',
  '[&_b]:font-semibold [&_b]:text-foreground-900',
  '[&_h1]:font-heading [&_h1]:font-bold [&_h1]:text-base [&_h1]:text-foreground-900 [&_h1]:mt-4 [&_h1]:mb-2',
  '[&_h2]:font-heading [&_h2]:font-bold [&_h2]:text-base [&_h2]:text-foreground-900 [&_h2]:mt-4 [&_h2]:mb-2',
  '[&_h3]:font-heading [&_h3]:font-semibold [&_h3]:text-sm [&_h3]:text-foreground-900 [&_h3]:mt-3 [&_h3]:mb-1.5',
  '[&_ul]:list-disc [&_ul]:pl-5 [&_ul]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:mb-3',
  '[&_li]:mb-1',
  '[&_a]:text-primary-600 [&_a]:underline [&_a]:break-all',
  '[&_hr]:my-4 [&_hr]:border-background-200',
  '[&_table]:w-full [&_table]:text-xs [&_td]:py-1.5 [&_td]:pr-3 [&_td]:align-top',
].join(' ');

/** Remove tags e atributos perigosos do HTML vindo do canal/importação. */
function sanitizeHtml(raw: string): string {
  if (typeof window === 'undefined' || typeof window.DOMParser === 'undefined') return '';
  const doc = new window.DOMParser().parseFromString(raw, 'text/html');

  const clean = (node: Element) => {
    const children = Array.from(node.children);
    for (const el of children) {
      const tag = el.tagName.toUpperCase();
      if (!ALLOWED_TAGS.has(tag)) {
        const text = doc.createTextNode(el.textContent || '');
        el.replaceWith(text);
        continue;
      }
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase();
        const keepHref = tag === 'A' && name === 'href' && /^https?:\/\//i.test(attr.value);
        if (!keepHref) el.removeAttribute(attr.name);
      }
      clean(el);
    }
  };

  clean(doc.body);
  return doc.body.innerHTML;
}

interface RichDescriptionProps {
  text?: string | null;
  className?: string;
}

/**
 * Mostra a descrição do anúncio do jeito certo:
 * HTML de canal (Wix etc.) é sanitizado e formatado; texto puro vira parágrafos.
 */
export default function RichDescription({ text, className = '' }: RichDescriptionProps) {
  const value = (text || '').trim();
  const isHtml = useMemo(() => HTML_HINT.test(value), [value]);
  const safeHtml = useMemo(() => (isHtml ? sanitizeHtml(value) : ''), [isHtml, value]);

  if (!value) {
    return <p className={`text-sm text-foreground-400 italic ${className}`}>Sem descrição cadastrada.</p>;
  }

  if (isHtml) {
    return (
      <div
        className={`${PROSE_CLASSES} ${className}`}
        dangerouslySetInnerHTML={{ __html: safeHtml }}
      />
    );
  }

  const paragraphs = value.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const blocks = paragraphs.length ? paragraphs : [value];

  return (
    <div className={`space-y-3 ${className}`}>
      {blocks.map((block, i) => (
        <p key={i} className="text-sm text-foreground-600 leading-relaxed break-words whitespace-pre-line">
          {block}
        </p>
      ))}
    </div>
  );
}
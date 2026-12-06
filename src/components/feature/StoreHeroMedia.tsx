import { useStoreProfile } from '@/hooks/useStoreProfile';

interface StoreHeroMediaProps {
  /** Imagem padrão da vitrine, usada enquanto o admin não envia capa/vídeo. */
  fallbackSrc: string;
  alt: string;
  className?: string;
}

/**
 * Mídia do banner principal da vitrine. Puxa a capa e o vídeo cadastrados na
 * Plataforma (Loja) ativa em Admin → Configurações → Sistema.
 */
export default function StoreHeroMedia({ fallbackSrc, alt, className }: StoreHeroMediaProps) {
  const { profile } = useStoreProfile();
  const cls = className || 'w-full h-full object-cover object-center';
  const mediaAlt = `${profile.name} - ${alt}`;

  if (profile.videoUrl) {
    return (
      <video
        src={profile.videoUrl}
        poster={profile.coverUrl || fallbackSrc}
        autoPlay
        muted
        loop
        playsInline
        aria-label={mediaAlt}
        className={cls}
      />
    );
  }

  return (
    <img
      src={profile.coverUrl || fallbackSrc}
      alt={mediaAlt}
      title={mediaAlt}
      className={cls}
    />
  );
}
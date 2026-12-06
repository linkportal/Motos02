import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useStoreProfile } from '@/hooks/useStoreProfile';
import StoreHeroMedia from '@/components/feature/StoreHeroMedia';

const slides = [
  {
    id: 1,
    title: 'O Futuro é Elétrico',
    subtitle: 'Conheça a nova Volt R1',
    description: 'Design futurista, autonomia de 200km e performance de esportiva. A revolução da mobilidade começa aqui.',
    cta: 'Ver Modelo',
    image: 'https://readdy.ai/api/search-image?query=Futuristic%20electric%20motorcycle%20in%20motion%20on%20a%20dark%20asphalt%20road%20at%20sunset%2C%20neon%20green%20light%20trails%2C%20dramatic%20cinematic%20lighting%2C%20speed%20and%20movement%2C%20minimalist%20urban%20background%2C%20professional%20automotive%20photography%2C%20powerful%20dynamic%20composition&width=1600&height=900&seq=hero-slide-1&orientation=landscape',
  },
  {
    id: 2,
    title: 'Economia Inteligente',
    subtitle: 'Eco City 300',
    description: 'Gaste menos de R$0,05 por km. Zero emissões, zero barulho, 100% economia para o seu dia a dia na cidade.',
    cta: 'Saiba Mais',
    image: 'https://readdy.ai/api/search-image?query=Electric%20motorcycle%20riding%20through%20modern%20city%20street%20with%20glass%20buildings%2C%20clean%20urban%20environment%2C%20morning%20golden%20light%2C%20sense%20of%20freedom%20and%20sustainability%2C%20professional%20automotive%20lifestyle%20photography%2C%20warm%20tones&width=1600&height=900&seq=hero-slide-2&orientation=landscape',
  },
  {
    id: 3,
    title: 'Aventura Sem Limites',
    subtitle: 'Trail Blazer X',
    description: 'A primeira elétrica off-road do Brasil. Potência bruta, suspensão reforçada e autonomia para explorar qualquer trilha.',
    cta: 'Explorar',
    image: 'https://readdy.ai/api/search-image?query=Electric%20off-road%20motorcycle%20on%20mountain%20trail%20with%20dust%20and%20dramatic%20natural%20scenery%2C%20adventure%20vibe%2C%20golden%20hour%20lighting%2C%20rugged%20terrain%2C%20professional%20adventure%20sports%20photography%2C%20epic%20landscape%20background&width=1600&height=900&seq=hero-slide-3&orientation=landscape',
  },
];

export default function HeroCarousel() {
  const [current, setCurrent] = useState(0);

  const next = useCallback(() => {
    setCurrent((prev) => (prev + 1) % slides.length);
  }, []);

  const prev = useCallback(() => {
    setCurrent((prev) => (prev - 1 + slides.length) % slides.length);
  }, []);

  useEffect(() => {
    const timer = setInterval(next, 6000);
    return () => clearInterval(timer);
  }, [next]);

  const { profile, config } = useStoreProfile();

  // Quando a Plataforma (Loja) tem capa ou vídeo próprios, o banner do site
  // passa a ser esse material — com o nome e o slogan cadastrados.
  if (profile.coverUrl || profile.videoUrl) {
    return (
      <section className="relative h-[420px] md:h-[600px] w-full overflow-hidden">
        <StoreHeroMedia fallbackSrc={slides[0].image} alt="Banner principal da loja" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/25 to-black/55" />
        <div className="absolute inset-0 flex items-center">
          <div className="w-full px-4 md:px-6">
            <div className="max-w-2xl">
              <span className="inline-block px-3 py-1 bg-primary-500/90 text-background-50 text-xs font-semibold rounded-full mb-4 whitespace-nowrap">
                {config.shortLabel}
              </span>
              <h1 className="text-2xl md:text-5xl font-heading font-bold text-background-50 mb-3 leading-tight">
                {profile.name}
              </h1>
              {profile.tagline && (
                <p className="text-sm md:text-base text-background-200 mb-6 max-w-lg leading-relaxed">
                  {profile.tagline}
                </p>
              )}
              <Link
                to="/produtos"
                className="inline-flex items-center gap-2 px-6 py-3 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer"
              >
                {config.ctaLabel}
                <span className="w-4 h-4 flex items-center justify-center"><i className="ri-arrow-right-line"></i></span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="relative h-[420px] md:h-[600px] w-full overflow-hidden">
      {slides.map((slide, index) => (
        <div
          key={slide.id}
          className={`absolute inset-0 transition-opacity duration-700 ${
            index === current ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <img
            src={slide.image}
            alt={slide.subtitle}
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-black/20 to-black/40" />
        </div>
      ))}

      <div className="absolute inset-0 flex items-center">
        <div className="w-full px-4 md:px-6">
          <div className="max-w-2xl">
            {slides.map((slide, index) => (
              <div
                key={slide.id}
                className={`transition-all duration-500 ${
                  index === current
                    ? 'opacity-100 translate-y-0'
                    : 'opacity-0 translate-y-4 absolute'
                }`}
              >
                <span className="inline-block px-3 py-1 bg-primary-500/90 text-background-50 text-xs font-semibold rounded-full mb-4 whitespace-nowrap">
                  {slide.subtitle}
                </span>
                <h1 className="text-2xl md:text-5xl font-heading font-bold text-background-50 mb-3 leading-tight">
                  {slide.title}
                </h1>
                <p className="text-sm md:text-base text-background-200 mb-6 max-w-lg leading-relaxed">
                  {slide.description}
                </p>
                <button className="px-6 py-3 bg-primary-500 text-background-50 text-sm font-semibold rounded-lg hover:bg-primary-600 transition-colors whitespace-nowrap cursor-pointer">
                  {slide.cta}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <button
        onClick={prev}
        className="absolute left-3 md:left-6 top-1/2 -translate-y-1/2 w-8 h-8 md:w-10 md:h-10 rounded-full bg-background-50/20 backdrop-blur-sm text-background-50 hover:bg-background-50/40 transition-colors flex items-center justify-center cursor-pointer"
      >
        <i className="ri-arrow-left-s-line text-lg"></i>
      </button>
      <button
        onClick={next}
        className="absolute right-3 md:right-6 top-1/2 -translate-y-1/2 w-8 h-8 md:w-10 md:h-10 rounded-full bg-background-50/20 backdrop-blur-sm text-background-50 hover:bg-background-50/40 transition-colors flex items-center justify-center cursor-pointer"
      >
        <i className="ri-arrow-right-s-line text-lg"></i>
      </button>

      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2">
        {slides.map((_, index) => (
          <button
            key={index}
            onClick={() => setCurrent(index)}
            className={`w-2 h-2 rounded-full transition-all duration-300 cursor-pointer ${
              index === current
                ? 'bg-primary-500 w-6'
                : 'bg-background-50/40 hover:bg-background-50/60'
            }`}
          />
        ))}
      </div>
    </section>
  );
}
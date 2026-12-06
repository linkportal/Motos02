import { useEffect, useRef, useState } from 'react';

/**
 * Mede quanto espaço ainda existe na tela para a área de rolagem de uma grade.
 *
 * A ideia: a área de rolagem (a caixa com as barras) recebe uma ALTURA EXATA
 * calculada como "o que sobra da tela". Assim as barras de rolagem — inclusive
 * a horizontal — ficam presas na moldura da tabela e não andam mais com os
 * registros quando a página rola.
 *
 * Funciona em qualquer tela: com ou sem cabeçalho acima da grade, em página
 * que rola ou em layout de altura fixa.
 */
export default function useFitHeight<
  S extends HTMLElement = HTMLDivElement,
  F extends HTMLElement = HTMLElement
>(minHeight = 240, bottomGap = 12) {
  const scrollRef = useRef<S | null>(null);
  const footerRef = useRef<F | null>(null);
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    let frame = 0;

    const measure = () => {
      frame = 0;
      const scrollEl = scrollRef.current;
      if (!scrollEl) return;

      // Elementos acima da grade não mudam quando a grade cresce, então a
      // medição é estável (não entra em laço).
      // Se a página já rolou, o topo fica negativo e a conta passaria a
      // crescer junto com o scroll (a tabela ia ficando cada vez mais alta).
      // Nesse caso mantemos a última medida: a moldura fica estática.
      const top = scrollEl.getBoundingClientRect().top;
      if (top < 0) return;
      const footerEl = footerRef.current;
      const footerHeight = footerEl ? footerEl.getBoundingClientRect().height : 0;
      const available = Math.round(window.innerHeight - top - footerHeight - bottomGap);
      const next = Math.max(minHeight, available);

      setHeight((prev) => (prev === null || Math.abs(prev - next) >= 6 ? next : prev));
    };

    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
    };
  }, [minHeight, bottomGap]);

  return { scrollRef, footerRef, height };
}
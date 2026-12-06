// Rastreamento de conversões (Meta Pixel e TikTok Pixel)
// Os IDs dos pixels vêm das Configurações da loja (Admin → Configurações → Rastreamento).

declare global {
  interface Window {
    fbq?: any;
    _fbq?: unknown;
    ttq?: any;
    TiktokAnalyticsObject?: string;
  }
}

interface TrackItem {
  id: string;
  name: string;
  value: number;
  quantity?: number;
}

/** Inicializa os pixels a partir do mapa de configurações salvo no banco. */
export function initTrackingFromSettings(settings: Record<string, string>) {
  const metaPixelId = (settings.meta_pixel_id || '').trim();
  const tiktokPixelId = (settings.tiktok_pixel_id || '').trim();
  if (metaPixelId) initMetaPixel(metaPixelId);
  if (tiktokPixelId) initTikTokPixel(tiktokPixelId);
}

function initMetaPixel(pixelId: string) {
  if (window.fbq) return;
  const script = document.createElement('script');
  script.text = `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');`;
  document.head.appendChild(script);
  window.fbq('init', pixelId);
  window.fbq('track', 'PageView');
}

function initTikTokPixel(pixelId: string) {
  if (window.ttq) return;
  const script = document.createElement('script');
  script.text = `!function (w, d, t) { w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.load=function(t,e){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=ttq._i[e]||{ttq:t};var o=document.createElement("script"),s=document.getElementsByTagName("script")[0];o.async=!0;o.src=i;s.parentNode.insertBefore(o,s);ttq.page()}; }(window, document, 'ttq');`;
  document.head.appendChild(script);
  window.ttq.load(pixelId);
}

/** Dispara em cada troca de página. */
export function trackPageView() {
  if (window.fbq) window.fbq('track', 'PageView');
  if (window.ttq) window.ttq.page();
}

/** Visualização de um produto. */
export function trackViewContent(item: TrackItem) {
  if (window.fbq) {
    window.fbq('track', 'ViewContent', {
      content_ids: [item.id],
      content_name: item.name,
      content_type: 'product',
      value: item.value,
      currency: 'BRL',
    });
  }
  if (window.ttq) {
    window.ttq.track('ViewContent', {
      content_id: item.id,
      content_type: 'product',
      content_name: item.name,
      value: item.value,
      currency: 'BRL',
    });
  }
}

/** Produto adicionado ao carrinho. */
export function trackAddToCart(item: TrackItem) {
  if (window.fbq) {
    window.fbq('track', 'AddToCart', {
      content_ids: [item.id],
      content_name: item.name,
      content_type: 'product',
      value: item.value,
      currency: 'BRL',
    });
  }
  if (window.ttq) {
    window.ttq.track('AddToCart', {
      content_id: item.id,
      content_name: item.name,
      value: item.value,
      currency: 'BRL',
      quantity: item.quantity || 1,
    });
  }
}

/** Cliente iniciou o checkout. */
export function trackInitiateCheckout(value: number) {
  if (window.fbq) window.fbq('track', 'InitiateCheckout', { value, currency: 'BRL' });
  if (window.ttq) window.ttq.track('InitiateCheckout', { value, currency: 'BRL' });
}

/** Compra confirmada. */
export function trackPurchase(value: number, transactionId: string) {
  if (window.fbq) {
    window.fbq('track', 'Purchase', { value, currency: 'BRL', transaction_id: transactionId });
  }
  if (window.ttq) {
    window.ttq.track('CompletePayment', { value, currency: 'BRL', content_id: transactionId });
  }
}

/** Cadastro de conta concluído. */
export function trackCompleteRegistration() {
  if (window.fbq) window.fbq('track', 'CompleteRegistration');
  if (window.ttq) window.ttq.track('CompleteRegistration');
}
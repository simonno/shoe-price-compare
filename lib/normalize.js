// Turns store-specific product records into one Offer shape:
// { store, brand, article, model, color, title, url, currency, price, listPrice, sizes: {"38": true, ...}, seenAt }

// Vagabond article numbers: 7-digit style + 2-digit material + 3-digit color, e.g. 2856210-14-012.
// Stores add their own suffixes (Story appends 2-3 digits), so the first 12 digits identify style+color.
export function vagabondArticle(...candidates) {
  for (const c of candidates) {
    const m = String(c || '').match(/28\d{10}/);
    if (m) return m[0];
  }
  return null;
}

const KNOWN_MODELS = ['Aino','Aleya','Alex','Blanca','Brandi','Cameron','Cody','Connie','Cosmo','Danya','Dorah','Effie','Ellis','Elvina','Evie','Fay','Freya','Giselle','Hedda','Hermine','Hillary','Hollie','Ilona','Ines','Jolin','Joslyn','Karlie','Kelsey','Kenova','Linn','Livia','Mona','Nella','Paul','Piper','Sammie','Sheila','Zaida','Zoe'];

export function modelName(title) {
  const t = String(title || '');
  return KNOWN_MODELS.find(m => new RegExp(`\\b${m}\\b`, 'i').test(t)) || null;
}

const SIZE_RE = /^(3[4-9]|4[0-7])(\.5)?$/;
export function sizeOf(...opts) {
  for (const o of opts) {
    const v = String(o || '').trim();
    if (SIZE_RE.test(v)) return v;
  }
  return null;
}

export function offer(o) {
  return {
    store: o.store,
    brand: o.brand || 'Vagabond',
    article: o.article || null,
    model: o.model || modelName(o.title),
    color: o.color || null,
    title: o.title,
    url: o.url,
    image: o.image || null, // store photo URL; show only where the store/feed license allows it
    images: o.images || (o.image ? [{ src: o.image }] : []), // all photos with size, for picking a packshot
    currency: o.currency || 'ILS',
    price: Number(o.price),
    listPrice: o.listPrice ? Number(o.listPrice) : Number(o.price),
    sizes: o.sizes || {},
    seenAt: o.seenAt || new Date().toISOString(),
  };
}

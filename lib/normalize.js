// Turns store-specific product records into one Offer shape:
// { store, brand, article, model, color, title, url, currency, price, listPrice, sizes: {"38": true, ...}, seenAt }

// Vagabond's own style code is 4 digits style + 3 digits material + 2 digits color, e.g. 6232-101-20.
// Stores wrap it differently: Story/CHOZEN "285" + code (+ size suffix), Ronen Chen "7" + code + 4-digit size,
// others print it with dashes. We return the bare 9-digit code so the same shoe matches across stores.
const ARTICLE_PATTERNS = [
  /285(\d{9})/,                       // 285623210120, 28562321012001
  /(?<!\d)7(\d{9})\d{4}(?!\d)/,       // 76232101200141 (Ronen Chen SKU)
  /(?<!\d)(\d{4})-(\d{3})-(\d{2})(?!\d)/, // 6232-101-20
];
export function vagabondArticle(...candidates) {
  for (const re of ARTICLE_PATTERNS) {
    for (const c of candidates) {
      const m = String(c || '').match(re);
      if (m) return m.slice(1).join('');
    }
  }
  return null;
}
export const formatArticle = a => a ? `${a.slice(0, 4)}-${a.slice(4, 7)}-${a.slice(7)}` : '';

const KNOWN_MODELS = ['Aino','Aleya','Alex','Blanca','Brandi','Cameron','Cody','Connie','Cosmo','Danya','Dorah','Effie','Ellis','Elvina','Evie','Fay','Freya','Giselle','Hedda','Hermine','Hillary','Hollie','Ilona','Ines','Jolin','Joslyn','Karlie','Kelsey','Kenova','Linn','Livia','Mona','Nella','Paul','Piper','Sammie','Sheila','Zaida','Zoe'];

export function modelName(title) {
  const t = String(title || '');
  return KNOWN_MODELS.find(m => new RegExp(`\\b${m}\\b`, 'i').test(t)) || null;
}

const SIZE_RE = /^(1[6-9]|[23]\d|4[0-8])(\.5| 1\/3| 2\/3)?$/;  // EU 16–48: kids and adults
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
    brand: o.brand || 'Other',
    article: o.article || null,
    model: o.model || modelName(o.title),
    color: o.color || null,
    title: o.title,
    productType: o.productType || null, // store's own category, e.g. 'מגפיים'
    audience: o.audience || 'u', // w women, m men, k kids, u unisex/unknown
    url: o.url,
    image: o.image || null, // store photo URL; show only where the store/feed license allows it
    images: o.images || (o.image ? [{ src: o.image }] : []), // all photos with size, for picking a packshot
    currency: o.currency || 'ILS',
    price: Number(o.price),
    listPrice: o.listPrice ? Number(o.listPrice) : Number(o.price),
    sizes: o.sizes || {},
    dept: o.dept || 'shoes', // shoes | goods (appliances and electronics; the site splits them by category)
    inStock: o.inStock ?? null, // goods without sizes: is this variant available
    variant: o.variant || null,
    alts: o.alts?.length ? o.alts : undefined, // goods: other spellings of the model number // goods: e.g. '256GB / Black'
    seenAt: o.seenAt || new Date().toISOString(),
  };
}

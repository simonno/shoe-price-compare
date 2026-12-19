// Groups offers for the same shoe (style + color) across stores.
// Primary key: Vagabond article number (first 12 digits). Fallback: model + normalized color.
const COLOR = {
  black: ['black', 'שחור'], brown: ['brown', 'chocolate', 'cocoa', 'java', 'חום'],
  beige: ['beige', 'sand', 'בז'], white: ['white', 'לבן'], camel: ['camel', 'tan', 'cognac'],
  grey: ['grey', 'gray', 'אפור'], navy: ['navy', 'כחול'], green: ['green', 'ירוק'], pink: ['pink', 'ורוד'], red: ['red', 'אדום'],
};
export function colorKey(c) {
  const v = String(c || '').toLowerCase();
  return Object.keys(COLOR).find(k => COLOR[k].some(w => v.includes(w))) || v || 'unknown';
}

export function matchOffers(offers) {
  const products = new Map();
  for (const o of offers) {
    const brand = o.brand || 'Other';
    const key = o.article ? `${brand}|a:${o.article}` : `${brand}|m:${String(o.model || o.title).toLowerCase()}|${colorKey(o.color || o.title)}`;
    const p = products.get(key) || { key, brand, article: o.article, model: o.model, color: o.color, offers: [] };
    p.color ||= o.color;
    p.image ||= o.image; // first store photo found becomes the product's picture
    p.model ||= o.model;
    p.offers.push(o);
    products.set(key, p);
  }
  return [...products.values()].sort((a, b) => b.offers.length - a.offers.length);
}

// Groups offers for the same shoe (style + color) across stores.
// Identity, strongest first:
//  1. a brand style code (Vagabond 6232-101-20, Nike DD1391-100, Adidas B75806 …)
//  2. the importer's product code in the store URL: CHOZEN "106vo2021383a" = Story "106vo2021383a01"
//     (Story appends a 2–3 digit suffix), so we index each handle with and without that suffix
//  3. model words + color, for listings with neither
// Offers that share any identity (within the same brand) are merged with union-find.
const COLOR = {
  black: ['black', 'שחור'], brown: ['brown', 'chocolate', 'cocoa', 'java', 'חום'],
  beige: ['beige', 'sand', 'בז'], white: ['white', 'לבן'], camel: ['camel', 'tan', 'cognac'],
  grey: ['grey', 'gray', 'אפור'], navy: ['navy', 'כחול'], green: ['green', 'ירוק'], pink: ['pink', 'ורוד'], red: ['red', 'אדום'],
};
export function colorKey(c) {
  const v = String(c || '').toLowerCase();
  return Object.keys(COLOR).find(k => COLOR[k].some(w => v.includes(w))) || v || 'unknown';
}

const handleOf = url => decodeURIComponent(String(url || '').split('/products/')[1] || '').toLowerCase();
// A code-like handle: letters+digits, no words, at least 8 chars with 5+ digits.
// Only stores that append their own suffix get it trimmed: elsewhere the last digits are
// often the color code (Zaxy 2019069bg402 vs 2019069bg406 are two colors).
const SUFFIX_STORES = { story: [2, 3] };
export function handleCores(url, store) {
  const h = handleOf(url);
  if (!/^[a-z0-9]{8,}$/.test(h) || (h.match(/\d/g) || []).length < 5) return [];
  const cores = [h];
  for (const n of SUFFIX_STORES[store] || []) {
    const m = h.match(new RegExp(`^(.{8,})\\d{${n}}$`));
    if (m) cores.push(m[1]);
  }
  return cores;
}

export function matchOffers(offers) {
  const parent = offers.map((_, i) => i);
  const find = i => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[rb] = ra; };
  const ids = new Map();
  const claim = (id, i) => { if (ids.has(id)) union(ids.get(id), i); else ids.set(id, i); };

  offers.forEach((o, i) => {
    const brand = o.brand || 'Other';
    if (o.article) claim(`${brand}|a:${o.article}`, i);
    for (const a of o.alts || []) claim(`${brand}|a:${a}`, i);
    if (o.dept === 'goods') { if (!o.article) claim(`${brand}|t:${o.store}|${o.url}`, i); return; }
    for (const c of handleCores(o.url, o.store)) claim(`${brand}|h:${c}`, i);
    if (!o.article && !handleCores(o.url, o.store).length) claim(`${brand}|m:${String(o.model || o.title).toLowerCase()}|${colorKey(o.color || o.title)}`, i);
  });

  const groups = new Map();
  offers.forEach((o, i) => {
    const r = find(i);
    const p = groups.get(r) || { key: null, brand: o.brand || 'Other', article: null, model: null, color: null, offers: [] };
    p.article ||= o.article;
    p.model ||= o.model;
    p.color ||= o.color;
    p.image ||= o.image;
    p.dept ||= o.dept;
    p.offers.push(o);
    groups.set(r, p);
  });
  for (const p of groups.values()) {
    // stable key for URLs: brand style code, else the shortest handle core, else model+color
    const cores = p.offers.flatMap(o => handleCores(o.url, o.store)).sort((a, b) => a.length - b.length);
    p.key = p.article ? `${p.brand}|a:${p.article}` : p.dept === 'goods' ? `${p.brand}|t:${p.offers[0].url}` : cores[0] ? `${p.brand}|h:${cores[0]}` : `${p.brand}|m:${String(p.model || p.offers[0].title).toLowerCase()}|${colorKey(p.color)}`;
    // one offer per store: a store can list the same shoe twice (two collections); keep the cheaper
    const byStore = new Map();
    const better = (a, b) => (a.inStock !== false) !== (b.inStock !== false) ? a.inStock !== false : a.price < b.price;
    for (const o of p.offers) { const k = o.store; if (!byStore.has(k) || better(o, byStore.get(k))) byStore.set(k, o); }
    p.offers = [...byStore.values()];
  }
  return [...groups.values()].sort((a, b) => b.offers.length - a.offers.length);
}

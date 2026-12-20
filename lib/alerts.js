// Deal alerts: watch a model in one size and tell the person when it goes on sale or drops in price.
// Pure logic here; scripts/alerts.mjs does the Telegram and network work.
import { sizeOf } from './normalize.js';

// Same id the site builds, so a link from a product page lands on the same product.
export const slug = t => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';
export const hid = k => { let h = 2166136261; for (const c of String(k)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };
export const productId = p => slug(p.brand || 'Other') + '-' + hid(p.key || p.article || (p.brand || '') + (p.model || ''));

// Telegram start payloads allow only [A-Za-z0-9_-]: 39.5 -> 39p5, 39 1/3 -> 39a, 39 2/3 -> 39b.
export const encSize = s => String(s).replace(/\.5$/, 'p5').replace(/ 1\/3$/, 'a').replace(/ 2\/3$/, 'b');
export const decSize = s => String(s).replace(/p5$/, '.5').replace(/a$/, ' 1/3').replace(/b$/, ' 2/3');

const norm = s => String(s || '').toLowerCase().replace(/[׳'"`]/g, '').replace(/[-_.·,]/g, ' ').replace(/\s+/g, ' ').trim();
export const label = p => [p.brand, p.model || p.offers?.[0]?.title, p.color].filter(Boolean).join(' · ');

export function parseText(text) {
  const t = String(text || '').trim();
  if (/^\/start\s+\S+/.test(t)) {
    const m = t.match(/^\/start\s+(.+)_([0-9]+(?:p5|a|b)?)$/);
    return m ? { cmd: 'watchId', id: m[1], size: decSize(m[2]) } : { cmd: 'help' };
  }
  if (/^\/(start|help)\b/.test(t)) return { cmd: 'help' };
  if (/^\/list\b|^הרשימה שלי$|^רשימה$/.test(t)) return { cmd: 'list' };
  const stop = t.match(/^\/stop(?:\s+(\d+|all|הכל))?$|^(?:עצור|הפסק|בטל)\s*(\d+|הכל)?$/);
  if (stop) { const n = stop[1] || stop[2]; return { cmd: 'stop', which: !n || /all|הכל/.test(n) ? 'all' : +n }; }
  // Free text: "blanca vagabond 39" -> query + size (last number that looks like a shoe size).
  const toks = t.split(/\s+/);
  const i = toks.findLastIndex(x => /^(1[6-9]|[2-4]\d)(\.5)?$/.test(x));
  if (i < 0) return { cmd: 'needSize', query: t };
  const query = toks.filter((_, j) => j !== i).join(' ');
  return query ? { cmd: 'search', query, size: toks[i] } : { cmd: 'help' };
}

export function search(products, query, size) {
  const q = norm(query).split(' ').filter(Boolean);
  const hits = [];
  for (const p of products) {
    const hay = norm([p.brand, p.brand === 'Vagabond' ? 'וגבונד' : '', p.model, p.color, p.article, ...p.offers.map(o => o.title + ' ' + (o.color || ''))].join(' '));
    if (!q.every(t => hay.includes(t))) continue;
    const hasSize = p.offers.some(o => size in (o.sizes || {}));
    if (size && !hasSize) continue;
    hits.push({ p, score: (p.offers.length * 2) + (p.offers.some(o => o.sizes?.[size]) ? 5 : 0) });
  }
  return hits.sort((a, b) => b.score - a.score).map(h => h.p);
}

export function total(price, store) {
  const sh = store?.shipping || {};
  const free = sh.freeOver != null && price >= sh.freeOver;
  return price + (free ? 0 : (sh.fee || 0));
}

// One offer's state in one size, from a Shopify /products/<handle>.js body (prices in agorot).
export function offerState(js, size) {
  for (const v of js?.variants || []) {
    if (sizeOf(v.option1, v.option2, v.option3) !== size) continue;
    const price = v.price / 100, list = v.compare_at_price ? v.compare_at_price / 100 : price;
    return { available: Boolean(v.available), price, listPrice: Math.max(list, price) };
  }
  return null;
}

// Decide whether to alert. quotes: [{store, name, url, available, price, listPrice, total}]
export function evaluate(watch, quotes) {
  const inStock = quotes.filter(q => q.available).sort((a, b) => a.total - b.total);
  const best = inStock[0] || null;
  const now = { best: best ? best.total : null, sale: Boolean(best && best.listPrice > best.price + 0.5) };
  let alert = null;
  if (best) {
    const pct = Math.round((1 - best.price / best.listPrice) * 100);
    const dropFromBase = watch.base != null ? watch.base - best.total : 0;
    const lower = watch.lastAlert == null || best.total < watch.lastAlert - 1;
    if (now.sale && pct >= 5 && lower) alert = { kind: 'sale', pct, best };
    else if (!now.sale && dropFromBase >= Math.max(20, watch.base * 0.05) && lower) alert = { kind: 'drop', drop: dropFromBase, best };
  }
  const next = { ...watch, last: now.best, checkedAt: new Date().toISOString() };
  if (watch.base == null && now.best != null) next.base = now.best;
  if (alert) next.lastAlert = best.total;
  // A sale ended (or the size sold out): allow the next sale to alert again.
  if (!now.sale && watch.lastAlert != null && (now.best == null || now.best > watch.lastAlert + 1)) next.lastAlert = null;
  return { alert, watch: next };
}

const ils = n => '₪' + (Math.round(n * 100) / 100).toLocaleString('he-IL');
export function alertText(watch, a, others = []) {
  const b = a.best;
  const head = a.kind === 'sale' ? `🔔 מבצע! ${watch.title}, מידה ${watch.size}` : `📉 ירידת מחיר: ${watch.title}, מידה ${watch.size}`;
  const lines = [head,
    `${ils(b.total)} כולל משלוח ב${b.name}` + (a.kind === 'sale' ? ` (${a.pct}% הנחה, במקום ${ils(b.listPrice)})` : ` (זול ב-${ils(a.drop)} ממה שהיה)`),
    b.url];
  const rest = others.filter(q => q !== b && q.available).slice(0, 2);
  if (rest.length) lines.push('', 'גם: ' + rest.map(q => `${q.name} ${ils(q.total)}`).join(' · '));
  return lines.join('\n');
}

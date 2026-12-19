// Terminal X (Magento): the brand page is allowed by robots.txt, search is not.
// The brand page lists names and prices; article numbers and per-size stock come from
// each product page's JSON-LD (schema.org Product / offers) when present.
import { get } from '../http.js';
import { offer, vagabondArticle, sizeOf } from '../normalize.js';

export function productLinks(html, origin) {
  const set = new Set();
  for (const m of html.matchAll(/href="([^"]+?\.html)"/g)) {
    const u = new URL(m[1], origin);
    if (u.host === new URL(origin).host) set.add(u.href);
  }
  return [...set];
}

export function parseProductPage(html, url) {
  const blocks = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)];
  for (const [, body] of blocks) {
    let data;
    try { data = JSON.parse(body); } catch { continue; }
    const items = [].concat(data['@graph'] || data);
    const p = items.find(x => x['@type'] === 'Product' || x['@type'] === 'ProductGroup');
    if (!p) continue;
    const variants = p.hasVariant || [p];
    const sizes = {};
    let price = null, list = null;
    for (const v of variants) {
      const s = sizeOf(v.size, String(v.sku || '').split('-').pop());
      const o = [].concat(v.offers || [])[0] || {};
      if (s) sizes[s] = /InStock/i.test(o.availability || '');
      const vp = Number(o.price);
      if (vp && (price == null || vp < price)) price = vp;
      const hi = Number(o.priceSpecification?.price || o.highPrice || 0);
      if (hi) list = Math.max(list || 0, hi);
    }
    if (price == null) return null;
    return offer({
      store: 'terminalx', article: vagabondArticle(p.sku, p.mpn, url), title: p.name, url,
      image: [].concat(p.image || [])[0] || null,
      color: p.color || null, currency: 'ILS', price, listPrice: list || price, sizes,
    });
  }
  return null;
}

export async function collectTerminalX(storeId, store, { maxProducts = 80 } = {}) {
  const html = await get(store.url + store.source.brandPath);
  const links = productLinks(html, store.url).slice(0, maxProducts);
  const out = [];
  for (const link of links) {
    try {
      const o = parseProductPage(await get(link), link);
      if (o) out.push(o);
    } catch (e) { console.warn(`[terminalx] ${e.message}`); }
  }
  return out;
}

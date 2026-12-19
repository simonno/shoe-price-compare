// Affiliate product feeds (Awin "Create-a-Feed" CSV). Once a store approves you,
// Awin gives a download URL with your API key; put it in an env var (see stores.js).
// Feeds list one row per variant (size), with merchant_product_id, search_price, rrp_price,
// in_stock, colour, size and a tracked deep link (aw_deep_link) that earns commission.
import { parseCsv } from './csv.js';
import { offer, vagabondArticle, sizeOf } from '../normalize.js';

export function parseAwinFeed(storeId, csvText, { brand = 'vagabond', currency } = {}) {
  const rows = parseCsv(csvText).filter(r => (r.brand_name || '').toLowerCase().includes(brand));
  const groups = new Map();
  for (const r of rows) {
    const article = vagabondArticle(r.mpn, r.merchant_product_id, r.product_name);
    const key = article || `${r.product_name}|${r.colour}`;
    const g = groups.get(key) || { r, article, sizes: {}, price: Infinity, list: 0 };
    const s = sizeOf(r.size, r['Fashion:size']);
    if (s) g.sizes[s] = /^(1|yes|true|in stock)$/i.test(r.in_stock || r.stock_status || '');
    g.price = Math.min(g.price, Number(r.search_price));
    g.list = Math.max(g.list, Number(r.rrp_price || r.search_price));
    groups.set(key, g);
  }
  return [...groups.values()].map(g => offer({
    store: storeId, article: g.article, title: g.r.product_name, color: g.r.colour || null,
    url: g.r.aw_deep_link || g.r.merchant_deep_link,
    image: g.r.merchant_image_url || g.r.aw_image_url || g.r.large_image || null, currency: currency || g.r.currency || 'GBP',
    price: g.price, listPrice: g.list, sizes: g.sizes,
  }));
}

export async function collectFeed(storeId, store) {
  const url = process.env[store.source.feedEnv];
  if (!url) {
    console.warn(`[${storeId}] skipped: set ${store.source.feedEnv} to the affiliate feed URL`);
    return [];
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`feed ${res.status}`);
  return parseAwinFeed(storeId, await res.text(), { currency: store.currency });
}

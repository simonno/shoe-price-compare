// Bug (bug.co.il): category pages list each product as a "product-cube" with id, title, link, image and price.
// robots.txt allows category and product pages; checked with the owner's approval on 2026-12-20.
import { get } from '../http.js';
import { offer } from '../normalize.js';
import { goodsCodes } from './shopify.js';
import { goodsBrand } from '../goodsBrands.js';

const unesc = s => String(s || '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&#58;/g, ':').replace(/&#46;/g, '.').replace(/&#63;/g, '?');
const COLORS_EN = { black: 'שחור', white: 'לבן', blue: 'כחול', ultramarine: 'כחול', teal: 'ירוק', green: 'ירוק', pink: 'ורוד', gold: 'זהב', silver: 'כסוף', purple: 'סגול', orange: 'כתום', natural: 'natural titanium', desert: 'desert titanium' };

export function parseBugListing(html, base = 'https://www.bug.co.il', category = '') {
  const out = [];
  const starts = [...html.matchAll(/<div[^>]+class="[^"]*product-cube[^"]*"/g)].map(m => m.index);
  const parts = starts.map((s, i) => html.slice(s, starts[i + 1] ?? s + 6000));
  for (const c of parts) {
    const id = (c.match(/data-prodID="(\d+)"/i) || [])[1];
    const title = unesc((c.match(/title="([^"]+?)\s*-\s*באג"/) || [])[1] || '');
    const href = unesc((c.match(/<h4>\s*<a href="([^"]+)"/) || [])[1] || '');
    const price = Number(((c.match(/class="price">\s*<span>\s*([\d,.]+)\s*₪/) || [])[1] || '').replace(/,/g, ''));
    if (!id || !title || !href || !price) continue;
    const old = Number(((c.match(/(?:old|before|was|prev)[^"]*price[^>]*>[^\d]*([\d,.]+)\s*₪/i) || [])[1] || '').replace(/,/g, ''));
    const img = unesc((c.match(/data-original="([^"]+)"/) || [])[1] || '');
    const urlColor = (href.match(/\/color\/([a-z]+)/i) || [])[1];
    const variant = urlColor ? (COLORS_EN[urlColor.toLowerCase()] ? `${COLORS_EN[urlColor.toLowerCase()]} ${urlColor}` : urlColor) : null;
    const brand = goodsBrand(title) || 'Other';
    const codes = goodsCodes(brand, title, variant);
    out.push(offer({
      store: 'bug', brand, dept: 'goods', variant, article: codes[0] || null, alts: codes.slice(1),
      model: title.replace(/\s+[א-ת]+(\s+[א-ת]+)?\s*-\s*[A-Za-z].*$/, '').trim(), color: urlColor || null, title,
      url: href.startsWith('http') ? href : base + href, productType: category,
      images: img ? [{ src: img.startsWith('http') ? img : base + img }] : [],
      currency: 'ILS', price, listPrice: old > price ? old : price, sizes: {},
      inStock: !/חסר זמנית|אזל מהמלאי|לא במלאי/.test(c),
    }));
  }
  return out;
}

export async function collectBug(store) {
  const seen = new Map();
  for (const cat of store.source.categories) {
    for (let page = 1; page <= (store.source.maxPages || 8); page++) {
      const url = `${store.url}${encodeURI(cat.path)}${page > 1 ? `?page=${page}` : ''}`;
      let got;
      let html;
      try { html = await get(url); got = parseBugListing(html, store.url, cat.name); } catch (e) { console.log('bug', url, e.message); break; }
      if (page === 1) console.log('bug', cat.name, 'len', html.length, 'cubes', (html.match(/product-cube/g) || []).length, 'parsed', got.length, got.length ? '' : JSON.stringify(html.slice(html.search(/<div[^>]+product-cube/), html.search(/<div[^>]+product-cube/) + 2600)));
      const before = seen.size;
      for (const o of got) seen.set(o.url, o);
      if (!got.length || seen.size === before) break;
    }
  }
  return [...seen.values()];
}

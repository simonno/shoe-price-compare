// Shopify stores (Story, CHOZEN) publish /collections/<handle>/products.json.
// Each product lists variants with size option, price, compare_at_price and "available".
import { get } from '../http.js';
import { offer, vagabondArticle, sizeOf } from '../normalize.js';

export function parseShopifyProducts(store, base, products) {
  const out = [];
  for (const p of products) {
    const sizes = {};
    let price = null, list = null, color = null;
    for (const v of p.variants || []) {
      const s = sizeOf(v.option1, v.option2, v.option3);
      if (!s) continue;
      sizes[s] = Boolean(v.available);
      const vp = Number(v.price), vc = v.compare_at_price ? Number(v.compare_at_price) : vp;
      if (price == null || vp < price) { price = vp; list = vc; }
      color ||= [v.option1, v.option2, v.option3].find(x => x && !sizeOf(x)) || null;
    }
    if (price == null) continue; // bags, accessories without sizes
    const article = vagabondArticle(p.handle, ...(p.variants || []).map(v => v.sku));
    out.push(offer({
      store, article, color, title: p.title, url: `${base}/products/${p.handle}`,
      image: p.images?.[0]?.src || null,
      productType: p.product_type || null,
      images: (p.images || []).slice(0, 8).map(i => ({ src: i.src, w: i.width || null, h: i.height || null })),
      currency: 'ILS', price, listPrice: Math.max(list, price), sizes,
    }));
  }
  return out;
}

export async function collectShopify(storeId, store) {
  const all = [];
  for (let page = 1; page < 20; page++) {
    const url = `${store.url}/collections/${store.source.collection}/products.json?limit=250&page=${page}`;
    const { products } = await get(url, { json: true });
    if (!products?.length) break;
    all.push(...parseShopifyProducts(storeId, store.url, products));
    if (products.length < 250) break;
  }
  return all;
}

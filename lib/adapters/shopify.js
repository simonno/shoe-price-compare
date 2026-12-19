// Shopify stores (Story, CHOZEN) publish /collections/<handle>/products.json.
// Each product lists variants with size option, price, compare_at_price and "available".
import { get } from '../http.js';
import { offer, vagabondArticle, sizeOf, modelName } from '../normalize.js';
import { brandOf, brandCode, modelWords, isKnownBrand } from '../brands.js';

// Audience: from the store section (if gender-specific), else the title, else the size range.
const KIDS = /ילדים|ילדות|לילד|נוער|פעוט|תינוק|בנים|בנות|kids?\b|junior|youth|toddler|infant|\bgs\b|\bps\b|\btd\b/i;
const UNISEX = /יוניסקס|unisex/i, WOMEN = /נשים|women|woman|ladies/i, MEN = /גברים|\bmen\b|\bman\b/i;
export function audienceOf(text, sizes, fromSection) {
  const nums = sizes.map(parseFloat), max = Math.max(...nums), min = Math.min(...nums);
  const kid = () => /בנות|ילדות|לבנות|\bgirls?\b/i.test(text) ? 'kg' : /בנים|לבנים|\bboys?\b/i.test(text) ? 'kb' : 'k';
  if (KIDS.test(text) || (nums.length && max <= 35)) return kid();   // size 35 and under is a kids' shoe
  const a = adultAudience(text, nums, fromSection);
  // sizes overrule labels: 40 and under is women's, 41 and up is men's
  if (nums.length && a === 'm' && max <= 40.5) return 'w';
  if (nums.length && a === 'w' && min >= 41) return 'm';
  if (nums.length && a === 'u') return max <= 40.5 ? 'w' : min >= 41 ? 'm' : 'u';
  return a;
}
function adultAudience(text, nums, fromSection) {
  if (UNISEX.test(text)) return 'u';
  if (fromSection) return fromSection;
  const w = WOMEN.test(text), m = MEN.test(text);
  if (w !== m) return w ? 'w' : 'm';
  if (!nums.length) return 'u';
  if (Math.max(...nums) <= 41.5 && Math.min(...nums) <= 37) return 'w';
  if (Math.min(...nums) >= 40) return 'm';
  return 'u';
}
export function parseShopifyProducts(store, base, products, section = null) {
  const out = [];
  for (const p of products) {
    const tags = Array.isArray(p.tags) ? p.tags.join(' ') : String(p.tags || '');
    const text = `${p.title} ${p.product_type || ''} ${tags}`;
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
    let brand = brandOf(p.vendor, p.title);
    const skus = (p.variants || []).map(v => v.sku);
    // A Vagabond style code identifies the brand even when the listing omits it (Ronen Chen: "Ilona High Heel Boots").
    if (!isKnownBrand(brand) && vagabondArticle(p.handle, ...skus)) brand = 'Vagabond';
    const article = brand === 'Vagabond' ? vagabondArticle(p.handle, ...skus) : brandCode(brand, p.title, p.handle, ...skus);
    const model = brand === 'Vagabond' ? modelName(p.title) : (modelWords(brand, p.title) || null);
    out.push(offer({
      store, brand, article, model, color, audience: audienceOf(text, Object.keys(sizes), section), title: p.title, url: `${base}/products/${p.handle}`,
      image: p.images?.[0]?.src || null,
      productType: p.product_type || null,
      images: (p.images || []).slice(0, 6).map(i => ({ src: i.src, w: i.width || null, h: i.height || null })),
      currency: 'ILS', price, listPrice: Math.max(list, price), sizes,
    }));
  }
  return out;
}

export async function collectShopify(storeId, store) {
  const seen = new Map();
  for (const col of store.source.collections || [store.source.collection]) {
    for (let page = 1; page < 40; page++) {
      const url = `${store.url}/collections/${col}/products.json?limit=250&page=${page}`;
      const { products } = await get(url, { json: true });
      if (!products?.length) break;
      for (const o of parseShopifyProducts(storeId, store.url, products, store.source.audience?.[col] || null)) seen.set(o.url, o);
      if (products.length < 250) break;
    }
  }
  return [...seen.values()];
}

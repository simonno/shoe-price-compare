// Shopify stores (Story, CHOZEN) publish /collections/<handle>/products.json.
// Each product lists variants with size option, price, compare_at_price and "available".
import { get } from '../http.js';
import { offer, vagabondArticle, sizeOf, modelName } from '../normalize.js';
import { goodsBrand } from '../goodsBrands.js';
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
      const goods = store.source.goods === true || store.source.goods?.includes?.(col);
      for (const o of (goods ? parseShopifyGoods(storeId, store.url, products) : parseShopifyProducts(storeId, store.url, products, store.source.audience?.[col] || null))) seen.set(o.url, o);
      if (products.length < 250) break;
    }
  }
  return [...seen.values()];
}

// ---------- appliances and electronics (no sizes) ----------
// Identity across stores is the manufacturer model number ("דגם WQP8-W7634-B"),
// or for Apple the model + storage + color ("iphone 16 pro|256gb|black").
const APPLE = /\b(iphone\s*\d*\s*(?:pro\s*max|pro|plus|mini|e|air)?|iphone\s*air|ipad\s*(?:pro|air|mini)?|macbook\s*(?:air|pro|neo)?|imac|mac\s*(?:mini|studio)|airpods\s*(?:pro|max)?\s*\d*|apple\s*watch\s*\w*)/i;
const APPLE_COLORS = { black: /black|שחור|midnight|space/i, white: /white|לבן|starlight|silver|כסוף/i, blue: /blue|כחול|ultramarine|teal|denim/i, pink: /pink|ורוד/i, green: /green|ירוק|sage/i, gold: /gold|זהב|desert/i, purple: /purple|סגול|lavender/i, orange: /orange|כתום/i, titanium: /titanium|טיטניום/i };
export function goodsCode(brand, title, variant, sku) { return goodsCodes(brand, title, variant)[0] || null; }
export function goodsCodes(brand, title, variant) {
  const t = `${title} ${variant || ''}`;
  if (/apple/i.test(brand) || APPLE.test(t)) {
    const m = t.match(APPLE);
    if (m) {
      const cap = (t.match(/\b(\d{1,4})\s?(gb|tb)\b/i) || []).slice(1).join('').toLowerCase();
      const chip = (t.match(/\bM\d\s?(pro|max)?\b|\bA\d{2}\s?(pro)?\b/i) || [''])[0].toLowerCase().replace(/\s/g, '');
      const size = (t.match(/\b(\d{2}(?:\.\d)?)[-\s]?(?:inch|אינץ|")/i) || [])[1] || '';
      const col = Object.keys(APPLE_COLORS).find(k => APPLE_COLORS[k].test(variant || t)) || '';
      return [['apple', m[1].toLowerCase().replace(/\s+/g, '').trim(), size, chip, cap, col].filter(Boolean).join('|')];
    }
  }
  // Model numbers, normalized to letters+digits so "WQP8-W7634-B" = "WQP8W7634B"; a short letter prefix
  // written apart ("HBR 412BL10G-80") is also tried joined ("HBR412BL10G80").
  const clean = x => x.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const out = [];
  const d = t.match(/דגם\s*:?\s*([A-Za-z0-9][A-Za-z0-9\-\/\.]*\d[A-Za-z0-9\-\/\.]*)/);
  if (d && clean(d[1]).length >= 4) out.push(clean(d[1]));
  const words = t.split(/[\s,()|+]+/).filter(Boolean);
  words.forEach((w, i) => {
    const c = clean(w);
    const ok = c.length >= 5 && /[A-Z]/.test(c) && (c.match(/\d/g) || []).length >= 2 && !/^\d+(GB|TB|W|V|L|KG|CM|MM|HZ|MAH|INCH|RPM|BTU)$/.test(c);
    if (!ok) return;
    out.push(c);
    const prev = clean(words[i - 1] || '');
    if (/^[A-Z]{2,5}$/.test(prev) && prev !== clean(brand) && !/^(LED|USB|WIFI|OLED|QLED|SMART|NEW|PRO|MAX)$/.test(prev)) out.push(prev + c);
  });
  return [...new Set(out)];
}
const SKIP_GOODS = /applecare|idigital care|\bcare\b|אחריות|כיסוי|מגן מסך|נרתיק|רצועה|band|loop|case\b|cable|כבל|מטען|charger|adapter/i;
export function parseShopifyGoods(store, base, products) {
  const out = [];
  for (const p of products) {
    if (SKIP_GOODS.test(p.title)) continue;
    let brand = goodsBrand(p.vendor, p.title) || (APPLE.test(p.title) ? 'Apple' : brandOf(p.vendor, p.title));
    for (const v of p.variants || []) {
      const opts = [v.option1, v.option2, v.option3].filter(x => x && x !== 'Default Title');
      const variant = opts.join(' / ') || null;
      const price = Number(v.price);
      if (!price) continue;
      const list = v.compare_at_price ? Number(v.compare_at_price) : price;
      const img = (v.featured_image && v.featured_image.src) ? [{ src: v.featured_image.src, w: v.featured_image.width || null, h: v.featured_image.height || null }] : [];
      out.push(offer({
        store, brand, dept: 'goods', variant,
        ...(c => ({ article: c[0] || null, alts: c.slice(1) }))(goodsCodes(brand, p.title, variant)),
        model: p.title.replace(/\s+/g, ' ').trim(), color: opts.find(o => !/\d+\s?(gb|tb)/i.test(o)) || null,
        title: variant ? `${p.title} – ${variant}` : p.title,
        url: `${base}/products/${p.handle}${(p.variants || []).length > 1 ? `?variant=${v.id}` : ''}`,
        productType: p.product_type || null,
        images: img.concat((p.images || []).slice(0, 5).map(i => ({ src: i.src, w: i.width || null, h: i.height || null }))),
        currency: 'ILS', price, listPrice: Math.max(list, price), sizes: {}, inStock: Boolean(v.available),
      }));
    }
  }
  return out;
}

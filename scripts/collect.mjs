// Runs in GitHub Actions every 6 hours: collects Story + CHOZEN (Shopify feeds),
// matches by Vagabond article number and writes site/data/products.json.
import { writeFile, mkdir } from 'node:fs/promises';
import { STORES } from '../lib/stores.js';
import { collectShopify } from '../lib/adapters/shopify.js';
import { matchOffers } from '../lib/match.js';
import { collectBug } from '../lib/adapters/bug.js';
import sharp from 'sharp';

// Scores each photo by how white its border is: clean packshots sit on white,
// worn/lifestyle shots do not. Stored as g.white (0..1) for the site to sort by.
async function whiteBorder(src) {
  try {
    const url = src + (src.includes('?') ? '&' : '?') + 'width=96';
    const res = await fetch(url, { headers: { 'user-agent': 'ShoePriceCompareBot/0.1 (+https://github.com/simonno/shoe-price-compare)' } });
    if (!res.ok) return null;
    const { data, info } = await sharp(Buffer.from(await res.arrayBuffer())).resize(32, 32, { fit: 'fill' }).greyscale().raw().toBuffer({ resolveWithObject: true });
    let white = 0, n = 0;
    for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
      if (x > 2 && x < info.width - 3 && y > 2 && y < info.height - 3) continue;
      n++; if (data[y * info.width + x] > 232) white++;
    }
    return Math.round(white / n * 100) / 100;
  } catch { return null; }
}

const report = {}, offers = [];
for (const [id, s] of Object.entries(STORES)) {
  if (!['shopify', 'bug'].includes(s.source.type)) continue;
  try {
    const got = s.source.type === 'bug' ? await collectBug(s) : await collectShopify(id, s);
    offers.push(...got);
    report[id] = { ok: true, offers: got.length };
  } catch (e) { report[id] = { ok: false, error: e.message }; }
  console.log(id, report[id]);
}
// Keep every Vagabond shoe with a style code; the site shows where each is sold, even if only in one store.
const products = matchOffers(offers).filter(p => p.article || p.model);
if (!products.length) { console.error('No matched products; keeping site without live data'); process.exit(0); }
const jobs = products.flatMap(p => p.offers.flatMap(o => (o.images || []).slice(0, 3)));
for (let i = 0; i < jobs.length; i += 16) await Promise.all(jobs.slice(i, i + 16).map(async g => { g.white = await whiteBorder(g.src); }));
const brands = {}; for (const p of products) brands[p.brand] = (brands[p.brand] || 0) + 1;
console.log('brands', JSON.stringify(Object.entries(brands).sort((a, b) => b[1] - a[1]).slice(0, 30)));
console.log(`scored ${jobs.length} photos`);
await mkdir('site/data', { recursive: true });
for (const p of products) {
  if (p.dept === 'goods') { p.audience = 'u'; for (const o of p.offers) { delete o.seenAt; delete o.image; } continue; }
  const a = new Set(p.offers.map(o => o.audience));
  const kid = [...a].filter(x => x[0] === 'k');
  p.audience = kid.length ? (kid.includes('kg') && !kid.includes('kb') ? 'kg' : kid.includes('kb') && !kid.includes('kg') ? 'kb' : 'k')
    : a.has('w') && a.has('m') ? 'u' : a.has('w') ? 'w' : a.has('m') ? 'm' : 'u';
  for (const o of p.offers) { delete o.seenAt; delete o.image; }
}
await writeFile('site/data/products.json', JSON.stringify({ collectedAt: new Date().toISOString(), report, products }));
const multi = products.filter(p => new Set(p.offers.map(o => o.store)).size > 1).length;
console.log(`${offers.length} offers, ${products.length} products, ${multi} in 2+ stores`);
for (const p of products.filter(p => p.dept === 'goods' && new Set(p.offers.map(o => o.store)).size > 1).slice(0, 40)) console.log('GOODS2', p.offers.map(o => `${o.store}: ${o.title} = ${o.price}`).join(' || '));

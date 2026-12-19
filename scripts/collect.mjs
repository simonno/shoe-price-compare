// Runs in GitHub Actions every 6 hours: collects Story + CHOZEN (Shopify feeds),
// matches by Vagabond article number and writes site/data/products.json.
import { writeFile, mkdir } from 'node:fs/promises';
import { STORES } from '../lib/stores.js';
import { collectShopify } from '../lib/adapters/shopify.js';
import { matchOffers } from '../lib/match.js';

const report = {}, offers = [];
for (const [id, s] of Object.entries(STORES)) {
  if (s.source.type !== 'shopify') continue;
  try {
    const got = await collectShopify(id, s);
    offers.push(...got);
    report[id] = { ok: true, offers: got.length };
  } catch (e) { report[id] = { ok: false, error: e.message }; }
  console.log(id, report[id]);
}
const products = matchOffers(offers).filter(p => p.article && new Set(p.offers.map(o => o.store)).size > 1);
if (!products.length) { console.error('No matched products; keeping site without live data'); process.exit(0); }
await mkdir('site/data', { recursive: true });
await writeFile('site/data/products.json', JSON.stringify({ collectedAt: new Date().toISOString(), report, products }));
console.log(`${offers.length} offers, ${products.length} products in both stores`);

// Collects offers from every store, matches them and writes data/products.json
// for the front end. Usage: npm run collect   (or: node src/run.js --only story,chozen)
import { writeFile, mkdir } from 'node:fs/promises';
import { STORES } from './stores.js';
import { collectShopify } from './adapters/shopify.js';
import { collectTerminalX } from './adapters/terminalx.js';
import { collectFeed } from './feeds/awin.js';
import { matchOffers } from './match.js';

const COLLECTORS = { shopify: collectShopify, terminalx: collectTerminalX, feed: collectFeed };
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null;

const offers = [], report = {};
for (const [id, store] of Object.entries(STORES)) {
  if (only && !only.includes(id)) continue;
  try {
    const got = await COLLECTORS[store.source.type](id, store);
    offers.push(...got);
    report[id] = { ok: true, offers: got.length };
  } catch (e) {
    report[id] = { ok: false, error: e.message };
  }
  console.log(id, report[id]);
}

const products = matchOffers(offers);
await mkdir('data', { recursive: true });
await writeFile('data/products.json', JSON.stringify({ collectedAt: new Date().toISOString(), report, products }, null, 1));
console.log(`${offers.length} offers -> ${products.length} products, ${products.filter(p => p.offers.length > 1).length} in 2+ stores`);

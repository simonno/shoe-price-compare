// One-off look at a store's page structure (respects robots.txt via lib/http). Approved by the owner on 2026-12-20.
import { get } from '../lib/http.js';
for (const u of process.argv.slice(2)) {
  try {
    const t = await get(u);
    console.log('\n=====', u, 'len', t.length);
    if (/<urlset|<sitemapindex/.test(t)) { console.log('LOCS>', [...t.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]).slice(0, 40).join('\n  ')); continue; }
    const ld = [...t.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].map(m => m[1].trim());
    console.log('ld+json blocks:', ld.length);
    ld.slice(0, 3).forEach(b => console.log('LD>', b.replace(/\s+/g, ' ').slice(0, 1500)));
    const nd = t.match(/<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]{0,1500})/); if (nd) console.log('NEXT>', nd[1]);
    const st = t.match(/window\.__[A-Z_]+__\s*=\s*([\s\S]{0,1200})/); if (st) console.log('STATE>', st[0]);
    const links = [...new Set([...t.matchAll(/href="([^"]+)"/g)].map(m => m[1]))].filter(h => /\/p\/|product|item|\d{7,}/i.test(h)).slice(0, 12);
    console.log('links:\n ', links.join('\n  '));
    const prices = [...t.matchAll(/([\d,]{3,7}(?:\.\d\d)?)\s*(?:₪|&#8362;|ש"ח)|₪\s*([\d,]{3,7})/g)].slice(0, 10).map(m => m[0]);
    console.log('prices:', prices.join(' | '));
    const i = t.search(/price|מחיר/i); console.log('SNIP>', t.slice(Math.max(0, i - 400), i + 900).replace(/\s+/g, ' '));
  } catch (e) { console.log('\n=====', u, 'ERR', e.message); }
}

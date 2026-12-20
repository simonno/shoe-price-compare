// One-off look at Bug's category listing structure (respects robots.txt via lib/http). Approved by the owner on 2026-12-20.
import { get } from '../lib/http.js';
for (const u of process.argv.slice(2)) {
  try {
    const t = await get(u);
    console.log('\n=====', u, 'len', t.length);
    if (/<urlset|<sitemapindex/.test(t)) { const l = [...t.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]); console.log('LOCS', l.length, '\n ', l.slice(0, 25).join('\n  ')); continue; }
    let n = 0;
    for (const m of t.matchAll(/₪|ש"ח/g)) {
      if (n++ > 3) break;
      console.log('AROUND>', t.slice(Math.max(0, m.index - 1500), m.index + 200).replace(/\s+/g, ' '));
    }
    const attrs = [...new Set([...t.matchAll(/data-[a-z-]*(?:id|sku|price|product)[a-z-]*="/gi)].map(m => m[0]))].slice(0, 30);
    console.log('ATTRS>', attrs.join(' '));
    const pagers = [...new Set([...t.matchAll(/href="([^"]*page=\d+[^"]*)"/g)].map(m => m[1]))].slice(0, 5);
    console.log('PAGERS>', pagers.join(' | '));
  } catch (e) { console.log('\n=====', u, 'ERR', e.message); }
}

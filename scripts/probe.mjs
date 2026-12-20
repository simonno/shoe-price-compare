// One-off: list Bug category links (respects robots.txt via lib/http). Approved by the owner on 2026-12-20.
import { get } from '../lib/http.js';
for (const u of process.argv.slice(2)) {
  try {
    const t = await get(u);
    const cats = new Map();
    for (const m of t.matchAll(/<a[^>]+href="(\/\d{2,5}-[^"?#]+|\/[a-z]+\/?)"[^>]*>([^<]{2,60})<\/a>/g)) cats.set(decodeURIComponent(m[1]), m[2].trim());
    console.log('\n=====', u, cats.size);
    for (const [h, n] of cats) if (/קפה|מדיח|מקרר|כביסה|מייבש|מיקרוגל|תנור|שואב|טיגון|סמארטפון|iphone|אייפון|airpods|אוזני|טאבלט|ipad|טלוויזי|smartphone|coffee/i.test(n + h)) console.log(h, '|', n);
  } catch (e) { console.log('\n=====', u, 'ERR', e.message); }
}

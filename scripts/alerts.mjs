// Telegram deal-alert bot. Runs every 15 minutes in GitHub Actions (see .github/workflows/alerts.yml).
// 1. Reads new messages: "blanca vagabond 39", a /start link from a product page, /list, /stop.
// 2. Checks each watched model in its size at every store, live, and sends a message on a sale or price drop.
// Needs the repository secret TELEGRAM_BOT_TOKEN. State is kept in state/alerts.json (Actions cache, not the repo).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { STORES } from '../lib/stores.js';
import { get } from '../lib/http.js';
import { productId, encSize, parseText, search, total, offerState, evaluate, alertText, label } from '../lib/alerts.js';

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const SITE = process.env.SITE_URL || 'https://simonno.github.io/shoe-price-compare/';
const STATE = 'state/alerts.json';
const MAX_PER_CHAT = 25;
if (!TOKEN) { console.log('TELEGRAM_BOT_TOKEN is not set: the bot is off.'); process.exit(0); }

async function tg(method, body = {}) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!j.ok) throw new Error(`${method}: ${j.description}`);
  return j.result;
}
const say = (chat, text) => tg('sendMessage', { chat_id: chat, text, disable_web_page_preview: true }).catch(e => console.log('send failed', e.message));

let state = { offset: 0, watches: [] };
try { state = JSON.parse(await readFile(STATE, 'utf8')); } catch { /* first run */ }

let products;
try { products = JSON.parse(await readFile('site/data/products.json', 'utf8')).products; }
catch { products = (await (await fetch(SITE + 'data/products.json')).json()).products; }
const byId = new Map(products.map(p => [productId(p), p]));
const me = await tg('getMe');
const startLink = (p, size) => `https://t.me/${me.username}?start=${productId(p)}_${encSize(size)}`;

// Live price of every offer of a product in a size; falls back to the last collected data.
async function quotes(p, size) {
  const out = [];
  for (const o of p.offers) {
    const st = STORES[o.store];
    let s = null;
    try { s = offerState(await get(o.url + '.js', { json: true }), size); } catch (e) { console.log('live check failed', o.url, e.message); }
    if (!s && o.sizes && size in o.sizes) s = { available: o.sizes[size], price: o.price, listPrice: o.listPrice || o.price };
    if (s) out.push({ store: o.store, name: st?.name || o.store, url: o.url, ...s, total: total(s.price, st) });
  }
  return out;
}
const ils = n => '₪' + (Math.round(n * 100) / 100).toLocaleString('he-IL');

const HELP = [
  'היי! אני הבוט של comprè. אני שולח התראה כשיש מבצע על נעל שאת מחכה לה.',
  '',
  'כתבי לי דגם ומידה, למשל:',
  'blanca vagabond 39',
  '',
  'או לחצי על "התראה על מבצע" בעמוד המוצר באתר:',
  SITE,
  '',
  '/list – הנעליים שאני עוקב אחריהן',
  '/stop 2 – להפסיק את מספר 2 · /stop all – להפסיק הכל',
].join('\n');

async function addWatch(chat, p, size) {
  const mine = state.watches.filter(w => w.chat === chat);
  const id = productId(p);
  if (mine.some(w => w.id === id && w.size === size)) return say(chat, `אני כבר עוקב אחרי ${label(p)} במידה ${size}.`);
  if (mine.length >= MAX_PER_CHAT) return say(chat, `אפשר לעקוב אחרי עד ${MAX_PER_CHAT} נעליים. הסירי אחת עם /stop.`);
  const q = await quotes(p, size);
  const inS = q.filter(x => x.available).sort((a, b) => a.total - b.total);
  const w = { chat, id, size, title: label(p), base: inS[0]?.total ?? null, last: inS[0]?.total ?? null, lastAlert: null, since: new Date().toISOString() };
  state.watches.push(w);
  const now = inS[0]
    ? `כרגע הכי זול: ${ils(inS[0].total)} כולל משלוח ב${inS[0].name}${inS[0].listPrice > inS[0].price + 0.5 ? ` (כבר במבצע, ${Math.round((1 - inS[0].price / inS[0].listPrice) * 100)}% הנחה)` : ''}.`
    : `כרגע מידה ${size} אזלה בכל החנויות. אגיד לך כשהיא תחזור במבצע.`;
  return say(chat, `✅ עוקב אחרי ${w.title}, מידה ${size}.\n${now}\nאשלח הודעה כשיהיה מבצע או ירידת מחיר.\n${SITE}#/p/${id}`);
}

async function handle(msg) {
  const chat = msg.chat?.id;
  if (!chat || msg.chat.type !== 'private' || !msg.text) return;
  const c = parseText(msg.text);
  if (c.cmd === 'help') return say(chat, HELP);
  if (c.cmd === 'list') {
    const mine = state.watches.filter(w => w.chat === chat);
    if (!mine.length) return say(chat, 'עוד לא ביקשת התראות. כתבי דגם ומידה, למשל: blanca vagabond 39');
    return say(chat, mine.map((w, i) => `${i + 1}. ${w.title}, מידה ${w.size}${w.last != null ? ` · עכשיו ${ils(w.last)}` : ' · אזל'}`).join('\n') + '\n\nלהפסקה: /stop ומספר');
  }
  if (c.cmd === 'stop') {
    const mine = state.watches.filter(w => w.chat === chat);
    const drop = c.which === 'all' ? mine : [mine[c.which - 1]].filter(Boolean);
    if (!drop.length) return say(chat, 'לא מצאתי את המספר הזה. שלחי /list כדי לראות את הרשימה.');
    state.watches = state.watches.filter(w => !drop.includes(w));
    return say(chat, drop.length === 1 ? `הפסקתי לעקוב אחרי ${drop[0].title}, מידה ${drop[0].size}.` : `הפסקתי את כל ${drop.length} ההתראות.`);
  }
  if (c.cmd === 'needSize') return say(chat, `באיזו מידה? כתבי שוב עם המידה בסוף, למשל: ${c.query} 39`);
  if (c.cmd === 'watchId') {
    const p = byId.get(c.id);
    return p ? addWatch(chat, p, c.size) : say(chat, 'לא מצאתי את הדגם הזה, אולי הוא כבר לא נמכר. נסי לכתוב את שמו ומידה.');
  }
  if (c.cmd === 'search') {
    const hits = search(products, c.query, c.size);
    if (!hits.length) return say(chat, `לא מצאתי "${c.query}" במידה ${c.size}. נסי מילים אחרות, למשל מותג ושם דגם.`);
    if (hits.length === 1) return addWatch(chat, hits[0], c.size);
    return say(chat, `מצאתי כמה דגמים. לחצי על הנכון:\n\n` + hits.slice(0, 6).map((p, i) => `${i + 1}. ${label(p)}\n${startLink(p, c.size)}`).join('\n\n') + (hits.length > 6 ? `\n\nועוד ${hits.length - 6}. אפשר לדייק עם צבע או שם דגם.` : ''));
  }
}

// 1. New messages.
const updates = await tg('getUpdates', { offset: state.offset, timeout: 0, allowed_updates: ['message'] });
for (const u of updates) {
  state.offset = u.update_id + 1;
  try { await handle(u.message); } catch (e) { console.log('message failed', e.message); }
}

// 2. Check watches (each product and size once, even if several people watch it).
let sent = 0;
const cache = new Map();
for (let i = 0; i < state.watches.length; i++) {
  const w = state.watches[i];
  const p = byId.get(w.id);
  if (!p) continue;
  const k = w.id + '|' + w.size;
  if (!cache.has(k)) cache.set(k, await quotes(p, w.size));
  const q = cache.get(k);
  const { alert, watch } = evaluate(w, q);
  state.watches[i] = watch;
  if (alert) { await say(w.chat, alertText(w, alert, q.filter(x => x.available).sort((a, b) => a.total - b.total))); sent++; }
}

await mkdir('state', { recursive: true });
await writeFile(STATE, JSON.stringify(state));
console.log(`${updates.length} messages, ${state.watches.length} watches, ${cache.size} checked, ${sent} alerts sent`);

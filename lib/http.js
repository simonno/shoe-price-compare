// Polite HTTP: one request at a time per host, a delay between requests,
// an honest User-Agent, and a robots.txt check before every path.
const UA = process.env.CRAWLER_UA || 'ShoePriceCompareBot/0.1 (+https://github.com/simonno/shoe-price-compare)';
const DELAY_MS = Number(process.env.CRAWL_DELAY_MS || 1500);
const robotsCache = new Map();
const lastHit = new Map();

const sleep = ms => new Promise(r => setTimeout(r, ms));

export function parseRobots(txt) {
  const rules = [];
  let applies = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const [, k, v] = m;
    if (k.toLowerCase() === 'user-agent') applies = v === '*';
    else if (applies && k.toLowerCase() === 'disallow' && v) rules.push(v);
  }
  return rules;
}

export function isAllowed(rules, path) {
  return !rules.some(r => {
    const re = new RegExp('^' + r.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*'));
    return re.test(path);
  });
}

async function allowed(url) {
  const u = new URL(url);
  if (!robotsCache.has(u.host)) {
    try {
      const res = await fetch(`${u.origin}/robots.txt`, { headers: { 'user-agent': UA } });
      robotsCache.set(u.host, res.ok ? parseRobots(await res.text()) : []);
    } catch { robotsCache.set(u.host, []); }
  }
  return isAllowed(robotsCache.get(u.host), u.pathname + u.search);
}

export async function get(url, { json = false } = {}) {
  if (!(await allowed(url))) throw new Error(`robots.txt disallows ${url}`);
  const host = new URL(url).host;
  const wait = (lastHit.get(host) || 0) + DELAY_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastHit.set(host, Date.now());
  const res = await fetch(url, { headers: { 'user-agent': UA, accept: json ? 'application/json' : 'text/html' } });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return json ? res.json() : res.text();
}

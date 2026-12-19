// Brand names and cross-store keys for any shoe brand.
// Stores spell brands differently ("VAGABOND SHOEMAKERS", "Vagabond", "ADIDAS"), and some
// (Ronen Chen) put their own name in vendor and the brand in the title.

const CANON = [
  ['Vagabond', /vagabond|vagbond|וגבונד|ווגבונד/i],
  ['Adidas', /adidas|אדידס/i],
  ['Nike', /\bnike\b|נייקי/i],
  ['Jordan', /\bjordan\b|ג'ורדן/i],
  ['New Balance', /new balance|ניו באלאנס/i],
  ['Converse', /converse|קונברס/i],
  ['Vans', /\bvans\b|ואנס/i],
  ['Puma', /\bpuma\b|פומה/i],
  ['Asics', /asics|אסיקס/i],
  ['Birkenstock', /birkenstock|בירקנשטוק/i],
  ['UGG', /\bugg\b|אגג/i],
  ['Dr. Martens', /dr\.? ?martens|ד"ר מרטינס|דוקטור מרטינס/i],
  ['Veja', /\bveja\b|וג'ה/i],
  ['Melissa', /melissa|מליסה/i],
  ['Alohas', /alohas/i],
  ['Steve Madden', /steve madden|סטיב מאדן/i],
  ['Unisa', /\bunisa\b|יוניסה/i],
  ['Lemon Jelly', /lemon jelly|לימון ג'לי/i],
  ['Angel Alarcon', /angel alarcon|\bangel\b/i],
  ['Columbia', /columbia|קולומביה/i],
  ['El Ganso', /el ganso|אל גנזו/i],
  ['Bimba y Lola', /bimba/i],
  ['Tous', /\btous\b/i],
  ['Superdry', /superdry/i],
  ['Timberland', /timberland|טימברלנד/i],
  ['Camper', /camper|קמפר/i],
  ['On', /\bon running\b|\bon cloud/i],
  ['Hoka', /\bhoka\b/i],
  ['Salomon', /salomon|סלומון/i],
  ['Crocs', /crocs|קרוקס/i],
];
// Vendors that are the store itself, not a brand
const STORE_VENDORS = /ronen ?chen|רונן חן|story|chozen|studio/i;

const titleCase = s => s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());

export const isKnownBrand = name => CANON.some(([n]) => n === name);
export function brandOf(vendor, title) {
  const v = String(vendor || '').trim();
  const hay = STORE_VENDORS.test(v) || !v ? String(title || '') : v + ' ' + String(title || '');
  for (const [name, re] of CANON) if (re.test(hay)) return name;
  if (v && !STORE_VENDORS.test(v)) return titleCase(v);
  // brand-less store listing: first Latin words of the title
  const m = String(title || '').match(/[A-Za-z][A-Za-z&.' ]{1,24}/);
  return m ? titleCase(m[0].trim().split(' ')[0]) : 'Other';
}

// Brand-specific style codes, which identify the same shoe at every store.
// Vagabond is handled in normalize.js; these cover the big sneaker brands.
const CODE = {
  Nike: /\b([A-Z]{2}\d{4}-\d{3})\b/,          // DD1391-100
  Jordan: /\b([A-Z]{2}\d{4}-\d{3})\b/,
  Adidas: /\b([A-Z]{1,2}\d{4,5})\b/,          // B75806, IE3437, GY7924
  'New Balance': /\b([UMW][A-Z]?\d{3,4}[A-Z0-9]{0,4})\b/, // U9060ZGB, WL574EVG
  Asics: /\b(1[02]\d{2}A\d{3}[-.]?\d{3})\b/,  // 1201A256-001
  Converse: /\b([AM]?\d{5,6}C)\b/,            // 162050C, A01234C
};
export function brandCode(brand, ...texts) {
  const re = CODE[brand];
  if (!re) return null;
  for (const t of texts) {
    const m = String(t || '').toUpperCase().match(re);
    if (m) return m[1].replace('.', '-');
  }
  return null;
}

// Fallback identity: the Latin model words of the title (brand removed) — "Samba OG", "Gel 1130".
const STOP = /^(for|women|woman|men|man|unisex|kids|shoes?|sneakers?|boots?|sandals?|slides?|leather|suede|black|white|brown|beige|grey|gray|navy|low|high|mid|the|og|x)$/i;
export function modelWords(brand, title) {
  const t = String(title || '').replace(new RegExp(brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), ' ');
  const words = (t.match(/[A-Za-z0-9][A-Za-z0-9.'-]*/g) || []).filter(w => !STOP.test(w));
  return words.slice(0, 4).join(' ');
}

// Appliance and electronics brands, so "MIDEA" (Home Center) and "Midea" (Bug) are one brand.
const LIST = ['Apple', 'Samsung', 'LG', 'Bosch', 'Siemens', 'Electrolux', 'AEG', 'Miele', 'Hoover', 'Candy', 'Beko', 'Midea', 'Haier', 'Whirlpool',
  'Electra', 'Tadiran', 'Sauter', 'Blomberg', 'Smeg', "De'Longhi", 'Nespresso', 'Philips', 'Breville', 'Ninja', 'Dyson', 'Xiaomi', 'Roborock', 'Dreame',
  'Tefal', 'Kenwood', 'Braun', 'Sony', 'JBL', 'Bose', 'Google', 'Nothing', 'Brandt', 'Gorenje', 'Fujicom', 'Sharp', 'Hitachi', 'Toshiba', 'Panasonic',
  'Sencor', 'Morphy Richards', 'Russell Hobbs', 'KitchenAid', 'Cookivate', 'Jura', 'Gaggia', 'Krups', 'Moulinex', 'Rowenta', 'Karcher', 'iRobot', 'Ecovacs',
  'JVC', 'Babyliss', 'Remington', 'Oral-B', 'Lenovo', 'Asus', 'HP', 'Dell', 'Acer', 'Microsoft', 'Huawei', 'OnePlus', 'Motorola', 'Nokia', 'Garmin',
  'Marshall', 'Sonos', 'Beats', 'Sennheiser', 'Hisense', 'TCL', 'Caffitaly', 'Lavazza', 'Sage', 'Trisa', 'Hamilton Beach', 'Black & Decker', 'Ariston',
  'Fagor', 'Frigidaire', 'Hotpoint', 'Indesit', 'Sharp', 'Shark', 'Vitamix', 'Nutribullet', 'Instant Pot', 'Cosori', 'Redmi', 'Realme', 'Infinix', 'Oppo', 'Vivo'];
const ALIAS = { delonghi: "De'Longhi", "de longhi": "De'Longhi", "de'longhi": "De'Longhi", 'oral b': 'Oral-B', kärcher: 'Karcher', 'black and decker': 'Black & Decker', 'black+decker': 'Black & Decker' };
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9'&+ ]/g, ' ').replace(/\s+/g, ' ').trim();
export function goodsBrand(...texts) {
  for (const t of texts) {
    const n = ' ' + norm(t) + ' ';
    for (const [a, c] of Object.entries(ALIAS)) if (n.includes(' ' + a + ' ')) return c;
    for (const b of LIST) if (n.includes(' ' + b.toLowerCase() + ' ')) return b;
  }
  return null;
}

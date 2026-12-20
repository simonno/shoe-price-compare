// Store rules: shipping, membership clubs and source of data.
// Values marked verify:true were not confirmed from the store's own page on 2026-12-19.
export const STORES = {
  story: {
    name: 'סטורי',
    url: 'https://www.storyonline.co.il',
    currency: 'ILS',
    abroad: false,
    source: { type: 'shopify', collections: ['nshym-n-lyym-kl-hmvtsrym', 'n-ly-gbrym-kl-hn-lyym'], audience: { 'nshym-n-lyym-kl-hmvtsrym': 'w', 'n-ly-gbrym-kl-hn-lyym': 'm' } }, // all women's + all men's shoes
    // storyonline.co.il home page: free shipping on orders over 249 ILS.
    shipping: { fee: 29.9, freeOver: 249, verify: ['fee'] },
    club: { name: 'story code', joinCost: 0, discountPct: null, freeShipping: false, verify: true },
  },
  chozen: {
    name: 'CHOZEN',
    url: 'https://www.chozen.co.il',
    currency: 'ILS',
    abroad: false,
    source: { type: 'shopify', collections: ['shoes'] },
    // chozen.co.il/policies/shipping-policy: 29 ILS, free from 199 ILS.
    shipping: { fee: 29, freeOver: 199 },
    club: { name: 'CHOZEN REWARDS', joinCost: 0, discountPct: null, freeShipping: false, verify: true },
  },
  ronenchen: {
    name: 'רונן חן',
    url: 'https://ronenchen.co.il',
    currency: 'ILS',
    abroad: false,
    source: { type: 'shopify', collections: ['shoes'], audience: { shoes: 'w' } }, // a women's label
    // ronenchen.co.il/policies/shipping-policy: courier delivery free, no minimum stated.
    shipping: { fee: 0, freeOver: 0 },
    club: null,
  },
  stevemadden: {
    name: 'סטיב מאדן',
    url: 'https://www.stevemadden.co.il',
    currency: 'ILS',
    abroad: false,
    source: { type: 'shopify',
      collections: ['womens-booties', 'womens-dress', 'platforms', 'womens-flats', 'womens-sneakers', 'womens-sandals', 'womens-sliders', 'mens-sandals', 'mens-sneakers', 'mens-boots', 'mens-dress'],
      audience: { 'womens-booties': 'w', 'womens-dress': 'w', platforms: 'w', 'womens-flats': 'w', 'womens-sneakers': 'w', 'womens-sandals': 'w', 'womens-sliders': 'w', 'mens-sandals': 'm', 'mens-sneakers': 'm', 'mens-boots': 'm', 'mens-dress': 'm' } },
    // stevemadden.co.il/policies/shipping-policy: 25 ILS under 299 ILS, free from 299 ILS.
    shipping: { fee: 25, freeOver: 299 },
    club: null,
  },
  mashbir: {
    name: 'המשביר 365',
    url: 'https://365mashbir.co.il',
    currency: 'ILS',
    abroad: false,
    source: { type: 'shopify',
      collections: ['n-ly-nshym', 'n-ly-gbrym', encodeURIComponent('נעלי-ילדים-ונוער'), encodeURIComponent('נעלי-תינוקות')],
      audience: { 'n-ly-nshym': 'w', 'n-ly-gbrym': 'm' } },
    // 365mashbir.co.il/policies/shipping-policy: 19.90 ILS home delivery, no free-shipping threshold stated.
    shipping: { fee: 19.9, freeOver: null },
    club: null,
  },
  megasport: {
    name: 'מגה ספורט',
    url: 'https://www.megasport.co.il',
    currency: 'ILS',
    abroad: false,
    source: { type: 'shopify', collections: ['women-shoes', 'men-shoes', 'kids-shoes'], audience: { 'women-shoes': 'w', 'men-shoes': 'm' } },
    // megasport.co.il/pages/shipping: 24.90 ILS under 300 ILS; free from 300 ILS on clothing and footwear.
    shipping: { fee: 24.9, freeOver: 300 },
    club: null,
  },
  footlocker: {
    name: 'Foot Locker',
    url: 'https://www.footlocker.co.il',
    currency: 'ILS',
    abroad: false,
    source: { type: 'shopify', collections: ['women-shoes', 'men-shoes', 'kids', 'teens', 'baby'], audience: { 'women-shoes': 'w', 'men-shoes': 'm' } },
    // footlocker.co.il home page: home delivery 14.9 ILS, free over 199 ILS.
    shipping: { fee: 14.9, freeOver: 199 },
    club: null,
  },
  shoesonline: {
    name: 'Shoesonline',
    url: 'https://www.shoesonline.co.il',
    currency: 'ILS',
    abroad: false,
    source: { type: 'shopify', collections: ['women-shoes', 'men-shoes'], audience: { 'women-shoes': 'w', 'men-shoes': 'm' } },
    // shoesonline.co.il/policies/shipping-policy: 19 ILS up to 249 ILS, free above 249 ILS.
    shipping: { fee: 19, freeOver: 249.01 },
    club: null,
  },
  homecenter: {
    name: 'הום סנטר',
    url: 'https://www.homecenter.co.il',
    currency: 'ILS',
    abroad: false,
    source: { type: 'shopify', collections: ['electric'], goods: true },
    // homecenter.co.il/policies/shipping-policy: pickup from a branch is free; the delivery fee varies by product and is not listed.
    shipping: { fee: null, freeOver: null, verify: ['fee'] },
    club: null,
  },
  idigital: {
    name: 'iDigital',
    url: 'https://www.idigital.co.il',
    currency: 'ILS',
    abroad: false,
    source: { type: 'shopify', goods: true, collections: ['apl-ps-iphone-17', 'apl-ps-iphone-17-pro', 'apl-ps-iphone-17e', 'apl-ps-iphone-air', 'apl-ps-iphone-16', 'apl-ps-iphone-16e', 'apl-ps-iphone-16-pro', 'apl-ps-iphone-15', 'apl-ps-11-inch-ipad-air-m4', 'apl-ps-2025-ipad-a16', 'apl-ps-ipad-mini-a17-pro', 'apl_ps_13-inch-macbook-air-m5-copy', 'apl_ps_15-inch-macbook-air-m5', 'apl-ps-14-inch-macbook-pro-m5', 'apl-ps-airpods-4', 'apl-ps-airpods-4-with-active-noise-cancellation', 'apl-ps-airpods-pro-2', 'apl-ps-airpods-max-2'] },
    // Shipping terms not confirmed yet.
    shipping: { fee: null, freeOver: null, verify: ['fee'] },
    club: null,
  },
  bug: {
    name: 'באג',
    url: 'https://www.bug.co.il',
    currency: 'ILS',
    abroad: false,
    source: { type: 'bug', maxPages: 8, categories: [
      { path: '/323-מכונות-כביסה-חזית', name: 'מכונות כביסה' },
      { path: '/315-מכונות-כביסה-משולבות', name: 'מכונות כביסה משולבות' },
      { path: '/281-מדיחי-כלים', name: 'מדיחי כלים' },
      { path: '/319-מכונות-קפה-אספרסו-–-קפסולות', name: 'מכונות קפה' },
      { path: '/refrigerators', name: 'מקררים' },
      { path: '/smartphones/', name: 'סמארטפונים' },
    ] },
    // bug.co.il: regular delivery free on orders over 179 ILS (fee below that not listed).
    shipping: { fee: null, freeOver: 179, verify: ['fee'] },
    club: null,
  },
  terminalx: {
    name: 'טרמינל X',
    url: 'https://www.terminalx.com',
    currency: 'ILS',
    abroad: false,
    // robots.txt disallows /catalogsearch/; brand pages are allowed.
    source: { type: 'terminalx', brandPath: '/brands/vagabond' },
    shipping: { fee: 19.9, freeOver: 199, verify: ['fee', 'freeOver'] },
    club: null,
  },
  asos: {
    name: 'ASOS',
    url: 'https://www.asos.com',
    currency: 'ILS', // ILS-only for Israeli delivery from 2027-01-06
    abroad: true,
    source: { type: 'feed', network: 'awin', feedEnv: 'ASOS_FEED_URL' },
    shipping: { fee: null, freeOver: null, verify: ['fee', 'freeOver'] },
    club: { name: 'ASOS Premier', joinCost: null, discountPct: 0, freeShipping: true, verify: true },
  },
  vagabond: {
    name: 'Vagabond, אתר רשמי',
    url: 'https://vagabond.com',
    currency: 'EUR',
    abroad: true,
    // The site refused automated requests on 2026-12-19: use an affiliate feed or a data deal.
    source: { type: 'feed', network: 'awin', feedEnv: 'VAGABOND_FEED_URL' },
    shipping: { fee: null, freeOver: null, verify: ['fee', 'freeOver'] },
    club: null,
  },
};

// Israeli personal-import tax rules (Tax Authority, as of Nov 2026).
export const IMPORT_TAX = {
  vatExemptUpToUsd: 75,
  vatPct: 18,
  dutyFromUsd: 500,
  footwearDutyPct: 12, // estimate: verify against the customs tariff for HS 6403
};

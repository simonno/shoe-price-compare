import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseShopifyProducts } from '../lib/adapters/shopify.js';
import { parseProductPage } from '../lib/adapters/terminalx.js';
import { parseAwinFeed } from '../lib/feeds/awin.js';
import { matchOffers } from '../lib/match.js';
import { rankOffers, finalPrice } from '../lib/pricing.js';
import { parseRobots, isAllowed } from '../lib/http.js';
import { STORES } from '../lib/stores.js';

const v = (size, price, compare, available) => ({ option1: 'Brown', option2: String(size), price: String(price), compare_at_price: compare ? String(compare) : null, available });
// Shapes follow the real products.json of both stores (Kelsey, article 2856110-04-089), 2026-12-19.
const story = parseShopifyProducts('story', 'https://www.storyonline.co.il', [{
  handle: '28561100408902', title: 'מגפיים גבוהים לנשים Kelsey',
  variants: [36, 37, 38, 39, 40, 41].map(s => v(s, 899.9, null, s >= 38 && s <= 40)),
}]);
const chozen = parseShopifyProducts('chozen', 'https://www.chozen.co.il', [{
  handle: '285611004089', title: 'KELSEY מגפיים', images: [{ src: 'https://cdn.example/kelsey.jpg' }],
  variants: [36, 37, 38, 39, 40, 41].map(s => v(s, 720, 900, true)),
}]);

test('shopify parser reads article, sizes and sale price', () => {
  assert.equal(story[0].article, '611004089');
  assert.deepEqual(story[0].sizes, { 36: false, 37: false, 38: true, 39: true, 40: true, 41: false });
  assert.equal(chozen[0].price, 720);
  assert.equal(chozen[0].listPrice, 900);
  assert.equal(chozen[0].model, 'Kelsey');
});

test('same article in two stores becomes one product', () => {
  const ps = matchOffers([...story, ...chozen]);
  assert.equal(ps.length, 1);
  assert.equal(ps[0].offers.length, 2);
  assert.equal(ps[0].image, 'https://cdn.example/kelsey.jpg');
});

test('ranking: size 37 only at CHOZEN, size 39 cheapest at CHOZEN', () => {
  const [p] = matchOffers([...story, ...chozen]);
  const rates = { ILS: 1, USD: 3.25, EUR: 3.8 };
  assert.deepEqual(rankOffers(p, '37', STORES, { rates }).map(r => r.store), ['chozen', 'chozen']);
  const r39 = rankOffers(p, '39', STORES, { rates });
  assert.equal(r39[0].store, 'chozen');
  assert.equal(r39[0].totalIls, 720); // over 199 ILS: free shipping
});

test('import tax: VAT above $75, duty above $500, nothing below', () => {
  const rates = { ILS: 1, USD: 3.25, GBP: 4.1 };
  const abroad = { abroad: true, shipping: { fee: 10, freeOver: null }, club: null };
  const cheap = finalPrice({ price: 50, listPrice: 50, currency: 'GBP' }, abroad, { rates });
  assert.equal(cheap.vatIls, 0); // 205 ILS = $63
  const mid = finalPrice({ price: 155, listPrice: 155, currency: 'GBP' }, abroad, { rates });
  assert.equal(mid.dutyIls, 0);
  assert.equal(mid.vatIls, Math.round((155 + 10) * 4.1 * 0.18 * 100) / 100);
  const big = finalPrice({ price: 450, listPrice: 450, currency: 'GBP' }, abroad, { rates });
  assert.ok(big.dutyIls > 0 && big.vatIls > 0);
});

test('awin feed rows are grouped into one offer per article with sizes', () => {
  const csv = 'brand_name,product_name,mpn,colour,size,search_price,rrp_price,in_stock,aw_deep_link,currency\n' +
    'Vagabond Shoemakers,Kelsey boots,5285611004089,Camel,38,149,155,1,https://x/1,GBP\n' +
    'Vagabond Shoemakers,Kelsey boots,5285611004089,Camel,39,149,155,0,https://x/1,GBP\n' +
    'Other,Boot,1,Black,38,10,10,1,https://x/2,GBP\n';
  const [o, ...rest] = parseAwinFeed('asos', csv);
  assert.equal(rest.length, 0);
  assert.equal(o.article, '611004089');
  assert.deepEqual(o.sizes, { 38: true, 39: false });
});

test('terminal x JSON-LD product page', () => {
  const ld = { '@type': 'ProductGroup', name: 'KELSEY מגפיים', sku: '285611004089', hasVariant: [
    { size: '38', offers: { price: 583.92, availability: 'https://schema.org/InStock' } },
    { size: '39', offers: { price: 583.92, availability: 'https://schema.org/OutOfStock' } }] };
  const o = parseProductPage(`<script type="application/ld+json">${JSON.stringify(ld)}</script>`, 'https://www.terminalx.com/x.html');
  assert.equal(o.article, '611004089');
  assert.deepEqual(o.sizes, { 38: true, 39: false });
});

test('style code matches across store formats (Story, CHOZEN, Ronen Chen, dashed)', async () => {
  const { vagabondArticle, formatArticle } = await import('../lib/normalize.js');
  assert.equal(vagabondArticle('28562321012001'), '623210120');
  assert.equal(vagabondArticle('285623210120'), '623210120');
  assert.equal(vagabondArticle('ilona-high-heel-boots-7623210120', '76232101200141'), '623210120');
  assert.equal(vagabondArticle('Ilona 6232-101-20 boot'), '623210120');
  assert.equal(formatArticle('623210120'), '6232-101-20');
  const ronen = parseShopifyProducts('ronenchen', 'https://ronenchen.co.il', [{ handle: 'ilona-high-heel-boots-7623210120', title: 'Ilona High Heel Boots',
    variants: [{ option1: 'black', option2: '39', sku: '76232101200139', price: '599.00', compare_at_price: '799.00', available: true }] }]);
  const chozen2 = parseShopifyProducts('chozen', 'https://www.chozen.co.il', [{ handle: '285623210120', title: 'ILONA',
    variants: [{ option1: '39', price: '640', compare_at_price: '800', available: false }] }]);
  const [p] = matchOffers([...ronen, ...chozen2]);
  assert.equal(p.offers.length, 2);
});

test('robots.txt: Terminal X search is off limits, brand pages are fine', () => {
  const rules = parseRobots('User-agent: *\nDisallow: /catalogsearch/\nDisallow: /checkout/\n');
  assert.equal(isAllowed(rules, '/catalogsearch/result/?q=vagabond'), false);
  assert.equal(isAllowed(rules, '/brands/vagabond'), true);
});

test('multi-brand: brand from vendor or title, codes and model-word matching', async () => {
  const { brandOf, brandCode, modelWords } = await import('../lib/brands.js');
  assert.equal(brandOf('VAGABOND SHOEMAKERS', 'x'), 'Vagabond');
  assert.equal(brandOf('Ronen Chen Online', 'Angel Alarcon Classics Boots'), 'Angel Alarcon');
  assert.equal(brandOf('ADIDAS', 'אדידס סניקרס SAMBA OG לנשים'), 'Adidas');
  assert.equal(brandCode('Nike', 'Air Force 1 DD8959-100'), 'DD8959-100');
  assert.equal(brandCode('Adidas', 'samba-og-b75806'), 'B75806');
  assert.equal(modelWords('Adidas', 'אדידס סניקרס SAMBA OG לנשים'), 'SAMBA');
  const a = parseShopifyProducts('chozen', 'https://c', [{ vendor: 'ADIDAS', handle: 'samba-1', title: 'אדידס סניקרס SAMBA לנשים',
    variants: [{ option1: 'לבן', option2: '38 2/3', price: '449', available: true }] }]);
  const b = parseShopifyProducts('story', 'https://s', [{ vendor: 'ADIDAS', handle: 'x', title: 'סניקרס לנשים Samba',
    variants: [{ option1: 'White', option2: '38 2/3', price: '429', available: true }] }]);
  assert.equal(a[0].brand, 'Adidas');
  assert.deepEqual(Object.keys(a[0].sizes), ['38 2/3']);
  const ps = matchOffers([...a, ...b]);
  assert.equal(ps.length, 1);
  assert.equal(ps[0].offers.length, 2);
});

test('importer code in the URL matches across stores (Story adds a suffix) and keeps colors apart', () => {
  const v = (s, a = true) => ({ option1: String(s), price: '500', available: a });
  const ch = parseShopifyProducts('chozen', 'https://www.chozen.co.il', [
    { vendor: 'VEJA', handle: '106vo2021383a', title: "וג'ה סניקרס VOLLEY לנשים", variants: [v(38), v(39)] },
    { vendor: 'VEJA', handle: '106vo2020875a', title: "וג'ה סניקרס VOLLEY לנשים", variants: [v(38)] }]);
  const st = parseShopifyProducts('story', 'https://www.storyonline.co.il', [
    { vendor: 'VEJA', handle: '106vo2021383a01', title: 'סניקרס לנשים Volley', variants: [{ option1: 'לבן', option2: '39', price: '480', available: true }] }]);
  const ps = matchOffers([...ch, ...st]);
  assert.equal(ps.length, 2);
  const both = ps.find(p => p.offers.length === 2);
  assert.ok(both);
  assert.deepEqual(both.offers.map(o => o.store).sort(), ['chozen', 'story']);
});

test('suffix trimming only at Story: two Zaxy colors stay apart', () => {
  const v = { option1: '38', price: '90', available: true };
  const ch = parseShopifyProducts('chozen', 'https://www.chozen.co.il', [{ vendor: 'ZAXY', handle: '2019069bg406', title: 'זאקסי סנדלים', variants: [v] }]);
  const st = parseShopifyProducts('story', 'https://www.storyonline.co.il', [{ vendor: 'ZAXY', handle: '2019069bg402195', title: 'כפכפים Hold', variants: [v] },
    { vendor: 'ZAXY', handle: '2019069bg40601', title: 'כפכפים Hold', variants: [v] }]);
  const ps = matchOffers([...ch, ...st]);
  assert.equal(ps.length, 2);
  assert.ok(ps.some(p => p.offers.length === 2 && p.offers.every(o => /406/.test(o.url))));
});

test('audience: kids, women, men, unisex, from section or sizes', async () => {
  const { audienceOf } = await import('../lib/adapters/shopify.js');
  const v = { option1: '30', price: '100', available: true };
  assert.equal(parseShopifyProducts('chozen', 'https://c', [{ vendor: 'ADIDAS', handle: 'x1', title: 'אדידס סניקרס RUNFALCON לילדים', variants: [v] }])[0].audience, 'k');
  assert.equal(audienceOf('סנדלים לבנות', ['30']), 'kg');
  assert.equal(audienceOf('נעלי ספורט לבנים', ['30']), 'kb');
  assert.equal(audienceOf('אדידס סניקרס SAMBA לנשים', ['38']), 'w');
  assert.equal(audienceOf('סניקרס Samba', ['41'], 'm'), 'm');
  assert.equal(audienceOf("וג'ה סניקרס יוניסקס", ['38', '44']), 'u');
  assert.equal(audienceOf('Boston', ['36', '37', '38', '39', '40', '41']), 'w');
  assert.equal(audienceOf('Boston', ['41', '42', '43', '44', '45']), 'm');
});

test('sizes overrule labels: 40 and under women, 41 and up men, 35 and under kids', async () => {
  const { audienceOf } = await import('../lib/adapters/shopify.js');
  assert.equal(audienceOf('סניקרס יוניסקס', ['36', '37', '38', '39', '40']), 'w');
  assert.equal(audienceOf('סניקרס לגברים', ['37', '38', '39', '40']), 'w');
  assert.equal(audienceOf('סניקרס', ['41', '42', '43', '44']), 'm');
  assert.equal(audienceOf('סניקרס לנשים', ['20', '21', '22']), 'k');
  assert.equal(audienceOf('סניקרס יוניסקס', ['37', '38', '42', '44']), 'u');
});

import { goodsCode, parseShopifyGoods } from '../lib/adapters/shopify.js';
test('goods: model numbers and Apple keys', () => {
  assert.equal(goodsCode('Midea', "מדיח כלים צר שחור 9 תכניות דגם WQP8-W7634-B"), 'WQP8W7634B');
  assert.equal(goodsCode('Jvc', "רמקול נייד 8 אינץ' 30W נטען דגם XS-N3133PB"), 'XSN3133PB');
  assert.equal(goodsCode('Apple', 'iPhone 16 Pro', 'Black Titanium / 256GB'), goodsCode('Apple', 'Apple iPhone 16 Pro 256GB', 'Black Titanium'));
  assert.notEqual(goodsCode('Apple', 'iPhone 16 Pro', 'Black / 256GB'), goodsCode('Apple', 'iPhone 16 Pro', 'Black / 512GB'));
  const o = parseShopifyGoods('x', 'https://s', [{ title: 'iPhone 16', vendor: 'iDigital', handle: 'iphone-16', variants: [
    { id: 1, option1: 'Black', option2: '128GB', price: '3299.00', compare_at_price: null, available: true },
    { id: 2, option1: 'Black', option2: '256GB', price: '3799.00', compare_at_price: '3999.00', available: false }] },
    { title: 'iDigital Care for iPhone', vendor: 'iDigital', handle: 'care', variants: [{ id: 3, price: '499', available: true }] }]);
  assert.equal(o.length, 2);
  assert.equal(o[0].brand, 'Apple'); assert.equal(o[0].dept, 'goods'); assert.equal(o[1].inStock, false); assert.equal(o[1].listPrice, 3999);
  assert.ok(o[1].url.endsWith('?variant=2'));
});

import { parseBugListing } from '../lib/adapters/bug.js';
import { goodsCodes } from '../lib/adapters/shopify.js';
test('Bug listing cubes and model numbers match Home Center', () => {
  const html = `<div class="span_4_of_12 col float-right-col product-cube pc-gaee" data-prodID="109509" data-statusid="1"><div class="bordered-product product-cube-inner-1"><a><img data-original="https://www.lastprice.co.il/uploadimages/383542(4).jpg" title="מדיח כלים 8 תוכניות Midea WQP8-W7634-B מידאה - באג" alt=""></a> <h4> <a href="/מדיח-midea-44112200" class="tpurl">מדיח</a> </h4> <div class="bottom"> <div class="price"> <span> 1,790 ₪</span> </div> </div></div>
  <div class="span_4_of_12 col product-cube" data-prodID="2"><img data-original="/x.jpg" title="סמארטפון iPhone 16 128GB אפל - Apple - באג"><h4><a href="/brand/apple/color/black/iphone16/128gb">x</a></h4><div class="price"><span> 3,569 ₪</span></div></div>`;
  const o = parseBugListing(html);
  assert.equal(o.length, 2);
  assert.equal(o[0].brand, 'Midea'); assert.equal(o[0].price, 1790); assert.equal(o[0].article, 'WQP8W7634B');
  assert.ok(goodsCodes('Midea', 'מדיח כלים צר שחור 9 תכניות דגם WQP8-W7634-B').includes('WQP8W7634B'));
  assert.equal(o[1].brand, 'Apple');
  assert.equal(o[1].article, goodsCodes('Apple', 'iPhone 16', 'Black / 128GB')[0]);
  assert.ok(goodsCodes('Hoover', 'מכונת כביסה Hoover HBR 412BL10G-80').includes('HBR412BL10G80'));
});
test('Apple storage 1TB and 2TB stay apart', () => {
  assert.notEqual(goodsCodes('Apple', 'iPhone 17 Pro Max 2TB Cosmic Orange')[0], goodsCodes('Apple', 'סמארטפון iPhone 17 Pro Max 1TB Cosmic Orange Apple')[0]);
  assert.equal(goodsCodes('Apple', 'iPhone 17 Pro Max', '2TB / Cosmic Orange')[0], goodsCodes('Apple', 'סמארטפון iPhone 17 Pro Max 2TB Cosmic Orange Apple')[0]);
});

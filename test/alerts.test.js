import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseText, encSize, decSize, search, evaluate, offerState, productId, hid, slug } from '../lib/alerts.js';

test('bot understands messages', () => {
  assert.deepEqual(parseText('blanca vagabond 39'), { cmd: 'search', query: 'blanca vagabond', size: '39' });
  assert.deepEqual(parseText('בלנקה 38.5'), { cmd: 'search', query: 'בלנקה', size: '38.5' });
  assert.equal(parseText('blanca vagabond').cmd, 'needSize');
  assert.deepEqual(parseText('/start vagabond-1x2y_39p5'), { cmd: 'watchId', id: 'vagabond-1x2y', size: '39.5' });
  assert.equal(parseText('/start').cmd, 'help');
  assert.deepEqual(parseText('/stop 2'), { cmd: 'stop', which: 2 });
  assert.deepEqual(parseText('/stop all'), { cmd: 'stop', which: 'all' });
  assert.equal(parseText('/list').cmd, 'list');
  assert.equal(decSize(encSize('40 2/3')), '40 2/3');
});

test('ids match the site', () => {
  assert.equal(productId({ brand: 'New Balance', key: 'k1' }), 'new-balance-' + hid('k1'));
  assert.equal(slug('Dr. Martens'), 'dr-martens');
});

test('search needs every word and the size', () => {
  const P = [
    { brand: 'Vagabond', model: 'Blanca', key: 'a', offers: [{ title: 'מגפי Blanca', sizes: { '39': true } }] },
    { brand: 'Vagabond', model: 'Blanca', key: 'b', offers: [{ title: 'מגפי Blanca', sizes: { '41': true } }] },
    { brand: 'Vagabond', model: 'Cosmo', key: 'c', offers: [{ title: 'Cosmo', sizes: { '39': true } }] },
  ];
  assert.deepEqual(search(P, 'blanca vagabond', '39').map(p => p.key), ['a']);
});

test('alerts on a new sale once, again only when cheaper', () => {
  const q = (price, list, available = true) => [{ name: 'סטורי', url: 'u', available, price, listPrice: list, total: price }];
  let w = { base: 600, lastAlert: null, size: '39', title: 'Blanca' };
  let r = evaluate(w, q(600, 600)); assert.equal(r.alert, null); w = r.watch;
  r = evaluate(w, q(450, 600)); assert.equal(r.alert.kind, 'sale'); assert.equal(r.alert.pct, 25); w = r.watch;
  r = evaluate(w, q(450, 600)); assert.equal(r.alert, null); w = r.watch;
  r = evaluate(w, q(400, 600)); assert.equal(r.alert.kind, 'sale'); w = r.watch;
  r = evaluate(w, q(400, 600, false)); assert.equal(r.alert, null); assert.equal(r.watch.lastAlert, null);
});

test('alerts on a plain price drop of 5% or 20 ILS', () => {
  const q = price => [{ name: 'x', url: 'u', available: true, price, listPrice: price, total: price }];
  assert.equal(evaluate({ base: 600, lastAlert: null }, q(590)).alert, null);
  assert.equal(evaluate({ base: 600, lastAlert: null }, q(560)).alert.kind, 'drop');
});

test('reads a Shopify product .js body', () => {
  const js = { variants: [{ option1: 'שחור', option2: '39', price: 45000, compare_at_price: 60000, available: true }] };
  assert.deepEqual(offerState(js, '39'), { available: true, price: 450, listPrice: 600 });
  assert.equal(offerState(js, '40'), null);
});

// Final-price engine: promo, club, shipping, Israeli import tax, currency.
// Returns both "as you are" and "if you join the club" totals.
import { IMPORT_TAX } from './stores.js';

export function finalPrice(offerRec, store, { rates = { ILS: 1 }, member = false, joining = false, promoPct = 0, tax = IMPORT_TAX } = {}) {
  const r = rates[offerRec.currency] ?? (() => { throw new Error(`no rate for ${offerRec.currency}`); })();
  const club = store.club;
  let item = offerRec.price * (1 - promoPct / 100);
  const clubPct = member && club?.discountPct ? club.discountPct : 0;
  item *= 1 - clubPct / 100;

  const freeByClub = member && club?.freeShipping;
  const freeByThreshold = store.shipping.freeOver != null && item >= store.shipping.freeOver;
  const ship = freeByClub || freeByThreshold ? 0 : (store.shipping.fee ?? 0);

  const itemIls = item * r, shipIls = ship * r;
  const usdValue = itemIls / rates.USD;
  let duty = 0, vat = 0;
  if (store.abroad && usdValue > tax.vatExemptUpToUsd) {
    if (usdValue > tax.dutyFromUsd) duty = (itemIls + shipIls) * tax.footwearDutyPct / 100;
    vat = (itemIls + shipIls + duty) * tax.vatPct / 100;
  }
  const join = joining ? (club?.joinCost ?? 0) : 0;
  const round = n => Math.round(n * 100) / 100;
  return {
    listIls: round(offerRec.listPrice * r), itemIls: round(itemIls), shippingIls: round(shipIls),
    dutyIls: round(duty), vatIls: round(vat), joinIls: round(join),
    totalIls: round(itemIls + shipIls + duty + vat + join),
    usdValue: round(usdValue), unknowns: [
      ...(store.shipping.fee == null && ship ? ['shipping fee'] : []),
      ...(joining && club?.joinCost == null ? ['club cost'] : []),
    ],
  };
}

// Ranks every store offering `size` for one matched product.
export function rankOffers(product, size, stores, opts = {}) {
  const { owned = {} } = opts;
  const rows = [];
  for (const o of product.offers) {
    if (!o.sizes[size]) continue;
    const store = stores[o.store];
    const isMember = Boolean(owned[o.store]);
    rows.push({ store: o.store, url: o.url, mode: isMember ? 'member' : 'guest', ...finalPrice(o, store, { ...opts, member: isMember }) });
    if (store.club && !isMember) rows.push({ store: o.store, url: o.url, mode: 'join', ...finalPrice(o, store, { ...opts, member: true, joining: true }) });
  }
  return rows.sort((a, b) => a.totalIls - b.totalIls);
}

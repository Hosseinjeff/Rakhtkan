// Buying: the payment seam, and what each purchase gives.
//
// On the web a payment is simulated: it always succeeds after a moment. In the
// Android app the real payment is reached through a bridge the app puts on the
// page as `window.RakhtkanBilling`:
//
//   RakhtkanBilling.purchase(productId)       // starts the store's payment
//   window.rakhtkanBillingResult(productId, status)
//                                             // the app calls back with
//                                             // 'ok', 'cancel' or 'error'
//
// Nothing is granted unless the result is 'ok'.

import { state, save, addCoins } from './state.js';
import { PRODUCTS, isOneTime } from './products.js';

/// True while the player has not bought Pro. There is no ad network in the game
/// yet; anything that will show an ad asks this first.
export function adsEnabled() {
  return !state.pro;
}

function bridge() {
  const native = typeof window !== 'undefined' ? window.RakhtkanBilling : null;
  return native && typeof native.purchase === 'function' ? native : null;
}

/// 'android' when the real payment bridge is there, 'web' for the simulation.
export function paymentMode() {
  return bridge() ? 'android' : 'web';
}

export function priceText(product) {
  return `${product.price.toLocaleString('fa-IR')} تومان`;
}

export function hasProduct(id) {
  if (id === 'pro') return state.pro;
  return state.purchases.includes(id);
}

/// Asks the payment service to charge for a product. Resolves 'ok', 'cancel'
/// or 'error'; it never rejects.
export function purchase(id) {
  if (!PRODUCTS[id]) return Promise.resolve('error');
  const native = bridge();
  if (!native) return new Promise((resolve) => setTimeout(() => resolve('ok'), 700));

  return new Promise((resolve) => {
    const finish = (status) => {
      delete window.rakhtkanBillingResult;
      resolve(status === 'ok' || status === 'cancel' ? status : 'error');
    };
    window.rakhtkanBillingResult = (productId, status) => {
      if (productId === id) finish(status);
    };
    try {
      native.purchase(id);
    } catch (error) {
      finish('error');
    }
  });
}

/// Gives a paid product to the player. Returns false for an unknown product or
/// a one-time product already owned; nothing changes then.
export function grantProduct(id) {
  const product = PRODUCTS[id];
  if (!product) return false;
  if (isOneTime(id) && hasProduct(id)) return false;

  if (product.kind === 'coins') {
    addCoins(product.coins);
    return true;
  }
  if (product.kind === 'pro') {
    state.pro = true;
  } else {
    for (const itemId of product.items) {
      if (!state.owned.includes(itemId)) state.owned.push(itemId);
    }
  }
  if (!state.purchases.includes(id)) state.purchases.push(id);
  save();
  return true;
}

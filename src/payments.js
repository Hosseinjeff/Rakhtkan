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
import { showAdBreak } from './ads.js';
import { recordPurchase } from './parentReport.js';

/// Pro removes every interstitial and rewarded ad from the game.
export function adsEnabled() {
  return !state.pro;
}

/// Optional native ad provider. The game still has its own ten-second promo,
/// so rewarded ads work on the web without a third-party SDK.
function adBridge() {
  const native = typeof window !== 'undefined' ? window.RakhtkanAds : null;
  return native && typeof native.showRewardedAd === 'function' ? native : null;
}

export function rewardedAdAvailable() {
  return adsEnabled();
}

export async function showRewardedAd() {
  if (!adsEnabled()) return 'unavailable';
  const native = adBridge();
  if (!native) return showAdBreak({ rewarded: true });
  try {
    const result = await native.showRewardedAd();
    if (result === 'rewarded' || result?.rewarded === true || result?.status === 'rewarded') return 'rewarded';
    if (result === 'closed' || result?.status === 'closed') return 'closed';
    return 'error';
  } catch (error) {
    return 'error';
  }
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

  recordPurchase(id);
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

/**
 * Buying Jeton. The order matters: the store takes the money, our server checks
 * the receipt and pays the Jeton, and only then the purchase is closed. A phone
 * that dies in between finds the open purchase again at the next start.
 */
import { Platform } from 'react-native';
import { post } from '@/api/client';

type Iap = typeof import('react-native-iap');
type Purchase = Parameters<Parameters<Iap['purchaseUpdatedListener']>[0]>[0];
let mod: Iap | null | undefined;
let ready = false;
function load(): Iap | null {
  if (mod !== undefined) return mod;
  if (Platform.OS === 'web') return (mod = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- a binary built without it must still start
    mod = require('react-native-iap') as Iap;
  } catch {
    mod = null;
  }
  return mod;
}
async function connect(): Promise<Iap | null> {
  const m = load();
  if (!m) return null;
  if (!ready) ready = await Promise.resolve(m.initConnection()).then(Boolean, () => false);
  return ready ? m : null;
}

/** The store's own prices, in the buyer's currency. */
export async function storePrices(skus: string[]): Promise<Record<string, string>> {
  const m = await connect();
  if (!m) return {};
  try {
    const list = (await m.fetchProducts({ skus, type: 'in-app' })) ?? [];
    return Object.fromEntries(list.map((p) => p as unknown as { id: string; displayPrice?: string }).filter((p) => p.displayPrice).map((p) => [p.id, p.displayPrice!]));
  } catch {
    return {};
  }
}

const receiptOf = async (m: Iap, p: Purchase): Promise<string | null> => {
  const token = (p as unknown as { purchaseToken?: string }).purchaseToken;
  if (Platform.OS === 'android') return token ?? null;
  return (await m.getReceiptDataIOS().catch(() => null)) || token || null;
};
async function settle(m: Iap, p: Purchase): Promise<number | null> {
  const receipt = await receiptOf(m, p);
  if (!receipt) return null;
  const r = await post<{ jeton: number }>('/wallet/purchase', { platform: Platform.OS === 'ios' ? 'apple' : 'google', receipt, sku: p.productId });
  if (!r.ok) return null;
  await m.finishTransaction({ purchase: p, isConsumable: true }).catch(() => undefined);
  return r.data.jeton;
}

export type BuyResult = { ok: true; jeton: number } | { ok: false; text: string };
export async function buy(sku: string): Promise<BuyResult> {
  const m = await connect();
  if (!m) return { ok: false, text: 'Mağazaya bağlanılamadı.' };
  return new Promise((resolve) => {
    const off: { remove: () => void }[] = [];
    const end = (r: BuyResult) => {
      off.forEach((x) => x.remove());
      resolve(r);
    };
    off.push(
      m.purchaseUpdatedListener((p) => {
        if (p.productId !== sku) return;
        void settle(m, p).then((jeton) => end(jeton === null ? { ok: false, text: 'Ödemen alındı ama henüz doğrulanamadı. Uygulamayı açınca jetonun gelecek.' } : { ok: true, jeton }));
      }),
      m.purchaseErrorListener((e) => end({ ok: false, text: /cancel/i.test(String(e.code)) ? '' : 'Satın alma tamamlanmadı. Ücret alınmadı.' })),
    );
    void Promise.resolve(m.requestPurchase({ request: Platform.OS === 'ios' ? { apple: { sku } } : { google: { skus: [sku] } }, type: 'in-app' })).catch(() => end({ ok: false, text: 'Mağaza bu ürünü bulamadı.' }));
  });
}

/** Purchases that were paid but never closed. Called once after signing in. */
export async function finishOpenPurchases(): Promise<number | null> {
  const m = await connect();
  if (!m) return null;
  try {
    let jeton: number | null = null;
    for (const p of await m.getAvailablePurchases()) jeton = (await settle(m, p)) ?? jeton;
    return jeton;
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────────────────────────
//  CDN page cache purge (18.12.2026). Public pages carry the cache tag `sayfa`
//  (next.config.js → Vercel-Cache-Tag) and are kept for 1 day. When a profile, card,
//  review or article changes — or a profile is hidden/removed — every cached page is
//  dropped at once, so the next visitor gets a freshly rendered page instead of the old one.
//  Uses the Vercel request context (same thing @vercel/functions' dangerouslyDeleteByTag
//  calls), so it needs no token and does nothing locally. Never throws.
//  Shared by middleware (edge) and server code: no imports here.
// ─────────────────────────────────────────────────────────────────

export const SAYFA_ETIKETI = 'sayfa';

type PurgeApi = { dangerouslyDeleteByTag?: (tag: string | string[]) => Promise<void> };

export async function sayfaOnbelleginiSil(): Promise<boolean> {
  try {
    const ctx = (globalThis as any)[Symbol.for('@vercel/request-context')]?.get?.() as { purge?: PurgeApi } | undefined;
    const sil = ctx?.purge?.dangerouslyDeleteByTag;
    if (!sil) {
      if (process.env.VERCEL) console.warn('onbellek: purge context missing');
      return false;
    }
    await sil.call(ctx!.purge, SAYFA_ETIKETI);
    return true;
  } catch (e) {
    console.error('onbellek:', e instanceof Error ? e.message : e);
    return false;
  }
}

/** Writes that change what a public page shows (profile, card, review replies, articles, premium). */
const DEGISTIREN_API = /^\/api\/(admin\/(talepler|claim-action|delete-entity|kaldirma|makale|premium-action|sahiplik|toggle-contact|update-entity|yorum-action|demo|kurum-talepleri)|panel\/(randevu-talepleri|randevu-ekle|delete-claim|makale|release-claim|reply-yorum|update-entity|upload-photo|yonetici|ozvelo|kurum-talebi)|kart|stripe\/webhook)(\/|$)/;

/**
 * True for a write that should drop the page cache. Only signed-in requests (Supabase auth
 * cookie) and Stripe webhooks (signature header) count, so anonymous POSTs cannot empty the
 * cache over and over. Profile removals purge from lib/profil-kaldirma.ts (isletmeGuncelle) once they are applied.
 */
export function sayfayiDegistirenIstekMi(yol: string, metot: string, cerez: string, stripeImzasi: boolean): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(metot.toUpperCase()) || !DEGISTIREN_API.test(yol)) return false;
  return yol.startsWith('/api/stripe/') ? stripeImzasi : /auth-token/.test(cerez);
}

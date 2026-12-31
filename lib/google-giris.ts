// ─────────────────────────────────────────────────────────────────
//  Google ile giriş — Supabase'in kendi OAuth yönlendirmesi yerine Google'a kendi
//  adresimizle gidilir, dönüş /api/auth/google/callback'e gelir. Böylece Google
//  ekranında <proje>.supabase.co değil hekimhane.com.tr görünür. Alınan kimlik
//  belirteci (id_token) signInWithIdToken ile Supabase oturumuna çevrilir.
//
//  Ortam: NEXT_PUBLIC_GOOGLE_CLIENT_ID (yoksa düğme gizlenir), GOOGLE_CLIENT_SECRET.
// ─────────────────────────────────────────────────────────────────
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export const GOOGLE_CEREZ = 'hh-google-giris';
export const GOOGLE_CEREZ_YOLU = '/api/auth/google';
export const GOOGLE_DONUS_YOLU = '/api/auth/google/callback';

export type GirisDurumu = { state: string; nonce: string; verifier: string; yol: string };

const rastgele = () => randomBytes(32).toString('base64url');

export function yeniGirisDurumu(yol: string): GirisDurumu {
  return { state: rastgele(), nonce: rastgele(), verifier: rastgele(), yol };
}

export const cerezeYaz = (d: GirisDurumu) => Buffer.from(JSON.stringify(d)).toString('base64url');

export function cerezdenOku(deger: string | undefined): GirisDurumu | null {
  if (!deger) return null;
  try {
    const d = JSON.parse(Buffer.from(deger, 'base64url').toString('utf8'));
    const tamam = ['state', 'nonce', 'verifier', 'yol'].every(k => typeof d?.[k] === 'string' && d[k]);
    return tamam ? d : null;
  } catch { return null; }
}

export function stateUyuyor(gelen: string | null, beklenen: string): boolean {
  const a = Buffer.from(gelen || ''), b = Buffer.from(beklenen);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Google'a nonce'un SHA-256 özeti (hex) gider; ham hâli Supabase'e verilir, o da özetleyip karşılaştırır. */
export function googleYetkiAdresi(clientId: string, origin: string, d: GirisDurumu): string {
  const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  u.search = new URLSearchParams({
    client_id: clientId,
    redirect_uri: origin + GOOGLE_DONUS_YOLU,
    response_type: 'code',
    scope: 'openid email profile',
    state: d.state,
    nonce: createHash('sha256').update(d.nonce).digest('hex'),
    code_challenge: createHash('sha256').update(d.verifier).digest('base64url'),
    code_challenge_method: 'S256',
    prompt: 'select_account',
    hl: 'tr',
  }).toString();
  return u.toString();
}

/** Tek kullanımlık kodu kimlik belirteciyle değiştirir. Hata olursa sebebiyle fırlatır (gizli değer içermez). */
export async function kimlikBelirteciAl(code: string, verifier: string, origin: string): Promise<string> {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    cache: 'no-store',
    body: new URLSearchParams({
      code,
      client_id: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: origin + GOOGLE_DONUS_YOLU,
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.id_token) throw new Error(`Google token ${r.status}: ${j?.error || 'id_token yok'}`);
  return j.id_token;
}

import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { ADMIN_EMAIL, adminGirisUyarisi } from '@/lib/admin-giris-uyari';
import { guvenliYol } from '@/lib/guvenli-yol';
import { GOOGLE_CEREZ, GOOGLE_CEREZ_YOLU, cerezdenOku, kimlikBelirteciAl, stateUyuyor } from '@/lib/google-giris';

export const dynamic = 'force-dynamic';

// Google'dan dönüş. Bu adres Google Cloud istemcisinde "Authorized redirect URI" olarak kayıtlıdır.
export async function GET(request: NextRequest) {
  const { origin, searchParams } = new URL(request.url);
  const durum = cerezdenOku(request.cookies.get(GOOGLE_CEREZ)?.value);
  const yol = guvenliYol(durum?.yol);

  const git = (hedef: string) => {
    const r = NextResponse.redirect(`${origin}${hedef}`);
    r.headers.set('Cache-Control', 'no-store');
    r.cookies.set(GOOGLE_CEREZ, '', { path: GOOGLE_CEREZ_YOLU, maxAge: 0 }); // tek kullanımlık
    return r;
  };
  const giriseDon = (hata: boolean) => {
    const q = new URLSearchParams({ redirect: yol });
    if (hata) q.set('error', 'auth');
    return git(`${yol.startsWith('/admin') ? '/admin/giris' : '/giris'}?${q}`);
  };

  if (!durum || !stateUyuyor(searchParams.get('state'), durum.state)) return giriseDon(true);
  // Kullanıcı Google ekranında vazgeçti: hata göstermeden giriş sayfasına dön.
  if (searchParams.get('error') === 'access_denied') return giriseDon(false);
  const code = searchParams.get('code');
  if (!code) return giriseDon(true);

  try {
    const token = await kimlikBelirteciAl(code, durum.verifier, origin);
    const response = git(yol);
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          get(name) { return request.cookies.get(name)?.value; },
          set(name, value, options) { response.cookies.set({ name, value, ...options }); },
          remove(name, options) { response.cookies.set({ name, value: '', ...options }); },
        },
      }
    );
    const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'google', token, nonce: durum.nonce });
    if (error) throw error;
    // E-posta listesine KAYIT YOK: ticari ileti izni alınmadı (bkz. /api/abone).
    if (data.user?.email === ADMIN_EMAIL) await adminGirisUyarisi(request.headers).catch(() => {});
    return response;
  } catch (e) {
    console.error('google-giris:', e instanceof Error ? e.message : e);
    return giriseDon(true);
  }
}

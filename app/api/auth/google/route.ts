import { NextResponse, type NextRequest } from 'next/server';
import { guvenliYol } from '@/lib/guvenli-yol';
import { GOOGLE_CEREZ, GOOGLE_CEREZ_YOLU, cerezeYaz, googleYetkiAdresi, yeniGirisDurumu } from '@/lib/google-giris';

export const dynamic = 'force-dynamic';

// Google ile girişi başlatır: /api/auth/google?redirect=/panel
export async function GET(request: NextRequest) {
  const { origin, searchParams } = new URL(request.url);
  const yol = guvenliYol(searchParams.get('redirect'));
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET) {
    console.error('google-giris: NEXT_PUBLIC_GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET eksik');
    return NextResponse.redirect(`${origin}${yol.startsWith('/admin') ? '/admin/giris' : '/giris'}?error=auth`);
  }

  const durum = yeniGirisDurumu(yol);
  const response = NextResponse.redirect(googleYetkiAdresi(clientId, origin, durum));
  response.headers.set('Cache-Control', 'no-store');
  response.cookies.set(GOOGLE_CEREZ, cerezeYaz(durum), {
    httpOnly: true, sameSite: 'lax', secure: origin.startsWith('https:'), path: GOOGLE_CEREZ_YOLU, maxAge: 600,
  });
  return response;
}

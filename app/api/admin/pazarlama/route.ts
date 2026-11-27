import { NextResponse, type NextRequest } from 'next/server';
import { isAdminRequest, ADMIN_EMAIL } from '@/lib/admin-auth';
import { sahiplikIstemcisi } from '@/lib/sahiplik';
import { supabaseDepo, resendPostaci } from '@/lib/pazarlama-depo';
import { denemeGonder, kampanyaAc, kampanyaKalanlari, parcaGonder, pazarlamaDurumu, retIsaretle } from '@/lib/pazarlama';
import { sablonBul } from '@/lib/pazarlama-sablonlari';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const fetchCache = 'force-no-store';
export const maxDuration = 60;

/* Admin → Pazarlama (lib/pazarlama.ts). Yalnız yönetici.
   GET  ?sablon=kod → { alicilar[], kampanyalar[], migration, gunlukKalan, gunlukSinir }
   POST { aksiyon:'deneme',   sablon, konu, metin, claimId }   → yalnız ADMIN_EMAIL'e, kayıtsız
   POST { aksiyon:'kampanya', sablon, konu, metin, claimIdler } → { kampanyaId, claimIdler (uygun olanlar), atlandi[] }
   POST { aksiyon:'kalanlar', kampanyaId }                     → { claimIdler } (henüz gönderilmemiş)
   POST { aksiyon:'gonder',   kampanyaId, claimIdler[] (≤10) } → { gonderildi, atlandi[], hatalar[], durdu }
   POST { aksiyon:'ret',      email }                          → "e-posta istemiyor" işareti
   Hata: { error } + durum kodu (503 = tablolar yok) */
const SITE = 'https://www.hekimhane.com.tr';
const sinir = () => {
  const n = Number(process.env.PAZARLAMA_GUNLUK_SINIR);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 60;
};
const hata = (mesaj: string, durum: number) => NextResponse.json({ error: mesaj }, { status: durum });

export async function GET(request: NextRequest) {
  if (!(await isAdminRequest(request))) return hata('Yetkisiz erişim', 403);
  const kod = request.nextUrl.searchParams.get('sablon') || 'halhatir';
  const sablon = sablonBul(kod);
  if (!sablon) return hata('Geçersiz şablon.', 400);
  try {
    const d = await pazarlamaDurumu(supabaseDepo(sahiplikIstemcisi()), sablon.kod, { simdi: new Date(), sinir: sinir() });
    return NextResponse.json({ ...d, gunlukSinir: sinir() });
  } catch (e: any) {
    console.error('admin/pazarlama GET:', e?.message || e);
    return hata(`Liste okunamadı: ${e?.message || 'sunucu hatası'}`, 500);
  }
}

export async function POST(request: NextRequest) {
  if (!(await isAdminRequest(request))) return hata('Yetkisiz erişim', 403);
  let b: any;
  try { b = await request.json(); } catch { return hata('Geçersiz istek.', 400); }
  const depo = supabaseDepo(sahiplikIstemcisi());
  try {
    let r;
    switch (b?.aksiyon) {
      case 'deneme':
        r = await denemeGonder(depo, resendPostaci, { sablon: String(b.sablon || ''), konu: String(b.konu || ''), metin: String(b.metin || ''), claimId: String(b.claimId || ''), adminEmail: ADMIN_EMAIL, site: SITE });
        break;
      case 'kampanya':
        if (!Array.isArray(b.claimIdler)) return hata('claimIdler gerekli.', 400);
        r = await kampanyaAc(depo, { sablon: String(b.sablon || ''), konu: String(b.konu || ''), metin: String(b.metin || ''), claimIdler: b.claimIdler.map(String) });
        break;
      case 'kalanlar':
        r = await kampanyaKalanlari(depo, String(b.kampanyaId || ''));
        break;
      case 'gonder':
        if (!Array.isArray(b.claimIdler)) return hata('claimIdler gerekli.', 400);
        r = await parcaGonder(depo, resendPostaci, { kampanyaId: String(b.kampanyaId || ''), claimIdler: b.claimIdler.map(String), simdi: new Date(), sinir: sinir(), adminEmail: ADMIN_EMAIL, site: SITE });
        break;
      case 'ret':
        r = await retIsaretle(depo, String(b.email || ''));
        break;
      default:
        return hata('Geçersiz işlem.', 400);
    }
    return r.ok ? NextResponse.json(r) : hata(r.mesaj, r.durum);
  } catch (e: any) {
    console.error('admin/pazarlama POST:', b?.aksiyon, e?.message || e);
    return hata(`İşlem tamamlanamadı: ${e?.message || 'sunucu hatası'}`, 500);
  }
}

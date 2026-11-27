import { NextResponse, type NextRequest } from 'next/server';
import { dogrulanmisOturum } from '@/lib/panel-oturum';
import { yetkiliEntityIdleri } from '@/lib/erisim';
import { kurumIstemcisi, kurumKolonuVar } from '@/lib/kurum-sunucu';
import { yasakIfade } from '@/lib/uyum';
import { IL_LISTE } from '@/lib/tr-il-ilce';
import { sendEmail, mailShell, esc } from '@/lib/email';
import { ADMIN_EMAIL } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

/*
 * Hekimin çalıştığı kurum listede yoksa: talep yöneticiye düşer (kurum_talepleri).
 *   GET  ?entity_id=d…  → bu hekimin son talebi (panelde "İnceleniyor" göstermek için)
 *   POST { entity_id, ad, il, ilce?, web? }
 * Talep açılınca hekimin görünen kurum adı yazdığı ad olur ama kurum bağı boşalır:
 * profilde düz metin, bağlantı yok, hiçbir kadroya girmez. Yönetici eşleştirince bağlanır.
 * Yalnız hekim profilinin sahibi/yöneticisi (asistan değil).
 */

async function yetkili(request: NextRequest, entityId: string) {
  const oturum = await dogrulanmisOturum(request);
  if (!oturum?.user?.email) return { hata: NextResponse.json({ error: 'Giriş yapılmamış' }, { status: 401 }) };
  if (!/^d[a-z0-9]{1,30}$/i.test(entityId)) return { hata: NextResponse.json({ error: 'Geçersiz hekim profili' }, { status: 400 }) };
  const admin = kurumIstemcisi();
  const ids = await yetkiliEntityIdleri(admin, oturum.user.email);
  if (!ids.includes(entityId)) return { hata: NextResponse.json({ error: 'Bu profili düzenleme yetkiniz yok' }, { status: 403 }) };
  return { admin, email: oturum.user.email.toLowerCase() };
}

export async function GET(request: NextRequest) {
  const entityId = request.nextUrl.searchParams.get('entity_id') || '';
  const y = await yetkili(request, entityId);
  if ('hata' in y) return y.hata;
  const { data, error } = await (y.admin as any).from('kurum_talepleri')
    .select('id,ad,il,ilce,durum,admin_notu,created_at,karar_at')
    .eq('doktor_id', entityId).order('created_at', { ascending: false }).limit(1);
  if (error) return NextResponse.json({ talep: null, altyapi: false });
  return NextResponse.json({ talep: (data || [])[0] || null, altyapi: true });
}

export async function POST(request: NextRequest) {
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Geçersiz istek' }, { status: 400 }); }
  const entityId = String(body?.entity_id || '');
  const y = await yetkili(request, entityId);
  if ('hata' in y) return y.hata;
  const { admin, email } = y;

  const ad = String(body?.ad || '').replace(/\s+/g, ' ').trim();
  const il = String(body?.il || '').trim();
  const ilce = String(body?.ilce || '').replace(/\s+/g, ' ').trim().slice(0, 60) || null;
  const webHam = String(body?.web || '').trim().slice(0, 300);
  if (ad.length < 3 || ad.length > 120) return NextResponse.json({ error: 'Kurumun adını yazın (3–120 karakter).' }, { status: 400 });
  if (!IL_LISTE.includes(il)) return NextResponse.json({ error: 'Kurumun bulunduğu ili seçin.' }, { status: 400 });
  if (webHam && !/^https?:\/\/[^\s]+\.[^\s]+$/i.test(webHam)) return NextResponse.json({ error: 'Web sitesi https:// ile başlayan bir adres olmalı.' }, { status: 400 });
  const sorun = yasakIfade(ad);
  if (sorun) return NextResponse.json({ error: `Kurum adında ${sorun} ifadesi kullanılamaz.` }, { status: 400 });

  if (!(await kurumKolonuVar(admin))) {
    return NextResponse.json({ error: 'Bu özellik henüz kuruluyor. Lütfen daha sonra tekrar deneyin.' }, { status: 503 });
  }

  // Bekleyen talep varsa yenisi açılmaz, güncellenir (aynı hekim art arda göndermesin)
  const { data: bekleyen, error: okumaHatasi } = await (admin as any).from('kurum_talepleri')
    .select('id').eq('doktor_id', entityId).eq('durum', 'bekliyor').limit(1);
  if (okumaHatasi) return NextResponse.json({ error: 'Bu özellik henüz kuruluyor. Lütfen daha sonra tekrar deneyin.' }, { status: 503 });
  const satir = { ad, il, ilce, web: webHam || null, talep_eden: email };
  const yazim = bekleyen?.[0]
    ? await (admin as any).from('kurum_talepleri').update(satir).eq('id', bekleyen[0].id)
    : await (admin as any).from('kurum_talepleri').insert({ ...satir, doktor_id: entityId });
  if (yazim.error) return NextResponse.json({ error: 'Talep kaydedilemedi. Lütfen tekrar deneyin.' }, { status: 500 });

  const { error: dHata } = await (admin as any).from('doktorlar')
    .update({ clinic_name: ad, kurum_tipi: null, kurum_id: null }).eq('id', entityId);
  if (dHata) return NextResponse.json({ error: 'Profil güncellenemedi. Lütfen tekrar deneyin.' }, { status: 500 });

  // Yöneticiye bildirim (best-effort)
  try {
    const { data: d } = await (admin as any).from('doktorlar').select('ad,soyad,unvan,spec').eq('id', entityId).maybeSingle();
    const hekim = [d?.unvan, d?.ad, d?.soyad].filter(Boolean).join(' ') || entityId;
    await sendEmail({
      to: ADMIN_EMAIL,
      subject: `Kurum talebi: ${ad} (${il})`,
      replyTo: email,
      html: mailShell('Yeni kurum talebi', `
        <p><strong>${esc(hekim)}</strong>${d?.spec ? ' · ' + esc(d.spec) : ''} çalıştığı kurumu listede bulamadı.</p>
        <p>Kurum: <strong>${esc(ad)}</strong><br>Konum: ${esc([ilce, il].filter(Boolean).join(', '))}${webHam ? `<br>Web: ${esc(webHam)}` : ''}</p>
        <p>Yönetim paneli → Kurum Talepleri'nden eşleştirin, yeni kurum oluşturun ya da reddedin.</p>`),
    });
  } catch { /* bildirim gitmese de talep kayıtlı */ }

  return NextResponse.json({ ok: true, clinic_name: ad });
}

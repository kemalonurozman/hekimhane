import { NextResponse, type NextRequest } from 'next/server';
import { revalidatePath } from 'next/cache';
import { isAdminRequest } from '@/lib/admin-auth';
import { kurumTipiMi, type KurumTipi } from '@/lib/kurum';
import {
  hekimiBagla, kurumAra, kurumGetir, kurumIstemcisi, kurumOlustur, kurumOnerileri,
} from '@/lib/kurum-sunucu';
import { IL_LISTE } from '@/lib/tr-il-ilce';
import { sendEmail, mailShell, esc } from '@/lib/email';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

/*
 * Admin → Kurum Talepleri (hekim çalıştığı kurumu listede bulamadı).
 *   GET                 → { talepler, migration }  (bekleyenlerde olası eşleşmeler)
 *   GET ?ara=&il=       → { sonuclar }  elle kurum arama
 *   POST { talepId, aksiyon: 'eslestir', kurumTipi, kurumId, bildir? }
 *   POST { talepId, aksiyon: 'olustur', kurumTipi, ad, il, ilce?, tur?, bildir? }
 *   POST { talepId, aksiyon: 'reddet', not?, bildir? }
 * bildir (varsayılan açık): talep eden hekime sonuç e-postası (hizmet bildirimi).
 */

const SITE = 'https://www.hekimhane.com.tr';
const db = (x: any) => x as any;

export async function GET(request: NextRequest) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Yetkisiz erişim' }, { status: 403 });
  const admin = kurumIstemcisi();
  const ara = request.nextUrl.searchParams.get('ara');
  if (ara !== null) {
    const il = request.nextUrl.searchParams.get('il') || null;
    return NextResponse.json({ sonuclar: await kurumAra(admin, ara.slice(0, 80), il, 20) });
  }

  const { data, error } = await db(admin).from('kurum_talepleri').select('*')
    .order('created_at', { ascending: false }).limit(300);
  if (error) return NextResponse.json({ talepler: [], migration: false });
  const talepler = (data || []) as any[];

  const dIds = Array.from(new Set(talepler.map(t => t.doktor_id)));
  const { data: dr } = dIds.length
    ? await db(admin).from('doktorlar').select('id,ad,soyad,unvan,spec,il,ilce,slug,clinic_name,kurum_tipi,kurum_id').in('id', dIds)
    : { data: [] };
  const doktorlar = new Map(((dr || []) as any[]).map(d => [d.id, d]));

  // Sonuçlanan taleplerde eşleşen/oluşturulan kurumun adı ve sayfası
  const sonucKurum = new Map<string, any>();
  for (const t of talepler) {
    if (t.sonuc_tipi && t.sonuc_id && !sonucKurum.has(`${t.sonuc_tipi}:${t.sonuc_id}`)) {
      sonucKurum.set(`${t.sonuc_tipi}:${t.sonuc_id}`, await kurumGetir(admin, t.sonuc_tipi, t.sonuc_id));
    }
  }

  const bekleyenler = talepler.filter(t => t.durum === 'bekliyor').slice(0, 40);
  const oneriler = new Map<string, any[]>();
  await Promise.all(bekleyenler.map(async t => {
    try { oneriler.set(t.id, await kurumOnerileri(admin, t.ad, t.il)); } catch { oneriler.set(t.id, []); }
  }));

  return NextResponse.json({
    migration: true,
    talepler: talepler.map(t => ({
      ...t,
      doktor: doktorlar.get(t.doktor_id) || null,
      oneriler: oneriler.get(t.id) || [],
      sonuc: t.sonuc_tipi ? sonucKurum.get(`${t.sonuc_tipi}:${t.sonuc_id}`) || null : null,
    })),
  });
}

async function hekimeBildir(talep: any, konu: string, govde: string) {
  if (!talep?.talep_eden) return;
  try {
    await sendEmail({ to: talep.talep_eden, subject: konu, html: mailShell(konu, govde), replyTo: 'info@hekimhane.com.tr' });
  } catch { /* bildirim gitmese de karar kayıtlı */ }
}

export async function POST(request: NextRequest) {
  if (!(await isAdminRequest(request))) return NextResponse.json({ error: 'Yetkisiz erişim' }, { status: 403 });
  let body: any;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Geçersiz istek' }, { status: 400 }); }
  const admin = kurumIstemcisi();
  const bildir = body?.bildir !== false;

  const { data: talep } = await db(admin).from('kurum_talepleri').select('*').eq('id', String(body?.talepId || '')).maybeSingle();
  if (!talep) return NextResponse.json({ error: 'Talep bulunamadı' }, { status: 404 });
  if (talep.durum !== 'bekliyor') return NextResponse.json({ error: 'Bu talep zaten sonuçlandı.' }, { status: 409 });
  const simdi = new Date().toISOString();

  if (body.aksiyon === 'reddet') {
    const not = String(body?.not || '').trim().slice(0, 500) || null;
    await db(admin).from('kurum_talepleri').update({ durum: 'reddedildi', admin_notu: not, karar_at: simdi }).eq('id', talep.id);
    // Hekimin profilinde talep ettiği ad hâlâ duruyorsa (bağsız) kaldırılır
    await db(admin).from('doktorlar').update({ clinic_name: null })
      .eq('id', talep.doktor_id).eq('clinic_name', talep.ad).is('kurum_id', null);
    if (bildir) await hekimeBildir(talep, 'Kurum talebiniz hakkında',
      `<p>"${esc(talep.ad)}" için gönderdiğiniz kurum talebini şu an profilinize ekleyemedik.</p>
       ${not ? `<p>Not: ${esc(not)}</p>` : ''}
       <p>Çalıştığınız kurumu panelinizdeki <strong>Profilimi Düzenle → Konum</strong> bölümünden listeden seçebilir ya da yeniden bildirebilirsiniz. Sorunuz olursa bu e-postayı yanıtlayın.</p>`);
    revalidatePath('/doktorlar', 'layout');
    return NextResponse.json({ ok: true });
  }

  let kurum;
  let durum: 'eslesti' | 'olusturuldu';
  if (body.aksiyon === 'eslestir') {
    kurum = await kurumGetir(admin, String(body?.kurumTipi || ''), String(body?.kurumId || ''));
    if (!kurum) return NextResponse.json({ error: 'Kurum bulunamadı' }, { status: 404 });
    durum = 'eslesti';
  } else if (body.aksiyon === 'olustur') {
    const tip = body?.kurumTipi;
    if (!kurumTipiMi(tip)) return NextResponse.json({ error: 'Kurum türü hastane ya da klinik olmalı' }, { status: 400 });
    const il = String(body?.il || '').trim();
    if (!IL_LISTE.includes(il)) return NextResponse.json({ error: 'Geçerli bir il seçin' }, { status: 400 });
    try {
      kurum = await kurumOlustur(admin, {
        tip: tip as KurumTipi, ad: String(body?.ad || talep.ad), il,
        ilce: String(body?.ilce || '').trim() || null, tur: String(body?.tur || '').trim() || null, web: talep.web,
      });
    } catch (e: any) {
      return NextResponse.json({ error: e?.message || 'Kurum oluşturulamadı' }, { status: 400 });
    }
    durum = 'olusturuldu';
  } else {
    return NextResponse.json({ error: 'Geçersiz işlem' }, { status: 400 });
  }

  try {
    const bagli = await hekimiBagla(admin, talep.doktor_id, kurum.tip, kurum.id);
    if (!bagli) throw new Error('Kurum bulunamadı');
  } catch (e: any) {
    return NextResponse.json({ error: `Hekim kuruma bağlanamadı: ${e?.message || 'hata'}` }, { status: 500 });
  }
  await db(admin).from('kurum_talepleri')
    .update({ durum, sonuc_tipi: kurum.tip, sonuc_id: kurum.id, karar_at: simdi }).eq('id', talep.id);

  if (bildir) await hekimeBildir(talep, 'Çalıştığınız kurum profilinize bağlandı',
    `<p>Talebiniz incelendi: profiliniz <strong>${esc(kurum.ad)}</strong> ile eşleştirildi.</p>
     <p>Artık bu kurumun Hekimhane sayfasındaki hekim listesinde görünüyorsunuz${kurum.href ? `: <a href="${SITE}${kurum.href}">${esc(kurum.ad)}</a>` : ''}.</p>`);

  revalidatePath('/doktorlar', 'layout');
  revalidatePath(kurum.tip === 'hastane' ? '/hastaneler' : '/klinikler', 'layout');
  return NextResponse.json({ ok: true, kurum });
}

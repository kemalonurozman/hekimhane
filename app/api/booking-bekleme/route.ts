import { NextResponse, type NextRequest } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { sendEmail, mailShell, satir, satirTel } from '@/lib/email';
import { ADMIN_EMAIL } from '@/lib/admin-auth';
import { BOOKING_ROLLER, BOOKING_KANALLAR, BOOKING_HACIM, BOOKING_URUNLER, DANISMANLIK_KONULAR, kanalEtiketi, talepEtiketi, etiketBul, telefonRakam, telKayitAnahtari } from '@/lib/booking';
import { IL_LISTE } from '@/lib/tr-il-ilce';

/*
 * Hekimhane Booking başvuruları (kurulum için arama / demo talebi).
 * - Tablo `booking_bekleme` (RLS açık, politika yok → yalnız service-role).
 * - Aynı e-posta tekrar gelirse yeni satır açılmaz, bilgiler güncellenir.
 * - Tablo henüz yoksa (migration çalışmadıysa) kayıt kaybolmasın diye
 *   admin e-postası yine gider; ziyaretçiye başarı döner.
 * - Bülten kutusu işaretlendiyse e-posta listesine (email_aboneleri) de eklenir.
 * - `hizli: true` (/ucretsiz-gorusme üst formu): yalnız işletme adı + telefon; e-posta yok → ziyaretçiye mail gitmez.
 * - urun='danismanlik' (/ucretsiz-gorusme): `kanallar` görüşme konularını taşır, talep = telefonla / online görüşme.
 */

const kirp = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const ROL_IDLER = new Set(BOOKING_ROLLER.map(r => r.id));
const KANAL_IDLER = new Set(BOOKING_KANALLAR.map(k => k.id));
const KONU_IDLER = new Set(DANISMANLIK_KONULAR.map(k => k.id));
const HACIM_IDLER = new Set(BOOKING_HACIM.map(h => h.id));
const ILLER = new Set(IL_LISTE);
const URUN_IDLER = new Set(BOOKING_URUNLER.map(u => u.id));

export async function POST(req: NextRequest) {
  let body: any;
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Geçersiz istek.' }, { status: 400 }); }

  // Bot tuzakları: gizli alan dolu ya da form 3 sn'den (iki alanlı hızlı formda 1 sn'den) kısa sürede gönderildi → sessizce "tamam"
  const sure = Number(body?.t) ? Date.now() - Number(body.t) : 99999;
  const hizli = body?.hizli === true;
  if (body?.website || sure < (hizli ? 1000 : 3000)) return NextResponse.json({ ok: true });

  const hizliTel = hizli ? telefonRakam(body?.tel) : null;
  const ad = hizli ? kirp(body?.kurum_adi, 160) : kirp(body?.ad, 60);
  const soyad = hizli ? '' : kirp(body?.soyad, 60);
  const email = hizli ? (hizliTel ? telKayitAnahtari(hizliTel) : '') : kirp(body?.email, 160).toLowerCase();
  const tel = kirp(body?.tel, 30);
  const rol = hizli ? '' : kirp(body?.rol, 30);
  const talep = body?.talep === 'demo' ? 'demo' : 'kurulum';
  const urun = hizli ? 'danismanlik' : URUN_IDLER.has(kirp(body?.urun, 30)) ? kirp(body?.urun, 30) : 'booking';
  const urunAd = etiketBul(BOOKING_URUNLER, urun);
  const kurum_adi = kirp(body?.kurum_adi, 160) || null;
  const il = ILLER.has(kirp(body?.il, 40)) ? kirp(body?.il, 40) : null;
  const gorusme = urun === 'danismanlik';
  const gecerliIdler = gorusme ? KONU_IDLER : KANAL_IDLER;
  const kanallar = Array.isArray(body?.kanallar)
    ? Array.from(new Set((body.kanallar as unknown[]).filter((k): k is string => typeof k === 'string' && gecerliIdler.has(k))))
    : [];
  const cagri_hacmi = HACIM_IDLER.has(kirp(body?.cagri_hacmi, 20)) ? kirp(body?.cagri_hacmi, 20) : null;
  const mesaj = kirp(body?.mesaj, 800) || null;
  const bulten = !hizli && body?.bulten === true;

  if (body?.izin !== true) return NextResponse.json({ error: 'Devam etmek için iletişim onayını işaretleyin.' }, { status: 400 });
  if (hizli) {
    if (ad.length < 2) return NextResponse.json({ error: 'İşletmenizin adını yazın.' }, { status: 400 });
    if (!hizliTel) return NextResponse.json({ error: 'Telefon numaranızı alan koduyla yazın.' }, { status: 400 });
  } else {
  if (!ad || !soyad) return NextResponse.json({ error: 'Adınızı ve soyadınızı yazın.' }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return NextResponse.json({ error: 'Geçerli bir e-posta adresi yazın.' }, { status: 400 });
  if (tel.replace(/\D/g, '').length < 10) return NextResponse.json({ error: 'Geçerli bir telefon numarası yazın.' }, { status: 400 });
  if (!ROL_IDLER.has(rol)) return NextResponse.json({ error: 'Kim olduğunuzu seçin.' }, { status: 400 });
  }

  const kayit = { ad, soyad, email, tel, rol, talep, urun, kurum_adi, il, kanallar, cagri_hacmi, mesaj, bulten };
  const db = supabaseAdmin() as any;

  // ── Kaydet (varsa güncelle) ──
  let tekrar = false;
  let tabloYok = false;
  try {
    const { data: var_ } = await db.from('booking_bekleme').select('id').eq('email', email).eq('urun', urun).limit(1);
    if (var_ && var_.length) {
      tekrar = true;
      const { error } = await db.from('booking_bekleme')
        .update({ ...kayit, updated_at: new Date().toISOString() })
        .eq('id', var_[0].id);
      if (error) throw error;
    } else {
      const { error } = await db.from('booking_bekleme').insert(kayit);
      if (error) throw error;
    }
  } catch (e: any) {
    // 42P01 / PGRST205: tablo yok (migration çalışmamış) → e-postayla yine de ulaştır
    if (e?.code === '42P01' || e?.code === 'PGRST205' || /booking_bekleme/.test(e?.message || '')) {
      tabloYok = true;
      console.error('booking_bekleme tablosu yok — add_booking_bekleme.sql çalıştırılmalı', e?.message);
    } else {
      console.error('booking_bekleme kayıt hatası:', e);
      return NextResponse.json({ error: 'Kaydınız alınamadı. Lütfen biraz sonra tekrar deneyin.' }, { status: 500 });
    }
  }

  // ── Bülten izni verildiyse genel e-posta listesine de ekle (check-then-insert) ──
  if (bulten) {
    try {
      const { data: abone } = await db.from('email_aboneleri').select('id')
        .eq('email', email).eq('tip', 'isletme').is('entity_id', null).limit(1);
      if (!abone || !abone.length) {
        await db.from('email_aboneleri').insert({ email, isim: `${ad} ${soyad}`, tip: 'isletme', kaynak: 'booking', aktif: true });
      }
    } catch { /* bülten kaydı ana akışı bozmaz */ }
  }

  // ── Bildirimler (hiçbiri ana akışı bozmaz) ──
  const kanalMetni = kanallar.map(k => kanalEtiketi(urun, k)).join(', ');
  const talepAd = talepEtiketi(urun, talep);
  try {
    const detay =
      satir('Özellik', urunAd) +
      satir(gorusme ? 'Görüşme biçimi' : 'Talep', talepAd) +
      (hizli ? '' : satir('Ad Soyad', `${ad} ${soyad}`)) +
      satirTel('Telefon', tel) +
      (hizli ? '' : satir('E-posta', email)) +
      satir('Kim', etiketBul(BOOKING_ROLLER, rol)) +
      satir('Kurum', kurum_adi) +
      satir('İl', il) +
      satir(gorusme ? 'Konuşmak istediği konular' : 'İlgilendiği kanallar', kanalMetni) +
      satir('Çağrı yoğunluğu', cagri_hacmi ? etiketBul(BOOKING_HACIM, cagri_hacmi) : null) +
      satir('Not', mesaj) +
      satir('Bülten izni', bulten ? 'Evet' : 'Hayır');
    const uyari = tabloYok
      ? `<p style="margin:14px 0 0;padding:10px 12px;border-radius:10px;background:#FFF4E5;color:#8A4B00;font-size:13px;"><strong>Dikkat:</strong> booking_bekleme tablosu yok, kayıt veritabanına yazılamadı. supabase/migrations/add_booking_bekleme.sql çalıştırılmalı. Bu e-postayı saklayın.</p>`
      : `<p style="margin-top:14px;font-size:12px;color:#6E6E73;">Admin panelinde “Booking Başvuruları” sekmesinden takip edebilirsiniz. Başvuranı arayın.</p>`;
    await sendEmail({
      to: ADMIN_EMAIL,
      subject: hizli
        ? `${tekrar ? 'Tekrar istedi — ' : ''}Sizi arayalım talebi: ${ad} — ${tel}`
        : gorusme
        ? `${tekrar ? 'Güncellendi — ' : ''}Ücretsiz görüşme talebi (${talepAd.toLocaleLowerCase('tr')}): ${ad} ${soyad} — arayın`
        : `${tekrar ? 'Güncellendi — ' : ''}${urunAd} ${talep === 'demo' ? 'demo talebi' : 'başvurusu'}: ${ad} ${soyad} — arayın`,
      html: mailShell(gorusme ? 'Yeni ücretsiz görüşme talebi' : talep === 'demo' ? `Yeni demo talebi — ${urunAd}` : `Yeni başvuru — ${urunAd}`, detay + uyari),
      ...(hizli ? {} : { replyTo: email }),
    });
  } catch { /* yok say */ }

  if (hizli) {
    // e-posta adresi yok, onay ekranda gösterilir
  } else if (!tekrar && gorusme) {
    try {
      const p = (m: string) => `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#1c1c1e;">${m}</p>`;
      const konuListe = kanallar.length
        ? p(`Konuşmak istediğiniz konular: <strong>${kanalMetni.replace(/[<>&]/g, '')}</strong>`)
        : '';
      await sendEmail({
        to: email,
        subject: 'Ücretsiz görüşme talebinizi aldık',
        html: mailShell('Görüşme talebinizi aldık',
          p(`Merhaba ${ad.replace(/[<>&]/g, '')},`) +
          p(`Ücretsiz görüşme talebinizi aldık. Ekibimiz sizi arayıp ${talep === 'demo' ? 'online görüşme' : 'telefon görüşmesi'} için size uygun bir saat belirleyecek.`) +
          konuListe +
          p('Görüşmede muayenehanenizin ya da kliniğinizin bugünkü durumuna birlikte bakıyor, hasta bulma, randevu ve iletişim konusunda size uygun önerileri konuşuyoruz. Görüşme ücretsizdir ve sizi hiçbir şey satın almaya yükümlü kılmaz.') +
          `<p style="margin:16px 0 0;"><a href="https://www.hekimhane.com.tr/ucretsiz-gorusme" style="display:inline-block;background:#1A335E;color:#fff;font-weight:700;font-size:14px;text-decoration:none;border-radius:10px;padding:11px 20px;">Görüşme sayfasını açın</a></p>
           <p style="margin:16px 0 0;font-size:12px;color:#6E6E73;line-height:1.6;">Bu e-postayı Hekimhane ücretsiz görüşme formunu doldurduğunuz için aldınız. Sorularınız için bu e-postayı yanıtlayabilirsiniz.</p>`),
        replyTo: 'info@hekimhane.com.tr',
      });
    } catch { /* yok say */ }
  } else if (!tekrar) {
    try {
      await sendEmail({
        to: email,
        subject: talep === 'demo' ? `${urunAd} demo talebinizi aldık` : `${urunAd} başvurunuzu aldık`,
        html: mailShell(talep === 'demo' ? 'Demo talebinizi aldık' : 'Başvurunuzu aldık',
          `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#1c1c1e;">Merhaba ${ad.replace(/[<>&]/g, '')},</p>
           <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#1c1c1e;">${talep === 'demo' ? `Demo talebinizi aldık. Ekibimiz sizi arayıp uygun bir saatte ${urunAd} özelliğini canlı olarak gösterecek.` : `Başvurunuzu aldık. Ekibimiz ${urunAd} hakkında bilgi vermek ve size yardımcı olmak için kısa süre içinde sizi arayacak.`}</p>
           <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#1c1c1e;">${urun === 'booking' ? 'Hekimhane Booking; telefon çağrılarınızı ve mesajlarınızı 7/24 yanıtlayan, randevu alan bir yapay zekâ asistanıdır. Hizmet, <strong>Ozvelo.com</strong> ortaklığıyla sunulmaktadır.' : 'Hekimhane; hekimlerin ve kliniklerin randevu, iletişim ve görünürlük işlerini tek yerden yönetmesi için araçlar sunar.'}</p>
           <p style="margin:16px 0 0;"><a href="https://www.hekimhane.com.tr/${urun === 'booking' ? 'booking' : 'neden-hekimhane'}" style="display:inline-block;background:#1A335E;color:#fff;font-weight:700;font-size:14px;text-decoration:none;border-radius:10px;padding:11px 20px;">Hekimhane’yi inceleyin</a></p>
           <p style="margin:16px 0 0;font-size:12px;color:#6E6E73;line-height:1.6;">Bu e-postayı ${urunAd} sayfasındaki formu doldurduğunuz için aldınız. Sorularınız için bu e-postayı yanıtlayabilirsiniz.</p>`),
        replyTo: 'info@hekimhane.com.tr',
      });
    } catch { /* yok say */ }
  }

  return NextResponse.json({ ok: true, tekrar });
}

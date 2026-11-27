// ─────────────────────────────────────────────────────────────────
//  Admin → Pazarlama: profil sahiplerine giden şablonlu e-postalar (Kas 2026).
//  İstemci + sunucu ORTAK ve SAF: önizleme = giden e-posta (aynı epostaOlustur). Sunucu importu KOYMA;
//  `node --test` da bu dosyayı doğrudan çalıştırır (enum/namespace yok, tip importları `import type`).
//  Akış: app/admin/PazarlamaTab.tsx → /api/admin/pazarlama → lib/pazarlama.ts
//  Tasarım: docs/superpowers/specs/2026-11-24-pazarlama-epostalari-design.md
//
//  Metin kuralı — yalnız kodda/sayfada GERÇEKTEN var olan iddia yazılır (2026-11-24 doğrulandı):
//    · asistan maddeleri = /booking KANALLAR (telefon, web sitesi, Instagram/Facebook). Booking ÜCRETLİ:
//      "ücretsiz" yazılmaz. Görüşme süresi sayfada yok → süre yazılmaz.
//    · HekimKart ücretsiz (/hekimkart "Tamamen ücretsiz"); yorum toplama kartı = QR'lı poster + e-posta daveti
//      (app/panel/YorumToplaKarti.tsx). Yanıt panelde app/panel/yorumlar.
//    · Pro özellikleri = lib/erken-uye-metin.ts ERKEN_UYE_OZELLIKLER. "Ücretsiz açıyoruz" paragrafı {pro_kalan}'a
//      bağlı: kontenjan okunamazsa ya da 0 ise kendiliğinden düşer. Fiyat lib/pro-plan.ts'ten.
//    · Makale ücretli, tek seferlik (lib/makale-fiyat.ts). Paketteki "öne çıkarma" maddesi YAZILMAZ.
//    · "Öne çıkma / sıralama / daha çok hasta" vaadi hiçbir şablonda yok (Pro sıralamayı etkilemez).
//    · 360° çekim şablonu yok (hizmet hazır değil, kullanıcı kararı 2026-11-24).
//  Hizmet = üyenin profil durumu ve zaten sahip olduğu ücretsiz araçlar → sahiplenilmiş herkese.
//  Tanıtım = ücretli bir şey ya da yeni teklif → yalnız ticari e-posta onayı olanlara (lib/pazarlama-alicilar.ts).
// ─────────────────────────────────────────────────────────────────
import { mailShell, esc } from './eposta-kabuk';
import { PRO_FIYAT_ETIKET } from './pro-plan';
import { MAKALE_FIYAT, tl } from './makale-fiyat';

const SITE = 'https://www.hekimhane.com.tr';
const IMZA = 'İyi çalışmalar,\nHekimhane ekibi';

export type PazarlamaTur = 'hizmet' | 'tanitim';
export type SablonKod = 'halhatir' | 'asistan' | 'yorumlar' | 'ucretsiz' | 'pro' | 'makale' | 'serbest';

export interface Buton { etiket: string; href: string }

export interface PazarlamaSablonu {
  kod: SablonKod;
  ad: string;
  /** Admin kartındaki tek satırlık açıklama */
  aciklama: string;
  tur: PazarlamaTur;
  konu: string;
  metin: string;
  butonlar: Buton[];
}

/** Alıcıya özel değerler (lib/pazarlama-alicilar.ts üretir). */
export interface AliciDegerleri {
  ad: string | null;
  profil: string;
  puan: number | null;
  eksikler: string[];
  yanitsizYorum: number;
  proKalan: number | null;
}

export const YER_TUTUCULAR = ['ad', 'profil', 'puan', 'eksikler', 'yanitsiz_yorum', 'pro_kalan', 'pro_fiyat'] as const;
export type YerTutucu = typeof YER_TUTUCULAR[number];

export const YER_TUTUCU_ACIKLAMA: Record<YerTutucu, string> = {
  ad: 'ad soyad (boşsa "Merhaba," olur)',
  profil: 'profil adı',
  puan: 'profil puanı (hastane/eczanede boş)',
  eksikler: 'eksik alanlar, en çok 3',
  yanitsiz_yorum: 'yanıt bekleyen yorum sayısı',
  pro_kalan: 'ücretsiz Pro kontenjanında kalan yer',
  pro_fiyat: `Pro aylık ücreti (${PRO_FIYAT_ETIKET})`,
};

export const PAZARLAMA_SINIR = { konuMin: 3, konuMax: 150, metinMin: 20, metinMax: 5000, parca: 10 } as const;

const EKSIK_EN_COK = 3;

export const PAZARLAMA_SABLONLARI: PazarlamaSablonu[] = [
  {
    kod: 'halhatir', tur: 'hizmet',
    ad: 'Hal hatır + ücretsiz bilgi güncelleme',
    aciklama: 'Nasılsınız diye sorar, profil bilgilerini ücretsiz güncellemeyi teklif eder.',
    konu: '{profil} profiliniz için küçük bir not',
    metin: [
      'Merhaba {ad},',
      'Nasılsınız? {profil} profilinizi Hekimhane\'de sahiplendiğinizden beri her şey yolunda mı, kısaca sormak istedik.',
      'Hastalar sizi Hekimhane\'de bulduğunda önce profilinizi görüyor. Profilinizin doluluk puanı şu an 100 üzerinden {puan}. Eksik görünenler: {eksikler}.',
      'Bunlarla uğraşacak vaktiniz yoksa biz ücretsiz yardımcı olalım. Bu e-postayı güncel bilgilerle yanıtlamanız ya da kısa bir görüşme ayarlamanız yeterli, profilinizi sizin yerinize düzenleriz.',
      IMZA,
    ].join('\n\n'),
    butonlar: [{ etiket: 'Profilimi aç', href: '/panel' }, { etiket: 'Ücretsiz görüşme ayarla', href: '/ucretsiz-gorusme' }],
  },
  {
    kod: 'asistan', tur: 'tanitim',
    ad: 'Yapay zekâ asistanı (Hekimhane Booking)',
    aciklama: 'Telefon, Instagram, Facebook ve web sitesi mesajlarını yanıtlayan asistanı tanıtır.',
    konu: 'Telefona ve mesajlara anında dönemediğiniz oluyor mu?',
    metin: [
      'Merhaba {ad},',
      'Hasta muayenedeyken çalan telefon, akşam gelen Instagram mesajı, web sitenizden gece yazılan soru… Hepsine anında dönmek kolay değil. Cevap gecikince hasta da çoğu zaman başka bir yere yazıyor.',
      'Bunun için size özel bir yapay zekâ asistanı kurabiliriz. Asistanı sizin çalışma saatleriniz ve hizmetlerinizle biz eğitiyoruz:\n• Telefonlarınızı 7/24 doğal bir sesle yanıtlar, gerektiğinde çağrıyı ekibinize aktarır.\n• Instagram ve Facebook mesajlarını yanıtlar, randevu taleplerini toplar.\n• Web sitenize eklenir, ziyaretçinin sorusunu anında yanıtlar ve uygun saati sunar.',
      'İsterseniz kısa bir görüşmede {profil} için nasıl çalışacağını gösterelim.',
      IMZA,
    ].join('\n\n'),
    butonlar: [{ etiket: 'Asistanı inceleyin', href: '/booking' }, { etiket: 'Görüşme ayarla', href: '/ucretsiz-gorusme' }],
  },
  {
    kod: 'yorumlar', tur: 'hizmet',
    ad: 'Yanıt bekleyen yorumlar',
    aciklama: 'Yanıtlanmamış hasta yorumu olanlara hatırlatır.',
    konu: 'Hastalarınızın yorumları yanıtınızı bekliyor',
    metin: [
      'Merhaba {ad},',
      '{profil} profilinizde {yanitsiz_yorum} hasta yorumu henüz yanıtlanmadı.',
      'Yorumları silemez ya da değiştiremezsiniz ama panelinizin Yorumlar bölümünden her birine yanıt yazabilirsiniz. Kısa ve nazik bir yanıt, profilinize bakan diğer hastalara da sizi tanıtır.',
      'Yanıt yazarken hastanın sağlık bilgisini paylaşmamaya dikkat edin. İsterseniz bu e-postayı yanıtlayın, ilk yanıtları birlikte yazalım.',
      IMZA,
    ].join('\n\n'),
    butonlar: [{ etiket: 'Yorumlara git', href: '/panel/yorumlar' }],
  },
  {
    kod: 'ucretsiz', tur: 'hizmet',
    ad: 'HekimKart ve yorum toplama kartı',
    aciklama: 'HekimKart\'ı olmayanlara iki ücretsiz aracı anlatır.',
    konu: 'Profilinizle gelen iki ücretsiz araç',
    metin: [
      'Merhaba {ad},',
      '{profil} profilinizle birlikte gelen ve henüz kullanmadığınız iki ücretsiz araç var:\n• HekimKart: telefonunuz, konumunuz, web siteniz ve sosyal medya hesaplarınız tek bağlantıda ve QR kodda.\n• Yorum toplama kartı: muayenehanenize asabileceğiniz QR kodlu bir poster ve hastalarınıza e-postayla gönderebileceğiniz yorum daveti.',
      'İkisi de panelinizden birkaç dakikada hazırlanır. İsterseniz bu e-postayı yanıtlayın, sizin için biz hazırlayalım.',
      IMZA,
    ].join('\n\n'),
    butonlar: [{ etiket: 'HekimKart\'ı inceleyin', href: '/hekimkart' }, { etiket: 'Panelimi aç', href: '/panel' }],
  },
  {
    kod: 'pro', tur: 'tanitim',
    ad: 'Hekimhane-Pro (ilk üyelere ücretsiz)',
    aciklama: 'Pro olmayanlara Pro\'yu anlatır; kontenjan varsa ücretsiz açmayı teklif eder.',
    konu: 'Hekimhane-Pro ile randevu takvimi ve sosyal medya bağlantıları',
    metin: [
      'Merhaba {ad},',
      'Hekimhane-Pro ile {profil} profilinize şunlar eklenir:\n• Randevu takvimi: çalışma saatlerinize göre online randevu alır, talepleri takvimde yönetirsiniz.\n• Web sitesi ve sosyal medya: iki web bağlantısı ile Instagram, Facebook ve LinkedIn hesaplarınız profilinizde görünür.\n• İki bildirim adresi: randevu bildirimleri iki ayrı e-posta adresine gider.\n• Yapay zekâ ile yönetim: randevularınızı ve yorumlarınızı yapay zekâ asistanınızdan yönetirsiniz.',
      'İlk üyelerimize Hekimhane-Pro\'yu ücretsiz açıyoruz ve {pro_kalan} yer kaldı. Bu e-postayı yanıtlamanız yeterli; kart ya da ödeme bilgisi istemiyoruz.',
      'Hekimhane-Pro\'nun normal aylık ücreti {pro_fiyat}.',
      IMZA,
    ].join('\n\n'),
    butonlar: [{ etiket: 'Hekimhane-Pro\'yu inceleyin', href: '/pro' }],
  },
  {
    kod: 'makale', tur: 'tanitim',
    ad: 'Makale yayınlama',
    aciklama: 'Hekimhane blogunda ücretli makale paketini anlatır.',
    konu: 'Uzmanlık alanınızla ilgili makalenizi Hekimhane\'de yayınlayın',
    metin: [
      'Merhaba {ad},',
      'Uzmanlık alanınızla ilgili bir makaleyi Hekimhane blogunda kalıcı olarak yayınlayabilirsiniz. Pakete dahil olanlar:\n• Blogda süresiz yayın\n• Metin içinde web sitenize en fazla 3 bağlantı\n• Editör düzenlemesi, görsel ve SEO düzenlemesi\n• Yayından sonra düzeltme ve güncelleme hakkı',
      `Tek paket, tek fiyat: ${tl(MAKALE_FIYAT)} TL + KDV. Ödeme tek seferliktir, aylık ücret yoktur.`,
      IMZA,
    ].join('\n\n'),
    butonlar: [{ etiket: 'Ayrıntıları inceleyin', href: '/makale-yayinla' }],
  },
  {
    kod: 'serbest', tur: 'tanitim',
    ad: 'Serbest metin',
    aciklama: 'Kendi metniniz. Güvenli tarafta kalmak için tanıtım sayılır.',
    konu: 'Hekimhane\'den bir not',
    metin: ['Merhaba {ad},', 'Mesajınızı buraya yazın.', IMZA].join('\n\n'),
    butonlar: [],
  },
];

export function sablonBul(kod: string): PazarlamaSablonu | null {
  return PAZARLAMA_SABLONLARI.find(s => s.kod === kod) || null;
}

function deger(ad: YerTutucu, d: AliciDegerleri): string {
  switch (ad) {
    case 'ad': return (d.ad || '').trim();
    case 'profil': return (d.profil || '').trim();
    case 'puan': return d.puan == null ? '' : String(Math.round(d.puan));
    case 'eksikler': return (d.eksikler || []).map(e => String(e || '').trim()).filter(Boolean).slice(0, EKSIK_EN_COK).join(', ');
    case 'yanitsiz_yorum': return d.yanitsizYorum > 0 ? String(d.yanitsizYorum) : '';
    case 'pro_kalan': return d.proKalan != null && d.proKalan > 0 ? String(d.proKalan) : '';
    case 'pro_fiyat': return PRO_FIYAT_ETIKET;
  }
}

const BILINEN = new Set<string>(YER_TUTUCULAR);
const YT_RE = /\{([a-z_]+)\}/g;
/** Doğrulama: süslü parantez içinde boşluksuz her şey bir alan adı sayılır ({İsim} de yakalanır). */
const ALAN_RE = /\{([^{}\s]{1,40})\}/g;

/**
 * Yer tutucuları doldurur. Metin boş satırlarla paragraflara bölünür; `{ad}` dışında değeri boş bir
 * yer tutucu içeren paragraf tamamen atılır. `{ad}` boşsa önündeki boşlukla birlikte silinir
 * ("Merhaba {ad}," → "Merhaba,").
 */
export function doldur(metin: string, d: AliciDegerleri): string {
  const adVar = deger('ad', d) !== '';
  const cikti: string[] = [];
  for (const ham of String(metin || '').replace(/\r\n?/g, '\n').split(/\n[ \t]*\n+/)) {
    let p = adVar ? ham : ham.replace(/[ \t]*\{ad\}/g, '');
    let dus = false;
    p = p.replace(YT_RE, (tum, ad: string) => {
      if (!BILINEN.has(ad)) return tum;
      const v = deger(ad as YerTutucu, d);
      if (!v) dus = true;
      return v;
    });
    p = p.trim();
    if (!dus && p) cikti.push(p);
  }
  return cikti.join('\n\n');
}

/** Konu/metin kontrolü — hata metni ya da null. */
export function metniDogrula(konu: string, metin: string): string | null {
  const k = String(konu || '').replace(/\s+/g, ' ').trim();
  const m = String(metin || '').trim();
  const S = PAZARLAMA_SINIR;
  if (k.length < S.konuMin || k.length > S.konuMax) return `Konu ${S.konuMin}–${S.konuMax} karakter olmalı.`;
  if (m.length < S.metinMin || m.length > S.metinMax) return `Metin ${S.metinMin}–${S.metinMax} karakter olmalı.`;
  for (const x of Array.from(`${k}\n${m}`.matchAll(ALAN_RE))) {
    if (!BILINEN.has(x[1])) return `Bilinmeyen alan: {${x[1]}}`;
  }
  return null;
}

const P_STIL = 'margin:0 0 12px;font-size:14px;line-height:1.65;color:#1c1c1e;';
const MADDE = /^\s*[•\-–]\s+/;

function paragrafHtml(p: string): string {
  const parca: string[] = [];
  let metin: string[] = [], liste: string[] = [];
  const bosalt = () => {
    if (metin.length) { parca.push(`<p style="${P_STIL}">${metin.map(esc).join('<br>')}</p>`); metin = []; }
    if (liste.length) { parca.push(`<ul style="margin:0 0 12px;padding-left:20px;font-size:14px;line-height:1.65;color:#1c1c1e;">${liste.map(l => `<li style="margin:0 0 4px;">${esc(l)}</li>`).join('')}</ul>`); liste = []; }
  };
  for (const satir of p.split('\n')) {
    if (MADDE.test(satir)) { if (metin.length) bosalt(); liste.push(satir.replace(MADDE, '').trim()); }
    else { if (liste.length) bosalt(); metin.push(satir.trim()); }
  }
  bosalt();
  return parca.join('');
}

function butonHtml(b: Buton[]): string {
  if (!b.length) return '';
  const a = b.map((x, i) => {
    const href = /^https?:\/\//.test(x.href) ? x.href : SITE + (x.href.startsWith('/') ? x.href : '/' + x.href);
    const stil = i === 0
      ? 'background:#1A335E;color:#ffffff;border:1px solid #1A335E;'
      : 'background:#ffffff;color:#1A335E;border:1px solid #C9D2E3;';
    return `<a href="${esc(href)}" style="display:inline-block;${stil}border-radius:10px;padding:10px 16px;margin:0 8px 8px 0;font-size:14px;font-weight:600;text-decoration:none;">${esc(x.etiket)}</a>`;
  });
  return `<div style="margin:16px 0 4px;">${a.join('')}</div>`;
}

function altNot(tur: PazarlamaTur, profil: string, iptalUrl: string): string {
  const link = (etiket: string) => `<a href="${esc(iptalUrl)}" style="color:#6E6E73;text-decoration:underline;">${etiket}</a>`;
  const ne = profil && profil !== 'profiliniz' ? `${esc(profil)} profiliniz` : 'profiliniz';
  const metin = tur === 'tanitim'
    ? `Bu ticari elektronik ileti, verdiğiniz onaya dayanarak Hekimhane (www.hekimhane.com.tr, info@hekimhane.com.tr) tarafından gönderildi. ${link('Abonelikten çık')}`
    : `Bu e-posta Hekimhane'deki ${ne} nedeniyle gönderildi. ${link('Bu tür e-postaları almak istemiyorum')}`;
  return `<p style="margin:18px 0 0;padding-top:14px;border-top:1px solid #E5E5EA;font-size:12px;line-height:1.6;color:#6E6E73;">${metin}</p>`;
}

/** Giden e-postanın konusu (düz metin) ve tam HTML'i. Önizleme de bunu kullanır. */
export function epostaOlustur(
  o: { sablon: PazarlamaSablonu; konu: string; metin: string; iptalUrl: string },
  d: AliciDegerleri,
): { konu: string; html: string } {
  const tekSatir = (s: string) => s.replace(/\s+/g, ' ').trim();
  const konu = tekSatir(doldur(o.konu, d)) || tekSatir(doldur(o.sablon.konu, d)) || 'Hekimhane';
  const govde = doldur(o.metin, d).split('\n\n').map(paragrafHtml).join('')
    + butonHtml(o.sablon.butonlar)
    + altNot(o.sablon.tur, deger('profil', d), o.iptalUrl);
  return { konu, html: mailShell(esc(konu), govde) };
}

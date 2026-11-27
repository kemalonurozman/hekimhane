// ─────────────────────────────────────────────────────────────────
//  Admin → Pazarlama: alıcı listesi kuralları — SAF (DB yok). Ham veriyi lib/pazarlama-depo.ts okur.
//  Kurallar (docs/superpowers/specs/2026-11-24-pazarlama-epostalari-design.md):
//    · Alıcı = onaylı, yönetici satırı OLMAYAN sahiplenme (lib/sahiplik.ts kuralı). Deneme profili hariç.
//    · Bir adrese bir satır: şablon koşulunu tutan profiller içinden en düşük puanlı (eşitse en yeni).
//    · Ret (pazarlama_ret + kaldirma_eposta_ret) listede HİÇ görünmez.
//    · Tanıtım şablonunda onaysız kişi görünür ama seçilemez. ONAY KURALI aşağıda (onayVar).
//    · Bu şablonu daha önce almış ya da başka bir gönderimde bu şablon için SIRADA bekleyen kişi seçilebilir
//      ama işaretsiz gelir (aynı e-postanın iki kampanyadan iki kez gitmesin diye; motor da ayrıca engeller).
//    · Hal hatır e-postasındaki "eksikler" yalnız ekibin ücretsiz doldurabileceği kalemler (ucretsizDuzeltilebilir).
// ─────────────────────────────────────────────────────────────────
import type { AliciDegerleri, SablonKod } from './pazarlama-sablonlari';
import { sablonBul } from './pazarlama-sablonlari';
import { DEMO_KLINIK_ID } from './demo';
import { yoneticiMi } from './yonetici';

/**
 * Bu andan önce yazılmış `isletme` abone satırları onay SAYILMAZ: /giris 2026-10-10'a kadar her işletme
 * girişini, sahiplenme formu 2026-10-26'ya kadar (d990671) her başvuranı kutusuz ekliyordu.
 * Booking bekleme listesi bülten kutusunu baştan beri istiyor (2026-10-24) → kaynak 'booking' her zaman sayılır.
 */
export const ONAY_BASLANGIC = '2026-10-27T00:00:00+03:00';
const ONAY_MS = Date.parse(ONAY_BASLANGIC);

export interface HamClaim {
  id: string; email: string; claimant_name: string | null; role: string | null;
  entity_type: string; entity_id: string; entity_name: string | null; created_at: string;
}
export interface HamAbone { email: string; tip: string; kaynak: string | null; aktif: boolean | null; created_at: string }
/** Profil puanının eksik kalemi: anahtar lib/profil-puani.ts'teki, kayip = max - puan */
export interface EksikKalem { anahtar: string; baslik: string; kayip: number }
export interface HamProfil { puan: number | null; eksikKalemler: EksikKalem[]; yanitsizYorum: number; hekimKart: boolean; premium: boolean }
/** pazarlama_epostalari satırı + kampanyasının açılış zamanı */
export interface HamGonderim {
  alici: string; sablon: string; kampanya_id: string;
  durum: 'bekliyor' | 'gonderiliyor' | 'gonderildi' | 'hata' | 'atlandi';
  updated_at: string; kampanya_tarihi: string;
}

export interface HamVeri {
  /** Yalnız status='approved' satırlar */
  claimler: HamClaim[];
  /** Yalnız tip='isletme' satırlar yeterli */
  aboneler: HamAbone[];
  retler: string[];
  /** Anahtar `${entity_type}:${entity_id}` */
  profiller: Record<string, HamProfil>;
  /** Ozvelo'ya bağlı profiller, `${entity_type}:${entity_id}` */
  ozveloBagli: string[];
  /** Booking başvurusu yapmış adresler */
  bookingAdresleri: string[];
  /** Tüm pazarlama gönderim satırları (her durum) */
  gonderimler: HamGonderim[];
  /** Ücretsiz Pro kontenjanında kalan; okunamazsa null */
  proKalan: number | null;
}

export interface Alici {
  claimId: string;
  email: string;
  ad: string | null;
  profil: string;
  entityType: string;
  entityId: string;
  degerler: AliciDegerleri;
  onay: boolean;
  secilebilir: boolean;
  varsayilanSecili: boolean;
  neden: string | null;
  oncekiTarih: string | null;
  /** Bu şablon için başka bir gönderimde sırada (bekliyor / gonderiliyor / hata) */
  bekleyenGonderim: boolean;
}

export const epostaNormal = (e: unknown): string => String(e ?? '').trim().toLowerCase();

const gecerliAdres = (e: string) => /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(e);

/** Ticari e-posta onayı var mı (kişiye bağlı; adresin kurala uyan herhangi bir satırı yeter). */
export function onayVar(aboneler: HamAbone[], email: string): boolean {
  const e = epostaNormal(email);
  return aboneler.some(a =>
    epostaNormal(a.email) === e && a.tip === 'isletme' && a.aktif === true &&
    (a.kaynak === 'booking' || Date.parse(a.created_at) >= ONAY_MS));
}

const BOS_PROFIL: HamProfil = { puan: null, eksikKalemler: [], yanitsizYorum: 0, hekimKart: false, premium: false };

/**
 * "Profilinizi sizin yerinize ücretsiz düzenleriz" cümlesinin kapsadığı kalemler. Online randevu takvimi
 * Pro'ya bağlı (PRO_FIELDS → randevu_aktif): yalnız Pro profilde sayılır. Yorum yanıtı hekimin kendi işi
 * (ayrı şablonu var); HekimKart/video/360° tur ayrı şablon ya da hazır olmayan hizmet → hiç sayılmaz.
 */
const UCRETSIZ_KALEMLER = new Set(['ana-gorsel', 'galeri', 'tanitim', 'egitim', 'deneyim', 'uzmanlik', 'ulasim']);
export function ucretsizDuzeltilebilir(anahtar: string, premium: boolean): boolean {
  return UCRETSIZ_KALEMLER.has(anahtar) || (anahtar === 'randevu' && premium);
}

const ACIK_DURUMLAR = new Set(['bekliyor', 'gonderiliyor', 'hata']);

function kosulTutar(kod: SablonKod, p: HamProfil, anahtar: string, email: string, ozvelo: Set<string>, booking: Set<string>): boolean {
  switch (kod) {
    case 'yorumlar': return p.yanitsizYorum > 0;
    case 'ucretsiz': return !p.hekimKart;
    case 'pro': return !p.premium;
    case 'asistan': return !ozvelo.has(anahtar) && !booking.has(email);
    default: return true;
  }
}

export function aliciListesi(h: HamVeri, kod: SablonKod): Alici[] {
  const sablon = sablonBul(kod);
  if (!sablon) return [];
  const ret = new Set(h.retler.map(epostaNormal));
  const ozvelo = new Set(h.ozveloBagli);
  const booking = new Set(h.bookingAdresleri.map(epostaNormal));

  // Adrese göre grupla — yalnız şablon koşulunu tutan profiller
  const gruplar = new Map<string, { c: HamClaim; p: HamProfil }[]>();
  for (const c of h.claimler) {
    const email = epostaNormal(c.email);
    if (!gecerliAdres(email) || yoneticiMi(c.role) || String(c.entity_id) === DEMO_KLINIK_ID || ret.has(email)) continue;
    const anahtar = `${c.entity_type}:${c.entity_id}`;
    const p = h.profiller[anahtar] || BOS_PROFIL;
    if (!kosulTutar(kod, p, anahtar, email, ozvelo, booking)) continue;
    const g = gruplar.get(email) || [];
    g.push({ c, p });
    gruplar.set(email, g);
  }

  const liste: Alici[] = [];
  for (const [email, g] of Array.from(gruplar)) {
    // En eksik profil: puanı olmayan (hastane/eczane) en sona; eşitse en yeni sahiplenme
    g.sort((x, y) => (x.p.puan ?? 101) - (y.p.puan ?? 101) || y.c.created_at.localeCompare(x.c.created_at));
    const { c, p } = g[0];
    const onay = onayVar(h.aboneler, email);
    const secilebilir = sablon.tur === 'hizmet' || onay;
    const bunlar = h.gonderimler.filter(o => o.sablon === kod && epostaNormal(o.alici) === email);
    const onceki = bunlar.filter(o => o.durum === 'gonderildi').map(o => o.updated_at).sort().pop() || null;
    const bekleyenGonderim = bunlar.some(o => ACIK_DURUMLAR.has(o.durum));
    const eksikler = p.eksikKalemler
      .filter(k => ucretsizDuzeltilebilir(k.anahtar, p.premium))
      .sort((x, y) => y.kayip - x.kayip)
      .map(k => k.baslik);
    const ad = (c.claimant_name || '').trim() || null;
    const profil = (c.entity_name || '').trim() || 'profiliniz';
    liste.push({
      claimId: c.id, email, ad, profil, entityType: c.entity_type, entityId: String(c.entity_id),
      degerler: { ad, profil, puan: p.puan, eksikler, yanitsizYorum: p.yanitsizYorum, proKalan: h.proKalan },
      onay, secilebilir, varsayilanSecili: secilebilir && !onceki && !bekleyenGonderim,
      neden: secilebilir ? null : 'E-posta onayı yok',
      oncekiTarih: onceki, bekleyenGonderim,
    });
  }
  return liste.sort((a, b) =>
    Number(b.secilebilir) - Number(a.secilebilir) || (a.ad || a.profil).localeCompare(b.ad || b.profil, 'tr'));
}

/**
 * İçerik araması — saf eşleştirme (istemci + sunucu + test ortak; sunucu importu KOYMA).
 *
 * "implant bartın" → Bartın'daki kayıtlardan adında, hizmet/uzmanlık etiketlerinde ya da
 * tanıtım yazısında "implant" ile başlayan bir kelime geçenler. Kurallar:
 *   - Her aranan kelime (VE) kaydın bir alanında KELİME BAŞINDAN geçmeli ("tepe" → Sancaktepe değil).
 *   - İl/ilçe adı olan kelime konum sayılır: kaydın ili/ilçesi o olmalı ya da adında geçmeli
 *     ("mehmet aydın" → Aydın'daki Mehmet'ler + adı Mehmet Aydın olan hekim).
 *   - Hizmet, tanıtım ve adres yalnız 3+ harfli kelimelerde aranır (tek harf her şeyi tutmasın);
 *     ad her uzunlukta ("mehmet y" yazdıkça daralır).
 *   - Katman = kelimelerin en derinde bulunduğu alan: 0 ad · 1 hizmet · 2 tanıtım · 3 adres.
 *     Liste önce katmana göre sıralanır; kartta neden listelendiği yazılır (`neden`).
 *
 * Kullananlar: lib/icerik-arama-sunucu.ts (/klinikler, /api/search).
 */
import { IL_LISTE, IL_ILCE } from './tr-il-ilce';

/** Türkçe + aksan duyarsız küçük harf ("İ" → i, "ş" → s …). */
export const norm = (s: string) => (s || '').replace(/İ/g, 'i').replace(/I/g, 'i').toLowerCase()
  .replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
  .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[âàá]/g, 'a').replace(/[îí]/g, 'i')
  .replace(/[ûú]/g, 'u').trim();

/** Metni karşılaştırma kelimelerine böler ("Dt.Ahmet (Keçiören)" → dt, ahmet, kecioren). */
export const parcala = (s: string) => norm(s).split(/[^a-z0-9]+/).filter(Boolean);

const IL_SET = new Set(IL_LISTE.map(norm));
const ILCE_SET = new Set<string>();
for (const arr of Object.values(IL_ILCE)) for (const x of arr) ILCE_SET.add(norm(x));

/** Kelime il ya da ilçe adı mı? */
export const konumKelimesiMi = (w: string) => IL_SET.has(norm(w)) || ILCE_SET.has(norm(w));

/** Tek başına anlam taşımayan kelimeler: başka kelime varsa eşleşmesi aranmaz ("dr mehmet", "implant kliniği"). */
const DOLGU = new Set(['dr', 'dt', 'uzm', 'prof', 'doc', 'op', 've', 'ile', 'icin',
  'klinik', 'klinigi', 'klinikleri', 'hekim', 'hekimi', 'hekimleri', 'doktor', 'doktoru', 'doktorlari']);

export interface AramaSorgusu {
  /** Eşleşmesi gereken kelimeler (normalleştirilmiş). */
  kelimeler: string[];
  /** İl/ilçe kelimeleri (normalleştirilmiş). */
  konum: string[];
  /** Ad başı karşılaştırması için tüm metin (normalleştirilmiş, tek boşluk). */
  tumu: string;
}

export function aramaSorgusu(metin?: string | null): AramaSorgusu {
  const ham = parcala(String(metin || '').slice(0, 120)).slice(0, 8);
  const konum = ham.filter(konumKelimesiMi);
  const kalan = ham.filter(w => !konumKelimesiMi(w));
  const anlamli = kalan.filter(w => !DOLGU.has(w));
  return { kelimeler: anlamli.length ? anlamli : kalan, konum, tumu: kalan.join(' ') };
}

export const sorguBos = (s: AramaSorgusu) => !s.kelimeler.length && !s.konum.length;

/** Hizmet etiketi grubu — kartta "Hizmetler: …" / "Uzmanlık: …" / "Baktığı hastalıklar: …" diye yazılır. */
export interface HizmetGrubu { etiket: string; degerler: string[] }

export interface AramaKaydi {
  ad: string;
  hizmetler: HizmetGrubu[];
  tanitim?: string | null;
  adres?: string | null;
  il?: string | null;
  ilce?: string | null;
}

export type Katman = 0 | 1 | 2 | 3;
export interface Eslesme {
  katman: Katman;
  /** Adı aranan metinle başlıyor mu (en iyi eşleşme üstte). */
  adBaslar: boolean;
  /** Kartta gösterilecek kısa açıklama; adında geçiyorsa null. */
  neden: string | null;
}

const UNVAN_ON = /^(uzm|dr|dt|prof|doc|op)\s+/;
const bas = (tokenlar: string[], w: string) => tokenlar.some(t => t.startsWith(w));

/** Metindeki ilk eşleşen kelimenin çevresi: "…kliniğimizde implant ve zirkonyum…". */
export function alintiYap(metin: string, w: string, once = 4, sonra = 6): string {
  const kelimeler = metin.replace(/\s+/g, ' ').trim().split(' ');
  const i = kelimeler.findIndex(k => bas(parcala(k), w));
  if (i < 0) return '';
  const a = Math.max(0, i - once), b = Math.min(kelimeler.length, i + sonra + 1);
  let parca = kelimeler.slice(a, b).join(' ');
  if (parca.length > 90) parca = parca.slice(0, 88).replace(/\s+\S*$/, '');
  return `${a > 0 ? '…' : ''}${parca}${b < kelimeler.length ? '…' : ''}`;
}

/**
 * Kayıt sorguyla eşleşiyor mu? Eşleşmiyorsa null. Kayıt başına normalleştirme
 * `onbellek` ile bir kez yapılır (aynı indeks nesneleri 60 sn tekrar kullanılır).
 */
export function eslestir(k: AramaKaydi, s: AramaSorgusu): Eslesme | null {
  const n = normKayit(k);
  // Konum: kaydın ili/ilçesi ya da adında geçen kelime
  for (const w of s.konum) {
    if (n.il !== w && n.ilce !== w && !bas(n.ad, w)) return null;
  }
  let katman: Katman = 0;
  const hizmetBulunan: { etiket: string; deger: string }[] = [];
  let tanitimKelime = '', adresKelime = '';
  for (const w of s.kelimeler) {
    if (bas(n.ad, w)) continue;
    if (w.length < 3) return null;
    const h = n.hizmetler.find(x => bas(x.t, w));
    if (h) {
      if (katman < 1) katman = 1;
      if (!hizmetBulunan.some(x => x.deger === h.deger)) hizmetBulunan.push({ etiket: h.etiket, deger: h.deger });
      continue;
    }
    if (bas(n.tanitim, w)) { if (katman < 2) katman = 2; if (!tanitimKelime) tanitimKelime = w; continue; }
    if (bas(n.adres, w)) { katman = 3; if (!adresKelime) adresKelime = w; continue; }
    return null;
  }
  const adMetni = n.adDuz.replace(UNVAN_ON, '');
  const adBaslar = !!s.tumu && (adMetni.startsWith(s.tumu) || n.adDuz.startsWith(s.tumu));

  const parcalar: string[] = [];
  if (hizmetBulunan.length) {
    const etiket = hizmetBulunan[0].etiket;
    const ayni = hizmetBulunan.filter(x => x.etiket === etiket).slice(0, 2).map(x => x.deger);
    parcalar.push(`${etiket}: ${ayni.join(', ')}`);
  }
  if (tanitimKelime && k.tanitim) {
    const al = alintiYap(k.tanitim, tanitimKelime);
    if (al) parcalar.push(`Tanıtımında geçiyor: ${al}`);
  }
  if (adresKelime && k.adres) parcalar.push(`Adresinde geçiyor: ${alintiYap(k.adres, adresKelime, 3, 4)}`);
  return { katman, adBaslar, neden: parcalar.length ? parcalar.join(' · ') : null };
}

interface NormKayit {
  ad: string[]; adDuz: string; il: string; ilce: string;
  hizmetler: { etiket: string; deger: string; t: string[] }[];
  tanitim: string[]; adres: string[];
}
const ONBELLEK = new WeakMap<AramaKaydi, NormKayit>();
function normKayit(k: AramaKaydi): NormKayit {
  const var_ = ONBELLEK.get(k);
  if (var_) return var_;
  const n: NormKayit = {
    ad: parcala(k.ad), adDuz: parcala(k.ad).join(' '),
    il: norm(k.il || ''), ilce: norm(k.ilce || ''),
    hizmetler: k.hizmetler.flatMap(g => g.degerler.map(d => ({ etiket: g.etiket, deger: d, t: parcala(d) }))),
    tanitim: k.tanitim ? parcala(k.tanitim) : [],
    adres: k.adres ? parcala(k.adres) : [],
  };
  ONBELLEK.set(k, n);
  return n;
}

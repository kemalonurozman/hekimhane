/**
 * Hekim ↔ kurum (hastane / klinik) bağı — saf yardımcılar.
 *
 * Hekimin çalıştığı yer `doktorlar.kurum_tipi` + `doktorlar.kurum_id` ile kayıtlı
 * bir hastaneye ya da kliniğe bağlanır. `clinic_name` yalnız görünen ad (önbellek):
 * bağlı hekimde kurumun resmî adıdır, bağsız hekimde talep ettiği ad (düz metin,
 * hiçbir kadroya girmez, bağlantı vermez). Hastane/klinik kadrosu kimliğe bakar.
 *
 * Hekim kurumu panelde LİSTEDEN seçer; listede yoksa "kurum talebi" açar,
 * yönetici eşleştirir / yeni kurum oluşturur / reddeder (app/admin/KurumTalepleriTab).
 *
 * İstemci + sunucu + test ortak: `@/` importu, sunucu importu, enum KOYMA.
 */

export type KurumTipi = 'hastane' | 'klinik';
export const KURUM_TABLO: Record<KurumTipi, string> = { hastane: 'hastaneler', klinik: 'klinikler' };
export const KURUM_YOL: Record<KurumTipi, string> = { hastane: '/hastaneler', klinik: '/klinikler' };

export function kurumTipiMi(x: unknown): x is KurumTipi {
  return x === 'hastane' || x === 'klinik';
}

/** Küçük harf + Türkçe harfleri ASCII'ye katlar ("Özel KORU İŞ" → "ozel koru is"). */
export function katla(s: string): string {
  return String(s || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/̇/g, '')
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
    .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/[âà]/g, 'a').replace(/[îì]/g, 'i').replace(/[ûù]/g, 'u');
}

const kelimeler = (s: string) => katla(s).split(/[^a-z0-9]+/).filter(Boolean);

/** Arama metnini kelimelere böler (PostgREST'i bozan , ( ) % * " karakterleri düşer), en çok 5. */
export function aramaKelimeleri(q: string): string[] {
  return kelimeler(q).slice(0, 5);
}

/**
 * Ad, aranan kelimelerin HER BİRİNİ bir kelimenin başında içermiyorsa -1.
 * Aksi hâlde büyük sayı daha iyi: tam ad > az fazladan kelime > çok fazladan kelime.
 */
export function aramaSkoru(sorgu: string[], ad: string): number {
  if (!sorgu.length) return 0;
  const adK = kelimeler(ad);
  let tamKelime = 0;
  for (const w of sorgu) {
    const k = adK.find(x => x.startsWith(w));
    if (!k) return -1;
    if (k === w) tamKelime++;
  }
  const tamAd = adK.join(' ') === sorgu.join(' ') ? 50 : 0;
  return 100 + tamAd + tamKelime - Math.max(0, adK.length - sorgu.length) * 2;
}

// Kurum adlarında ayırt edici olmayan kelimeler (katlanmış)
const DOLGU = new Set([
  'ozel', 'hastanesi', 'hastane', 'hastaneleri', 'hospital', 'tip', 'merkezi', 'merkez', 'klinik', 'klinigi',
  'poliklinik', 'poliklinigi', 'saglik', 've', 'as', 'a', 's', 'ltd', 'sti', 'grubu', 'dis', 'agiz',
]);
/** Adın ayırt edici kelimeleri (katlanmış; "Özel", "Hastanesi" gibi dolgu kelimeleri hariç). */
export function kurumAnahtarKelimeleri(ad: string): string[] {
  return Array.from(new Set(kelimeler(ad).filter(k => !DOLGU.has(k))));
}
const anahtar = (ad: string) => new Set(kurumAnahtarKelimeleri(ad));

/** İki kurum adının benzerliği (0–1, Jaccard; "Özel", "Hastanesi" gibi dolgu kelimeleri sayılmaz). */
export function kurumBenzerligi(a: string, b: string): number {
  const A = anahtar(a), B = anahtar(b);
  if (!A.size || !B.size) return 0;
  let ortak = 0;
  A.forEach(k => { if (B.has(k)) ortak++; });
  return ortak / (A.size + B.size - ortak);
}

/**
 * Veritabanı ön süzgeci için ilike deseni. Katlanmış kelimede Türkçe karşılığı olabilen
 * harfler tek karakter jokeri olur ("kavaklidere" → "%kavakl_dere%") — böylece ASCII
 * yazım "Kavaklıdere"yi, "koru" "KORU"yu bulur. Kesin eşleşme JS'te `aramaSkoru` ile.
 */
export function ilikeDeseni(kelime: string): string {
  const temiz = String(kelime || '').replace(/[%_\\,()*"']/g, '');
  return `%${temiz.replace(/[icsgouıçşğöü]/g, '_')}%`;
}

export type KurumKarari =
  | { tur: 'dokunma' }                                  // kurum alanlarına yazma
  | { tur: 'eski'; clinic_name: string | null }          // migration öncesi: serbest metin (eski davranış)
  | { tur: 'bagla'; tip: KurumTipi; id: string }         // listeden seçildi → sunucu kurumu doğrular, adı kurumdan yazar
  | { tur: 'temizle' };                                  // kurum kaldırıldı

/**
 * Panel profil kaydında (update-entity) hekimin kurum alanları ne olacak?
 * Serbest metin bu yoldan DEĞİŞMEZ — listede olmayan kurum `kurum-talebi` rotasından gelir.
 * `kolonVar`: doktorlar.kurum_id kolonu var mı (migration çalıştı mı).
 */
export function kurumAlaniKarari(gelen: Record<string, unknown>, kolonVar: boolean): KurumKarari {
  const adGeldi = 'clinic_name' in gelen;
  if (!adGeldi && !('kurum_id' in gelen) && !('kurum_tipi' in gelen)) return { tur: 'dokunma' };
  const ad = String(gelen.clinic_name ?? '').replace(/\s+/g, ' ').trim();
  if (!kolonVar) return adGeldi ? { tur: 'eski', clinic_name: ad || null } : { tur: 'dokunma' };

  const id = typeof gelen.kurum_id === 'string' ? gelen.kurum_id.trim() : '';
  if (kurumTipiMi(gelen.kurum_tipi) && /^[a-z0-9_-]{1,40}$/i.test(id)) return { tur: 'bagla', tip: gelen.kurum_tipi, id };
  if (!adGeldi) return { tur: 'dokunma' };
  return ad ? { tur: 'dokunma' } : { tur: 'temizle' };
}

/** Kurum talebi durumları (kurum_talepleri.durum) */
export const KURUM_TALEP_DURUM = {
  bekliyor: 'İnceleniyor',
  eslesti: 'Kayıtlı kurumla eşleştirildi',
  olusturuldu: 'Kurum kaydı oluşturuldu',
  reddedildi: 'Kabul edilmedi',
} as const;
export type KurumTalepDurum = keyof typeof KURUM_TALEP_DURUM;

/** Arama sonucu / seçili kurum (istemciye giden, yalnız herkese açık alanlar) */
export interface KurumOzet {
  tip: KurumTipi;
  id: string;
  ad: string;
  tur: string | null;      // hastane: Özel/Devlet/Üniversite · klinik: Diş Kliniği, Poliklinik…
  il: string | null;
  ilce: string | null;
  href: string | null;     // profil sayfası
}

const yolParca = (s: string | null | undefined, yedek: string) =>
  (s || yedek).toLowerCase().replace(/̇/g, '')
    .replace(/[şŞ]/g, 's').replace(/[ıİ]/g, 'i').replace(/[ğĞ]/g, 'g')
    .replace(/[üÜ]/g, 'u').replace(/[öÖ]/g, 'o').replace(/[çÇ]/g, 'c').replace(/\s+/g, '-');

/** Kurumun profil adresi (/hastaneler|klinikler/<il>/<ilce>/<slug>) — slug yoksa null. */
export function kurumHref(tip: KurumTipi, r: { il?: string | null; ilce?: string | null; slug?: string | null }): string | null {
  if (!r.slug) return null;
  return `${KURUM_YOL[tip]}/${yolParca(r.il, 'turkiye')}/${yolParca(r.ilce, 'merkez')}/${r.slug}`;
}

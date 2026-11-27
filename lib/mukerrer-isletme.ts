/**
 * Mükerrer işletme kaydı tespiti — saf kurallar (istemci + sunucu + test ortak).
 *
 * Neden var (Kas 2026, Niğde "Dişhekimi Çetin Bender" vakası): listede olmayan işletme
 * için yapılan başvurular (`claim_requests.entity_id = 'new'`) hiçbir kontrol olmadan
 * kaydediliyor, admin onayı da her seferinde YENİ bir işletme satırı açıyordu. Aynı kişi
 * bir gün arayla iki kez başvurunca sitede iki aynı profil (…-bender ve …-bender-2) çıktı,
 * ikisine de ilk kullanıcı Pro'su verildi.
 *
 * Kural: iki ad, unvan ve dolgu kelimeleri ("Dişhekimi", "Dt.", "Polikliniği",
 * "Eczanesi"…) atıldıktan sonra ayırt edici kelimeleri büyük ölçüde örtüşüyorsa mükerrer
 * ADAYIDIR. Karar her zaman yöneticinindir (aynı adlı iki ayrı eczane olabilir); yalnız
 * aynı e-postanın tekrar başvurusu sunucuda kendiliğinden birleştirilir.
 *
 * Sunucu tarafı (veritabanı araması): lib/mukerrer-isletme-sunucu.ts
 * `@/` importu dışında sunucu importu, enum KOYMA (testler Node ile doğrudan çalıştırır).
 */
import { katla } from '@/lib/kurum';

/** Bu eşik ve üstü → yöneticiye "olası mükerrer" diye gösterilir. */
export const MUKERRER_ESIK = 0.6;

// Ayırt edici olmayan kelimeler (katlanmış). Kişi/işletme adını değil türünü söyler.
const DOLGU = new Set([
  // unvanlar
  'dr', 'dt', 'uzm', 'prof', 'doc', 'op', 'yrd', 'ecz', 'fzt', 'psk', 'dyt', 'uzman', 'doktor', 'doktoru',
  'dishekimi', 'hekimi', 'hekim', 'hekimligi', 'ortodontist', 'eczaci', 'fizyoterapist',
  // tür / dolgu
  'dis', 'agiz', 've', 'saglik', 'sagligi', 'klinik', 'klinigi', 'klinikleri', 'poliklinik', 'poliklinigi',
  'muayenehane', 'muayenehanesi', 'merkez', 'merkezi', 'tip', 'hastane', 'hastanesi', 'hospital',
  'ozel', 'eczane', 'eczanesi', 'ltd', 'sti', 'as', 'a', 's', 'grubu', 'sube', 'subesi',
]);

const kelimeler = (s: string) => katla(s).split(/[^a-z0-9]+/).filter(Boolean);

/** Adın ayırt edici kelimeleri (katlanmış, tekil, sırası korunur). */
export function isletmeAnahtarlari(ad: string | null | undefined): string[] {
  return Array.from(new Set(kelimeler(String(ad || '')).filter(k => !DOLGU.has(k))));
}

/**
 * İki adın benzerliği (0–1). Jaccard; ayrıca kısa adın (en az 2 kelime) TÜM kelimeleri
 * uzun adda geçiyorsa en az 0,8 ("Makro Dent" ↔ "Makro Dent … Çankaya Şubesi").
 * Ayırt edici kelimesi olmayan ad ("Diş Hekimi") hiçbir şeye benzemez → 0.
 */
export function isletmeBenzerligi(a: string | null | undefined, b: string | null | undefined): number {
  const A = isletmeAnahtarlari(a), B = isletmeAnahtarlari(b);
  if (!A.length || !B.length) return 0;
  const bS = new Set(B);
  const ortak = A.filter(k => bS.has(k)).length;
  const jaccard = ortak / (A.length + B.length - ortak);
  const kisa = Math.min(A.length, B.length);
  const kapsar = kisa >= 2 && ortak === kisa;
  return Math.round(Math.max(jaccard, kapsar ? 0.8 : 0) * 100) / 100;
}

export function mukerrerMi(a: string | null | undefined, b: string | null | undefined): boolean {
  return isletmeBenzerligi(a, b) >= MUKERRER_ESIK;
}

/** Aynı il mi? Biri bilinmiyorsa engel sayılmaz (true). Türkçe harf duyarsız. */
export function ayniIlMi(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = katla(String(a || '')).trim(), y = katla(String(b || '')).trim();
  return !x || !y || x === y;
}

/**
 * Olası mükerrer.
 *  - kendi:   başvuranın (aynı e-posta) zaten onaylı erişimi olan, adı benzeyen işletme
 *  - kayit:   listede kayıtlı, adı benzeyen işletme (aynı il)
 *  - basvuru: henüz kaydı açılmamış başka bir "yeni işletme" başvurusu (aynı il)
 */
export type MukerrerKaynak = 'kendi' | 'kayit' | 'basvuru';

export interface MukerrerAday {
  kaynak: MukerrerKaynak;
  benzerlik: number;
  id: string;                 // kayit/kendi: işletme kimliği · basvuru: claim_requests.id
  tur?: string;               // klinik | hastane | doktor | eczane
  ad?: string;
  il?: string | null;
  ilce?: string | null;
  href?: string | null;       // profil sayfası (varsa)
  sahipli?: boolean;          // kayıtta sahip var mı
  email?: string | null;      // basvuru: başvuranın e-postası (yalnız admin görür)
  durum?: string | null;      // basvuru: pending | dispute | approved
  tarih?: string | null;      // basvuru: created_at
}

const SIRA: Record<MukerrerKaynak, number> = { kendi: 0, kayit: 1, basvuru: 2 };

/** Kaynak önceliği + benzerliğe göre sıralar, aynı (kaynak, id) tekrarını atar. */
export function adaylariSirala<T extends Pick<MukerrerAday, 'kaynak' | 'benzerlik' | 'id'>>(liste: T[]): T[] {
  const goruldu = new Set<string>();
  return liste
    .filter(x => { const k = `${x.kaynak}:${x.id}`; if (goruldu.has(k)) return false; goruldu.add(k); return true; })
    .sort((a, b) => SIRA[a.kaynak] - SIRA[b.kaynak] || b.benzerlik - a.benzerlik);
}

/** Yöneticinin onaydaki kararı (claim-action → mukerrerKarar). */
export type MukerrerKarar =
  | { tur: 'yeni' }                                   // yine de yeni kayıt oluştur
  | { tur: 'bagla'; id: string; entityType: string }; // başvuruyu mevcut kayda bağla

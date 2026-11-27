// İl/ilçe adreslerindeki eski bozuk biçimleri onarır (middleware + sayfalar ortak;
// sunucu importu KOYMA — edge'de de çalışır).
//
// Neden: eski toSlug() görünmez birleşik noktayı (U+0307) ve â/î/û harflerini
// tireye çeviriyordu. Veride "PENDİK".toLowerCase() kalıntısı "Pendi̇K" gibi
// yazımlar olduğu için /klinikler/istanbul/pendi-k ile /pendik iki ayrı sayfa
// olarak dizine girdi. Bu modül eski bozuk slug'ı doğrusuna eşler.

import { IL_ILCE } from './tr-il-ilce';
import { toSlug } from './helpers';

const ESKI_TR: Record<string, string> = {
  ş: 's', Ş: 's', ı: 'i', İ: 'i', ğ: 'g', Ğ: 'g',
  ü: 'u', Ü: 'u', ö: 'o', Ö: 'o', ç: 'c', Ç: 'c',
};

// Düzeltmeden önceki toSlug — yalnız bozuk biçimleri üretmek için.
function eskiSlug(text: string): string {
  return text.split('').map(c => ESKI_TR[c] || c).join('').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function adlar(): string[] {
  const out: string[] = [];
  for (const [il, ilceler] of Object.entries(IL_ILCE)) out.push(il, ...ilceler);
  return out;
}

let BOZUK: Map<string, string> | null = null;
let ADLAR: Map<string, string> | null = null;

function haritalar() {
  if (BOZUK && ADLAR) return { bozuk: BOZUK, adlar: ADLAR };
  const dogrular = new Set<string>();
  const ad = new Map<string, string>();
  for (const a of adlar()) { const s = toSlug(a); dogrular.add(s); if (!ad.has(s)) ad.set(s, a); }
  const bozuk = new Map<string, string>();
  for (const a of adlar()) {
    const dogru = toSlug(a);
    // "Pendik" → "Pendi̇k" (büyük İ'nin küçültülmüş hâli) ve â/î/û'lu yazım
    for (const v of [a, a.replace(/[iİ]/g, 'i̇')]) {
      const e = eskiSlug(v);
      if (e && e !== dogru && !dogrular.has(e)) bozuk.set(e, dogru);
    }
  }
  BOZUK = bozuk; ADLAR = ad;
  return { bozuk, adlar: ad };
}

/** Eski bozuk il/ilçe slug'ı ise doğrusunu, değilse null döndürür. */
export function onarilmisSlug(seg: string): string | null {
  return haritalar().bozuk.get(seg) ?? null;
}

/**
 * Aynı slug'a düşen veri yazımlarından (ör. "Pendik", "Pendi̇K") görünen adı seçer:
 * resmî liste adı varsa o, yoksa birleşik noktası temizlenmiş ilk yazım.
 */
export function gorunenAd(adaylar: string[]): string {
  const ilk = adaylar[0] || '';
  const resmi = haritalar().adlar.get(toSlug(ilk));
  if (resmi) return resmi;
  return ilk.replace(/̇/g, '');
}

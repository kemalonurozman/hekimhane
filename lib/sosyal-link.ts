// ================================================================
// Sosyal medya bağlantıları — tek kaynak (client + sunucu + test).
//
// İşletmeler alana tam adres yerine "@hesap", "hesap" ya da
// "instagram.com/hesap" yazıyor; bu metin doğrudan href olunca tarayıcı
// onu site içi yol sanıp 404'e götürüyordu. Buradan geçen her değer ya
// doğru tam adrestir ya da null'dır (null → düğme gösterilmez).
// `@/` importu KOYMA (Node testi de okuyor).
// ================================================================

export type SosyalPlatform = 'instagram' | 'facebook' | 'linkedin';

export const SOSYAL_ALANLAR = {
  instagram_url: 'instagram',
  facebook_url: 'facebook',
  linkedin_url: 'linkedin',
} as const satisfies Record<string, SosyalPlatform>;

export const SOSYAL_AD: Record<SosyalPlatform, string> = {
  instagram: 'Instagram', facebook: 'Facebook', linkedin: 'LinkedIn',
};

const ALAN_ADI: Record<SosyalPlatform, RegExp> = {
  instagram: /^(?:[\w-]+\.)*(?:instagram\.com|instagr\.am)$/i,
  facebook: /^(?:[\w-]+\.)*(?:facebook\.com|fb\.com|fb\.me)$/i,
  linkedin: /^(?:[\w-]+\.)*linkedin\.com$/i,
};

const HESAP: Record<SosyalPlatform, RegExp> = {
  instagram: /^[A-Za-z0-9._]{1,30}$/,
  facebook: /^[A-Za-z0-9.-]{2,80}$/,
  linkedin: /^[\p{L}\p{N}_-]{2,100}$/u,
};

/** Yazılan metin → tam adres. Boş ya da bu platforma ait değilse null.
 *  `tur`: LinkedIn'de yalnız ad yazıldıysa hekim → /in/, işletme → /company/. */
export function sosyalLink(platform: SosyalPlatform, deger: unknown, tur?: string | null): string | null {
  const v = typeof deger === 'string' ? deger.trim() : '';
  if (!v || /\s/.test(v)) return null;

  const semasiz = v.replace(/^https?:\/\//i, '');
  const alan = semasiz.split(/[/?#]/)[0];

  if (ALAN_ADI[platform].test(alan)) {
    let u: URL;
    try { u = new URL(`https://${semasiz}`); } catch { return null; }
    const parca = u.pathname.split('/').filter(Boolean);
    if (!parca.length) return null; // yalnız ana sayfa
    if (platform === 'instagram') return `https://www.instagram.com/${parca.join('/').replace(/^@/, '')}/`;
    if (platform === 'linkedin') {
      // /company/x/home, /in/x/details… → profilin kendisi
      const kisa = /^(in|company|school|showcase|pub)$/i.test(parca[0]);
      if (kisa && parca.length < 2) return null;
      return `https://www.linkedin.com/${(kisa && parca[0] !== 'pub' ? parca.slice(0, 2) : parca).join('/')}/`;
    }
    if (/^fb\.me$/i.test(alan)) return `https://fb.me/${parca.join('/')}`;
    const id = u.searchParams.get('id');
    if (parca[0] === 'profile.php') return id && /^\d+$/.test(id) ? `https://www.facebook.com/profile.php?id=${id}` : null;
    return `https://www.facebook.com/${parca.join('/')}`;
  }

  // Tam adres ama başka site, ya da başka bir yol
  if (/^[a-z][a-z0-9+.-]*:/i.test(v) || /^www\./i.test(v)) return null;

  const ad = v.replace(/^[@/]+/, '').replace(/\/+$/, '');
  if (platform === 'linkedin') {
    const m = ad.match(/^(in|company)\/([^/]+)$/i);
    const hesap = m ? m[2] : ad;
    if (!HESAP.linkedin.test(hesap)) return null;
    const bolum = m ? m[1].toLowerCase() : tur === 'doktor' ? 'in' : 'company';
    return `https://www.linkedin.com/${bolum}/${encodeURIComponent(hesap)}/`;
  }
  if (!HESAP[platform].test(ad)) return null;
  return platform === 'instagram' ? `https://www.instagram.com/${ad}/` : `https://www.facebook.com/${ad}`;
}

/** Web sitesi, harita, randevu adresi: eksik https:// tamamlanır; http(s) dışı şema geçmez. */
export function webLink(deger: unknown): string | null {
  const v = typeof deger === 'string' ? deger.trim() : '';
  if (!v || /\s/.test(v)) return null;
  const tam = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(tam);
    return u.hostname.includes('.') && !u.username ? tam : null;
  } catch { return null; }
}

/** Ekranda gösterilecek kısa hâl: "instagram.com/hesap". */
export function kisaAdres(url: string): string {
  let s = url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
  try { s = decodeURIComponent(s); } catch { /* olduğu gibi */ }
  return s;
}

/** Kaydedilecek alanları düzeltir; bir alan çözülemiyorsa kullanıcıya gösterilecek hatayı döner. */
export function sosyalAlanlariDuzelt(alanlar: Record<string, unknown>, tur?: string | null): string | null {
  for (const [alan, platform] of Object.entries(SOSYAL_ALANLAR)) {
    if (!(alan in alanlar)) continue;
    const ham = alanlar[alan];
    if (typeof ham !== 'string' || !ham.trim()) { alanlar[alan] = ham == null ? ham : ''; continue; }
    const url = sosyalLink(platform, ham, tur);
    if (!url) return `${SOSYAL_AD[platform]} bağlantısı anlaşılamadı. Yalnızca hesap adınızı ya da ${platform}.com ile başlayan adresi yazın.`;
    alanlar[alan] = url;
  }
  return null;
}

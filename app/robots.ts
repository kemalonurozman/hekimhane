import type { MetadataRoute } from 'next';

// Hiç taranmaz: özel alanlar, API ve aramada değeri olmayan form sayfaları. Botlar bu formları
// her profil için ayrı ayrı açıyordu (Ara 2026: haftada ~250 bin ücretli fonksiyon çağrısı).
// Kurallar önek eşleşmesidir: '/degerlendir' yazmak /degerlendirme-sistemi'ni de kapatırdı,
// o yüzden sonuna '?' yok, tam yol + alt yollar için ayrı satır.
const KAPALI = [
  '/panel/', '/admin/', '/api/',
  '/hatali-bilgi', '/profil-kaldir', '/sahiplen', '/bilgileri-duzelt',
  '/karsilastir', '/giris', '/sifre-yenile', '/hesap-aktivasyon', '/deneme-hesabi',
  '/degerlendir$', '/degerlendir?', '/degerlendir/',
];

// Yapay zekâ eğitim/indeks tarayıcıları (Ara 2026: isteklerin ~%40'ı, hasta getirmiyor).
// Vercel Firewall'da da engelli ("Block AI training and indexer bots"); bu nazik işaret.
// OAI-SearchBot, ChatGPT-User, PerplexityBot, Claude-SearchBot açık kalır: hastaların sorusunu yanıtlarlar.
const EGITIM_BOTLARI = ['GPTBot', 'ClaudeBot', 'GoogleOther', 'meta-externalagent', 'meta-webindexer', 'Amazonbot', 'Bytespider', 'CCBot'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: EGITIM_BOTLARI, disallow: '/' },
      { userAgent: '*', allow: '/', disallow: KAPALI },
    ],
    sitemap: 'https://www.hekimhane.com.tr/sitemap.xml',
    // host: Google desteklemiyor (Search Console "Rule ignored" uyarısı) → kaldırıldı.
  };
}

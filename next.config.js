/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: '*.supabase.co' },
      { protocol: 'https', hostname: 'lh3.googleusercontent.com' },
      { protocol: 'https', hostname: 'streetviewpixels-pa.googleapis.com' },
      { protocol: 'https', hostname: '*.googleusercontent.com' },
      { protocol: 'https', hostname: '*.googleapis.com' },
    ],
  },
  async headers() {
    return [
      {
        // /embed hariç tüm rotalar — çerçevelenmeye kapalı
        source: '/:path((?!embed).*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      {
        // Randevu embed'i — işletmeler kendi sitelerine gömebilsin diye
        // X-Frame-Options göndermez; CSP frame-ancestors ile her yerde çerçevelenebilir.
        source: '/embed/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Content-Security-Policy', value: 'frame-ancestors *' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      {
        // Herkese açık sayfalar için CDN önbelleği (Ara 2026 maliyet düşürme). Profil ve liste
        // sayfaları force-dynamic + noStore: önbelleksiz her bot/ziyaretçi isteği sayfayı baştan
        // üretiyordu. Vercel CDN her adresin bir kopyasını 1 gün tutar, sonra bir kez bayat sunarken
        // arkada yeniler. Düzenleme, randevu, kaldırma ve gece senkronu önbelleği anında siler
        // (etiket sayfa, lib/onbellek.ts).
        // Önbelleğe girmez: girişli ziyaretçi (Supabase auth çerezi), RSC/prefetch istekleri,
        // formlar, panel, admin, API ve ?onizleme=1 önizlemeleri.
        source: '/:path((?!(?:api|admin|panel|giris|sifre-yenile|hesap-aktivasyon|deneme-hesabi|hatali-bilgi|profil-kaldir|sahiplen|bilgileri-duzelt|karsilastir|degerlendir|embed|ozvelo|abonelik-iptali|makale-yayinla|_next)(?:/|$)).*)',
        missing: [
          { type: 'header', key: 'rsc' },
          { type: 'header', key: 'cookie', value: '.*auth-token.*' },
          { type: 'query', key: 'onizleme' },
        ],
        headers: [
          { key: 'Vercel-CDN-Cache-Control', value: 'max-age=86400, stale-while-revalidate=86400' },
          { key: 'Vercel-Cache-Tag', value: 'sayfa' },  // yazma işlemleri hepsini anında siler (lib/onbellek.ts)
        ],
      },
    ];
  },
  async rewrites() {
    return [
      // Diş hekimleri klinikler tablosunda type='Diş Hekimi' olarak duruyor.
      // Kendi temiz adresiyle sunulur (SEO + menüde doğru aktif vurgu).
      { source: '/dis-hekimleri', destination: '/klinikler?tip=Di%C5%9F%20Hekimi' },
    ];
  },
  async redirects() {
    return [
      {
        source: '/www',
        destination: 'https://hekimhane.com.tr',
        permanent: true,
      },
      // HekimAI (eski "Çok Yakında" sayfası) → Hekimhane Booking ile aynı ürün (Eki 2026)
      { source: '/hekim-ai', destination: '/booking', permanent: true },
      { source: '/hekim-ai/:path*', destination: '/booking', permanent: true },
      // Koru hastanelerinin mükerrer kayıtları (h792, h793) asıl kayıtlarla birleştirildi (Kas 2026,
      // supabase/tek-seferlik/2026-11-27_koru_mukerrer_birlestir.sql)
      { source: '/hastaneler/ankara/cankaya/ankara-cankaya-koru-ankara-hastanesi', destination: '/hastaneler/ankara/cankaya/ankara-cankaya-ozel-koru-hastanesi', permanent: true },
      { source: '/hastaneler/ankara/sincan/ankara-sincan-koru-sincan-hastanesi', destination: '/hastaneler/ankara/sincan/ankara-sincan-ozel-koru-sincan-hastanesi', permanent: true },
      // Aynı kişinin iki "yeni işletme" başvurusundan açılan mükerrer profil (k1795529715918) asıla
      // birleştirildi (supabase/tek-seferlik/2026-11-27_cetin_bender_mukerrer_birlestir.sql)
      { source: '/klinikler/nigde/merkez/nigde-merkez-dishekimi-cetin-bender-2', destination: '/klinikler/nigde/merkez/nigde-merkez-dishekimi-cetin-bender', permanent: true },
    ];
  },
};

module.exports = nextConfig;

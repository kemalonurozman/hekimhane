-- ================================================================
--  Admin → Pazarlama: profil sahiplerine şablonlu e-postalar (2026-11-24)
--  Yönetici şablon seçer, alıcıları işaretler, tek onayla gönderir (otomatik gönderim YOK).
--  Bu tablolar yoksa gerçek gönderim KAPALI kalır; yalnız "Kendime deneme gönder" çalışır.
--
--  pazarlama_kampanyalari : her "N kişiye gönder" onayı = bir kampanya (konu + metin burada saklanır,
--                           parçalar metni buradan okur → gönderim yarıda değişemez)
--  pazarlama_epostalari   : kampanya × alıcı başına tek satır; onayda seçilen herkes 'bekliyor' olarak yazılır
--                           (sekme kapansa da "Kalanlara devam et" bulur); kalıcı atlananlar 'atlandi'. unique (kampanya_id, alici) aynı
--                           kampanyada çifte gönderimi engeller. iptal_token abonelikten çıkma bağlantısıdır.
--                           Kişiye giden e-postanın tam metni saklanmaz.
--  pazarlama_ret          : bu bölümden e-posta istemeyen adresler (bağlantı, tek tık ya da yönetici işareti).
--                           Randevu bildirimi gibi işlem e-postalarını etkilemez.
--
--  Yalnız service role (admin API) okur/yazar: RLS açık, politika yok.
--  Supabase SQL Editor'da çalıştırın. Tekrar çalıştırmak güvenlidir (IF NOT EXISTS).
-- ================================================================

CREATE TABLE IF NOT EXISTS pazarlama_kampanyalari (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sablon      TEXT NOT NULL,                        -- lib/pazarlama-sablonlari.ts kodu
  tur         TEXT NOT NULL CHECK (tur IN ('hizmet', 'tanitim')),
  konu        TEXT NOT NULL,
  metin       TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pazarlama_kampanyalari_tarih_idx ON pazarlama_kampanyalari (created_at DESC);

CREATE TABLE IF NOT EXISTS pazarlama_epostalari (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kampanya_id  UUID NOT NULL REFERENCES pazarlama_kampanyalari(id) ON DELETE CASCADE,
  alici        TEXT NOT NULL,                       -- küçük harf
  claim_id     UUID,                                -- claim_requests.id (alıcı buradan çözüldü)
  entity_type  TEXT,
  entity_id    TEXT,
  sablon       TEXT NOT NULL,
  durum        TEXT NOT NULL DEFAULT 'bekliyor' CHECK (durum IN ('bekliyor', 'gonderiliyor', 'gonderildi', 'hata', 'atlandi')),
  hata         TEXT,
  resend_id    TEXT,
  iptal_token  UUID NOT NULL DEFAULT gen_random_uuid(),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT pazarlama_epostalari_kampanya_alici_key UNIQUE (kampanya_id, alici),
  CONSTRAINT pazarlama_epostalari_iptal_token_key UNIQUE (iptal_token)
);
CREATE INDEX IF NOT EXISTS pazarlama_epostalari_durum_idx  ON pazarlama_epostalari (durum, updated_at);
CREATE INDEX IF NOT EXISTS pazarlama_epostalari_alici_idx  ON pazarlama_epostalari (alici, sablon);

CREATE TABLE IF NOT EXISTS pazarlama_ret (
  alici       TEXT PRIMARY KEY,                     -- küçük harf
  kaynak      TEXT NOT NULL CHECK (kaynak IN ('baglanti', 'tek_tik', 'yonetici')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE pazarlama_kampanyalari ENABLE ROW LEVEL SECURITY;
ALTER TABLE pazarlama_epostalari   ENABLE ROW LEVEL SECURITY;
ALTER TABLE pazarlama_ret          ENABLE ROW LEVEL SECURITY;

NOTIFY pgrst, 'reload schema';

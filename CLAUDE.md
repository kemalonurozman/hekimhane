# CLAUDE.md — Hekimhane Teknik Notlar

Bu dosya, Hekimhane projesinin mimari kararlarını, kritik detaylarını ve geliştirme
sırasında dikkat edilmesi gereken noktaları içerir. Her yeni oturumda bu dosyayı
oku — projenin tüm bağlamını sağlar.

---

## Proje Genel Bakış

**Hekimhane**, Türkiye genelindeki klinikleri, hastaneleri, doktorları ve eczaneleri
listeleyen bir sağlık rehberi web sitesidir. İşletme sahipleri profillerini talep edip
yönetebilir (claim); ziyaretçiler sehir/ilçe/uzmanlık gibi filtrelerle arama yapabilir.

- **Stack:** Next.js 14 (App Router) + TypeScript + Supabase
- **Frontend:** Server Components (default) + Client Components (etkileşim gerektiğinde)
- **Veritabanı:** Supabase (PostgreSQL) — tüm veri buradan çekiliyor
- **Auth:** Supabase Auth — e-posta + şifre; Google, ortam değişkenleri girilince açılır (`docs/google-giris.md`)
- **Deploy:** `npm run dev` → localhost:3000

---

## Yol Haritası — HER GÜNCELLEMEDE GÜNCELLE (kullanıcı isteği, Eki 2026)

Admin paneli → **Yol Haritası** sekmesi (`app/admin/YolHaritasiTab.tsx`, veri `/api/admin/yol-haritasi`).
Tek kaynak **`lib/yol-haritasi.ts`**. Siteye dokunan her işi bitirirken (commit'ten önce):

1. `YAPILANLAR` dizisinin **başına** o günün tarihiyle (`YYYY-MM-DD`, Türkiye günü) kayıt ekle:
   `alan` (Site/Panel/Admin/Blog/SEO/Yasal/Güvenlik/Ödeme/Tasarım/Altyapı), sade dille `baslik`,
   1–3 madde "siteye ne eklendi / ne düzeldi". Teknik terim, dosya adı yazma; kullanıcı okuyacak.
2. Biten yapılacağı `YAPILACAKLAR`'dan sil. Yeni çıkan iş varsa uygun gruba **sırasına göre** ekle
   (`kim`: siz/claude/avukat/ozvelo; `durum`: yapiliyor/sirada/kontrol; acilse `oncelikli`).
   Grupların ve maddelerin dizideki sırası = yapılma sırası.
3. Dosya yalnız sunucuda okunur (güvenlik notları var) — istemci bileşenine **yalnız tip** import et.

---

## Klasör Yapısı

```
app/                    → Next.js App Router rotaları
  page.tsx              → Ana sayfa (Server Component, stats Supabase'den)
  layout.tsx            → Global layout (Navbar + Footer)
  globals.css           → CSS değişkenleri ve global stiller
  klinikler/            → Klinik listeleme + detay sayfaları
  hastaneler/           → Hastane listeleme + detay sayfaları
  doktorlar/            → Doktor listeleme + detay sayfaları
  eczaneler/            → Eczane listeleme + detay sayfaları
  hastaliklar/          → Hastalık rehberi (statik veri, Supabase yok)
    page.tsx            → Tüm kategoriler
    [kategori]/         → Kategori sayfası
    [kategori]/[hastalik]/ → Hastalık detay sayfası
  blog/                 → Blog listeleme + detay
  panel/                → İşletme sahibi yönetim paneli (auth zorunlu)
  giris/                → Google OAuth giriş sayfası
  katil/                → İşletme kayıt / sahiplenme başvurusu
  sahiplen/             → Claim (sahiplenme) akışı

components/             → Paylaşılan bileşenler
  Navbar.tsx            → 'use client' — auth durumu, dropdown menü
  KategoriKartlari.tsx  → 'use client' — hover etkileşimi olan ana sayfa kartları
  KlinikCard.tsx        → Klinik liste kartı
  HastaneCard.tsx       → Hastane liste kartı
  DoktorCard.tsx        → Doktor liste kartı
  EczaneCard.tsx        → Eczane liste kartı
  ListingLayout.tsx     → Listeleme sayfaları için ortak iskelet
  ListMap.tsx           → Harita görünümü
  FilterPanel.tsx       → Filtre paneli
  ProfilSayfasi.tsx     → İşletme profil sayfası şablonu
  Footer.tsx            → Global footer

lib/
  types.ts              → Tüm TypeScript tipleri (Klinik, Hastane, Doktor, Eczane...)
  hastaliklar-data.ts   → Tüm hastalık verisi (statik, 105+ hastalık)
  supabase.ts           → Server-side Supabase client (service role)
  supabase-browser.ts   → Client-side Supabase (anon key, tarayıcıda çalışır)
  supabase-server.ts    → Server Component için Supabase (cookie tabanlı session)
  helpers.ts            → Yardımcı fonksiyonlar

middleware.ts           → /panel rotaları auth koruması + session yenileme
scripts/                → Veri migration ve geocoding scriptleri
supabase/schema.sql     → Veritabanı şeması (SQL)
```

---

## Veritabanı Tabloları (Supabase)

| Tablo        | Açıklama                                    | Temel Alanlar                                        |
|--------------|---------------------------------------------|------------------------------------------------------|
| `klinikler`  | Diş klinikleri ve özel muayenehaneler       | id, name, il, ilce, slug, specs[], claimed, tour360url |
| `hastaneler` | Devlet, özel ve üniversite hastaneleri      | id, name, type, il, docs, beds, claimed, tour360url  |
| `doktorlar`  | Uzman ve aile hekimleri                     | id, ad, soyad, spec, il, fee, verified, tour360url   |
| `eczaneler`  | Nöbetçi ve çevre eczaneler                  | id, name, pharmacist, nobetci, slug, tour360url      |
| `yorumlar`   | Tüm entityler için yorum ve puanlar         | entity_type, entity_id, rating, text                 |
| `blog_posts` | Blog içerikleri                             | title, slug, content, published                      |

**Önemli Alan Notları:**
- `slug` — URL için benzersiz tanımlayıcı (`istanbul-besiktas-xyz-klinigi`)
- `claimed` — İşletme sahibi tarafından talep edilip edilmediği
- `rat` / `rev` — Ortalama puan / yorum sayısı
- `specs[]` — PostgreSQL text dizisi (uzmanlık alanları)
- `lat` / `lng` — Harita koordinatları
- `tour360url` — 360° sanal tur linki (Matterport, YouTube 360°, iframe embed kodu) — **Migration: `supabase/migrations/add_tour360url.sql` çalıştırılmalı**

---

## Supabase Client Kullanımı — Kritik Kural

**Üç farklı client var, karıştırmayın:**

```typescript
// 1. Server Component veya API route içinde (cookie okuyabilir):
import { createServerComponentClient } from '@/lib/supabase-server';
// veya basit sorgular için:
import { supabase } from '@/lib/supabase';

// 2. Client Component içinde ('use client' olan dosyalar):
import { createSupabaseBrowser } from '@/lib/supabase-browser';
const supabase = createSupabaseBrowser();

// 3. Auth kontrolü gerektiren server tarafı işlemler:
// middleware.ts zaten bunu yönetiyor
```

---

## Hastalık Rehberi — Özel Mimari

Hastalık verileri Supabase'de **değil**, `lib/hastaliklar-data.ts` dosyasında
statik olarak tutulur. Bu dosya çok büyük (6000+ satır), dikkatli edit et.

**Veri Yapısı:**
```typescript
interface Hastalik {
  slug: string;
  ad: string;
  kategoriSlug: string;        // → KATEGORILER dizisindeki slug
  altKategoriSlug: string;     // → o kategorinin altKategoriler dizisindeki slug
  ozet: string;
  gorulmeOrani: string;
  yasGrubu: string;
  ciddiyeti: 'düşük' | 'orta' | 'yüksek';  // SADECE bu üç değer geçerli
  belirtiler: { baslik: string; aciklama: string }[];
  nedenler:   { baslik: string; aciklama: string }[];
  taniYontemleri: { ad: string; aciklama: string }[];
  tedaviSecenekleri: { tip: string; ikon: string; aciklama: string }[];  // ikon zorunlu
  riskFaktorleri: string[];
  korunmaYollari: string[];
  uzmanlik: string;
  ilgiliHastaliklar: string[];   // diğer hastalıkların slug'ları
  sikSorilanSorular: { soru: string; cevap: string }[];
}
```

**Sık Yapılan Hatalar:**
- `ciddiyeti` için `'Orta-Yüksek'` veya `'Yüksek'` (büyük harf) yazmak → TypeScript hatası
- `tedaviSecenekleri` içinde `ikon` alanını unutmak → TS2741 hatası
- Tek tırnaklı string içinde Türkçe kesme işareti (`'PKOS'ta`) → parse hatası, `PKOS\'ta` kullan
- `altKategoriSlug` değerinin KATEGORILER içinde tanımlı olmayan bir slug olması → 404

**URL Yapısı:**
```
/hastaliklar                          → Tüm kategoriler
/hastaliklar/[kategoriSlug]           → Bir kategorinin hastalıkları
/hastaliklar/[kategoriSlug]/[slug]    → Hastalık detay sayfası
```

**Mevcut Durum (Nisan 2026):** 105 hastalık, 12 kategori, tüm altKategoriSlug değerleri
KATEGORILER ile eşleştirilmiş ve TypeScript hatasız.

---

## Server vs Client Component Kuralı

Next.js 14 App Router'da **Server Component'lere event handler yazılamaz.**

**Doğru pattern:**
```
app/page.tsx (async Server Component)
  └── veriyi çekip prop olarak geçer
        └── components/KategoriKartlari.tsx ('use client' — hover, click vb.)
```

**Hata örneği:** `onMouseEnter` / `onMouseLeave` server component içinde kullanmak
→ "Event handlers cannot be passed to Client Component props" runtime hatası

---

## Auth & Yetkilendirme

- **Giriş yöntemi:** e-posta + şifre ve Google (`/giris`). Google, Supabase'in OAuth yönlendirmesini KULLANMAZ: `/api/auth/google` → Google → `/api/auth/google/callback` → `signInWithIdToken`; böylece Google ekranında supabase.co değil hekimhane.com.tr görünür (`lib/google-giris.ts`, kurulum: `docs/google-giris.md`)
- **Giriş sonrası adres:** kullanıcıdan gelen `redirect`/`next` her zaman `guvenliYol()` (`lib/guvenli-yol.ts`) ile süzülür
- **Korumalı rotalar:** `/panel/**` — middleware.ts tarafından yönetilir
- **Yönlendirme:** Giriş yapılmamışsa `/giris?redirect=/panel/...` adresine yönlendirir
- **Session yenileme:** `middleware.ts` her request'te `supabase.auth.getSession()` çağırır — yalnız çerez yenileme + `/panel`, `/admin` yönlendirmesi için; yetki kararı vermez
- **Sunucuda kimlik — HER ZAMAN `getUser()`:** API rotaları `dogrulanmisOturum(request)` (`lib/panel-oturum.ts`) ya da MCP'ye açık rotalarda `panelOturum(request)`; admin rotaları `isAdminRequest` (`lib/admin-auth.ts`); Server Component'ler `getUser()` / `getProfile()` (`lib/supabase-server.ts`). Sunucuda `auth.getSession()`'dan e-posta/id okuyup yetki **verme**: `@supabase/ssr 0.1.0` çerezdeki oturumu imzasız döndürür, elle yazılmış `sb-<ref>-auth-token` çereziyle başkası adına service-role işlem yapılırdı (Eki 2026'da 13 rota bu yüzden düzeltildi). Tarayıcı bileşenlerindeki `getSession()` sorun değil — veri veren sunucu rotası doğrular.
- **Navbar:** `createSupabaseBrowser()` ile client-side session dinler, avatar + dropdown gösterir

---

## Tasarım Sistemi

**Renk Paleti:**
```css
--navy:  #1B3A69   /* Ana lacivert — başlık, buton */
--navy2: #163D6E   /* İkincil lacivert */
--gold:  #D4A843   /* Altın sarısı — vurgu, CTA */
--ivory: #FBF8F2   /* Sayfa arka planı */
--border: #E5E5EA  /* Kenarlık */
--muted: #6E6E73   /* İkincil metin */
```

**Tipografi — sistem fontu, Doktorio ile aynı (22.11.2026, kullanıcı isteği):**
- **Yığın tek yerde:** `app/globals.css` → `--font-system`: `-apple-system, BlinkMacSystemFont, system-ui, "Segoe UI", Roboto, "Helvetica Neue", Helvetica, Arial, sans-serif` (Mac/iPhone'da SF Pro, Windows'ta Segoe UI, Android'de Roboto; Ozvelo sohbet balonu ve Doktorio aynı yığını kullanır). `--font-display`, `--font-sans`, `--font-serif`, `--font-playfair` hepsi buna bağlı. **Web fontu indirilmez:** Inter ve Plus Jakarta Sans (`next/font`) kaldırıldı; Türkçe harfler sistem fontunda zaten tam.
- Yeni kodda yazı tipi yazacaksan `var(--font-system)` (ya da `inherit`) — elle yığın yazma. İstisna: kendi belgesini çizen yerler (`app/global-error.tsx`, `app/embed/randevu/route.ts` HTML'i) ve html2canvas'a giden poster (`DegerlendirmePosteri` → `FONT`) yığını düz yazar; aynı yığın.
- **Ağırlık: 600'den kalın yok.** Gövde 400, başlık ve vurgular 600 (500 ara ağırlık serbest). `app/` + `components/` içindeki 700/800/900 (ve 650/750) değerleri 600'e çekildi (1.264 yer, 120 dosya); `h1–h6, b, strong, th` varsayılanı da 600 (`:where(...)`, sıfır özgüllük). **Yeni kodda 700/800 yazma.**
- **Harf aralığı:** gövde `letter-spacing: -0.011em` + antialiased (`body`). Jakarta için ayarlanmış sıkı negatif değerler (≤ -0.02em / ≤ -0.4px) yarıya indi (148 yer). Başlıkta sıkılaştırma gerekiyorsa -0.01em ile -0.0225em arası.
- **Logo ayrı:** "hekimhane" yazısı Manrope 700 (`--font-manrope`, `components/Logo.tsx`, `HkLogoAnim.tsx`, oyun gömme şeridi `.fo-marka__ad`, `/giris` logosu) — bilerek dokunulmadı.
- **Dokunulmayan:** `app/api/**` (e-posta HTML'i), `lib/` (e-posta şablonları, `rozetHtml`), `app/opengraph-image.tsx` (satori yüklü font ister).
- Küçük etiketler: `font-size: 11-12px`, `letter-spacing: 1px`, `text-transform: uppercase`

**İkon Kuralı:** Emoji kullanılmaz. Tüm ikonlar inline SVG olarak yazılır.

**Bileşen Stili:**
- Kartlar: `border-radius: 16-20px`, `border: 1px solid #E5E5EA`, `box-shadow: 0 1px 4px rgba(0,0,0,.05)`
- Butonlar: `border-radius: 9-14px`, padding orantılı
- Navbar: `backdrop-filter: blur(20px)`, `background: rgba(255,255,255,0.88)`

---

## Sık Kullanılan Komutlar

```bash
# Geliştirme sunucusu
npm run dev               # localhost:3000

# TypeScript kontrolü (build olmadan)
npx tsc --noEmit

# Yalnızca hastalık verisi için TypeScript kontrolü
npx tsc --noEmit 2>&1 | grep "hastaliklar"

# Hastalık sayısı
grep -c "kategoriSlug:" lib/hastaliklar-data.ts

# Veri migration (Supabase'e)
npm run migrate
```

---

## Hata Yönetimi Felsefesi

LLM Council projesinden ilham alınan yaklaşım — tek bir hata tüm isteği çökertmemeli:

- **Supabase sorgu hataları:** `try/catch` ile sarılır; hata durumunda boş dizi veya
  varsayılan değer döndürülür, kullanıcıya genel bir hata mesajı gösterilir.
- **İstatistik çekme hatası:** `app/page.tsx`'teki `getStats()` hata alırsa
  `{ klinik: 0, hastane: 0, doktor: 0, eczane: 0 }` döndürür — sayfa yine de yüklenir.
- **Auth hataları:** Oturum alınamazsa `/giris`'e yönlendir, sessizce düşme.
- **Hastalık verisi:** Statik dosyadan geldiği için Supabase bağlantısına bağımlı değil;
  `/hastaliklar` sayfaları her zaman çalışır.
- **Hiçbir zaman:** Tek bir eksik veri nedeniyle tüm sayfayı beyaz ekrana düşürme.

```typescript
// Doğru pattern — graceful degradation
async function getStats() {
  try {
    const [k, h, d, e] = await Promise.all([...]);
    return { klinik: k.count || 0, ... };
  } catch {
    return { klinik: 0, hastane: 0, doktor: 0, eczane: 0 }; // sayfa yine render olur
  }
}
```

---

## Test Notları

Projeyi test ederken kullanılacak adımlar:

```bash
# 1. TypeScript derleme kontrolü (build olmadan, hızlı)
npx tsc --noEmit

# 2. Yalnızca hastalık verisi için kontrol
npx tsc --noEmit 2>&1 | grep "hastaliklar"

# 3. Geliştirme sunucusunu başlat ve tarayıcıda kontrol et
npm run dev
# → localhost:3000

# 4. Kritik sayfaları manuel test et:
# localhost:3000                         → Ana sayfa (stats yükleniyor mu?)
# localhost:3000/hastaliklar             → 105+ hastalık listeleniyor mu?
# localhost:3000/hastaliklar/kardiyoloji → Kategori sayfası çalışıyor mu?
# localhost:3000/hastaliklar/kardiyoloji/hipertansiyon → Detay sayfası?
# localhost:3000/panel                   → Auth yönlendirmesi çalışıyor mu?
# localhost:3000/giris                   → Google OAuth butonu görünüyor mu?
# localhost:3000/blog                    → Kategori filtreleme çalışıyor mu?
# localhost:3000/katil                   → Belge + fotoğraf + 360° alanları var mı?
# Panel → Profilimi Düzenle              → tour360url textarea görünüyor mu?
# [İşletme profil] → 360° Tur sekmesi   → tour360url varsa sekme görünüyor mu?

# 5. Supabase bağlantı testi (isteğe bağlı)
node -e "require('./lib/supabase.ts')" 2>&1
```

**Eklenecek yeni hastalık sonrası kontrol listesi:**
1. `npx tsc --noEmit` → sıfır hastaliklar hatası
2. `grep -c "kategoriSlug:" lib/hastaliklar-data.ts` → beklenen sayı
3. `altKategoriSlug` değerinin KATEGORILER'de tanımlı olduğunu doğrula
4. `ciddiyeti` değerinin `'düşük' | 'orta' | 'yüksek'` olduğunu kontrol et
5. `tedaviSecenekleri` her öğesinde `ikon` alanının bulunduğunu kontrol et

---

## UI/UX Prensipleri

Tasarım kararlarını yönlendiren ilkeler (Apple HIG'den esinlenen yaklaşım):

**Şeffaflık:** Kullanıcı her zaman ne gördüğünü anlayabilmeli.
- İşletme profili `claimed: false` ise "Sahiplenilmemiş" rozeti göster
- Yorum sayısı 0 ise boş yıldız gösterme, "Henüz yorum yok" yaz
- Filtre uygulanmışsa kaç sonuç bulunduğunu açıkça belirt

**Güven:** Sağlık sektöründe kullanıcı güveni kritik.
- `verified: true` doktorlarda mavi onay rozeti
- Her sayfada "Bu bilgiler genel amaçlıdır, doktora başvurun" uyarısı
- Hastalık rehberinde kaynak belirtimi

**Hız:** Server Component'ler varsayılan; sadece etkileşim gerektiğinde `'use client'`.
- Listeleme sayfaları server-side render → SEO ve ilk yükleme hızı
- Filtreler URL query string ile yönetilir → geri tuşu ve paylaşım çalışır
- Harita bileşeni lazy load → ağır bileşen sayfa yüklemesini bloklamaz

**Tutarlılık:** Tüm sayfalarda aynı bileşen dili.
- Kartlar: `border-radius: 16-20px`, `border: 1px solid #E5E5EA`
- Butonlar: `border-radius: 9-14px`
- İkonlar: sadece inline SVG, emoji yok
- Yazı tipi: `var(--font-system)` (sistem fontu), en kalın 600, başlıklarda hafif negatif `letter-spacing`

---

## Bilinen Önceden Var Olan TypeScript Hataları

`npx tsc --noEmit` çalıştırıldığında bu dosyalarda hata görünmesi normaldir,
bizim yazdığımız kodlarla ilgisi yoktur:

- `doktorlar/page.tsx` — `'il'`, `'spec'` property `never` type (liste sayfası)
- `klinikler/page.tsx` — `'id'`, `'name'` property `never` type (liste sayfası)
- `eczaneler/page.tsx` — `'il'`, `'nobetci'` property `never` type (liste sayfası)
- `hastaneler/page.tsx` — `'page'` incompatible with index signature (liste sayfası)
- `api/auth/` — parametre `'any'` tip hatası
- `api/panel/update-entity/route.ts` — parametre `'name'` `'any'` tip hatası

**NOT:** Liste sayfaları (page.tsx) `never` tipine düşüyor çünkü Supabase JS client'ın
generic tip çözümlemesi bu dosyalarda başarısız oluyor. **Detay sayfaları** (`[slug]/page.tsx`)
explicit `as Tip` cast ile düzeltilmiştir — bu sayfalar hatasız çalışır.

---

## Yeni Özellikler — Nisan 2026

### 360° Sanal Tur
- Tüm 4 işletme tipine `tour360url TEXT` kolonu eklendi (migration: `supabase/migrations/add_tour360url.sql`)
- `ProfilSayfasi.tsx` — `extractTourSrc()` fonksiyonu: düz URL veya `<iframe...>` embed kodunu otomatik ayırt eder
- Tab bar: `tour360url` dolu ise "360° Tur" sekmesi görünür; boşsa gizlenir
- Panel EditProfileTab: tüm tipler için `tour360url` textarea alanı eklendi
- Profil sayfaları `export const dynamic = 'force-dynamic'` — fetch cache devre dışı

### Blog Sayfası Ayrımı
- `app/blog/page.tsx` → Server Component (veri çekme)
- `app/blog/BlogInteractive.tsx` → Client Component (kategori filtre, newsletter, hover)

### İşletme Kayıt Formu (katil/page.tsx)
- `DocSlot` bileşeni: 4 belge yükleme slotu (Vergi Levhası, Sicil, İmza, Kimlik)
- `PhotoSlot` bileşeni: 6 fotoğraf slotu (drag-and-drop, önizleme, kapak etiketi)
- 360° tur linki / embed kodu alanı (iki sekme: Link + Önizleme)

### Panel — Profil Düzenleme
- `EditProfileTab`: tüm işletme türleri için form (klinik/hastane/doktor/eczane)
- `/api/panel/update-entity` API route: whitelist tabanlı güvenli güncelleme
- Claim onaylı işletmeler için Dashboard'da "Düzenle" butonu

### TypeScript Tip Güncellemeleri
- `Klinik`, `Hastane`, `Doktor`, `Eczane` interface'lerine `tour360url: string | null` eklendi
- `Eczane` interface'ine `rat`, `rev`, `claimed` eklendi
- 4 detay sayfasına explicit type cast (`as Hastane | null` vb.) eklendi

---

## Yeni Özellikler — Ağustos 2026

### E-posta Sistemi (Resend)
- `lib/email.ts` — `sendEmail()` (Resend), `mailShell(baslik, govde)` markalı HTML şablonu, `satir(etiket, değer)`.
  - **Graceful:** `RESEND_API_KEY` yoksa sessizce atlar (akış bozulmaz). Domain doğrulandı → gönderen `bildirim@hekimhane.com.tr`.
  - Şablon header + footer'daki "hekimhane.com.tr" tıklanır link (`https://www.hekimhane.com.tr`).
- **Env:** `RESEND_API_KEY` **Vercel'de tanımlı olmalı** (Production). Yoksa hiçbir mail gitmez. Opsiyonel `RESEND_FROM`.
- **Tuzak:** `<style>` **blok metnine** tırnak koyma → hydration uyumsuzluğu. E-posta HTML'inde (string) tırnak sorun değil.

### Randevu Talebi Sistemi
- **API:** `app/api/randevu-talebi/route.ts` → `randevu_talepleri` tablosuna yazar; yoksa `cekim_talepleri`'ne düşer. Honeypot + IP rate-limit.
- **Yalnız Hekimhane'ye katılmış (sahiplenilmiş) işletme talep alır (Eki 2026):** sahipsiz profilde (`katilmamis` = `!claimed` ve kamu hastanesi/devlet hekimi değil) form hiçbir yerde açılmaz; **devlet hastanesi akışıyla aynı**: hero "Randevu Al" durur ama `RandevuModal` "Online Randevu Kapalı" + "henüz katılmadı" metni açar; Randevu sekmesi de kapalı notu gösterir; yan "Online Randevu" kutusu yalnız "henüz katılmadı; randevu talebi alınamıyor" yazar (numarasız, kullanıcı isteği). Pencere ve sekmede `KatilmamisTelefon` işletmenin kendi numarasını **açıkça** yazar (`telOkunur` → 0216 123 45 67, `tel:` bağlantısı) — kullanıcı isteğiyle "numara açıkta yazmaz" kuralının bilinçli istisnası; numara yoksa "kayıtlı numara yok" notu, iletişimi gizliyse numara çıkmaz. Sunucu aynı kuralı uygular: işletme satırı okunur (yok → 404, okuma hatası → 503), `sahiplenilmisMi` false → **403** `{katilmamis:true}` (gömülü `/embed/randevu` dahil). Panelden sahibin elle eklediği randevu (`/api/panel/randevu-ekle`) etkilenmez. Hekim SSS'si (`lib/faq.ts`) "katıldıysa online talep" der.
- **Form:** `ProfilSayfasi.tsx` içindeki `RandevuModal` — "Randevu Al" **doğrudan popup açar**. Tarih seçici (`<input type=date>`, min bugün) + saat dilimi `<select>`; `tercih` metni bunlardan üretilir. Buton pasif kalmaz; eksik alanda uyarı verir. CSS `RANDEVU_MODAL_CSS` (tırnaksız `<style>`).
- **Mailler:** admin (`kemalonurozman@gmail.com`) + işletme sahibi (onaylı claim e-postası varsa) + hasta (e-posta bıraktıysa onay).
- **E-posta listesi yakalama:** hasta e-posta bıraktıysa `email_aboneleri`'ne `kaynak='randevu'` ile eklenir.
- **Admin görünüm:** panel "Randevu & Çekim" sekmesi (kaynak filtresi Randevu/Çekim, yeşil RANDEVU rozeti, sidebar bekleyen-randevu sayacı).
- **İşletme sahibi görünüm:** panel "Randevu Talepleri" sekmesi (`/api/panel/randevu-talepleri`, sahiplik onaylı claim entity_id eşleşmesiyle; durum: yeni/arandı/tamamlandı).

### Sahiplenme (Claim) Akışı — uçtan uca
- **Gönderim:** 3 yol (**/sahiplen, panel NewClaimTab, katil sayfası**) artık hepsi **`/api/claim`** (service-role) üzerinden yazar — `claim_requests` RLS özyinelemesini aşar. Gönderince admin + talep sahibine mail ("24 saat içinde değerlendirilir").
- **Onay:** admin panel → `/api/admin/claim-action` (`notify` sorulur: "kullanıcıya mail?"). Onayda: `claimed=true` + auth kullanıcısı garanti edilir + **`account_activations`** tablosuna tek-kullanımlık token yazılır + kullanıcıya **aktivasyon linki** maili.
- **Aktivasyon:** `/hesap-aktivasyon?token=...` (`app/api/hesap/aktivasyon/route.ts`) — e-posta **ön-dolu (readOnly)**, kullanıcı **şifresini 2 kez** girer → şifre set + auto giriş → panelde işletmesini yönetir (e-posta eşleşmesiyle sahiplik).
- **KRİTİK migration:** `supabase/migrations/add_account_activations.sql` **çalıştırılmış olmalı**; yoksa token yazılamaz, aktivasyon linki çalışmaz.

### Sahiplik Durumu — tek kaynak (Eki 2026)
- **Sorun (d463 şikâyeti):** doktor profili `claimed`'ı hiç almıyordu (her doktor "Sahiplenilmemiş"), `/sahiplen` ve panel "Yeni Başvuru" ise doktorda **`verified`**'ı sahiplik sayıyordu. `verified` = içe aktarılan kaynaktaki "Onaylı" sütunu (doktorlar.csv'de 1.371'in 963'ü) → ~950 sahipsiz doktora "zaten sahiplenilmiş" denip başvuru **itiraz** (`dispute`) yazılıyordu; admin Talepler sekmesi `dispute`'u ne sayıyor ne gösteriyor ne onaylatıyordu.
- **Kural (`lib/sahiplik.ts`):** sahiplenilmiş = `claim_requests`'te `status='approved'` ve **yönetici olmayan** satır (`yoneticiMi`). İşletme tablolarındaki `claimed` bunun **önbelleği**. `verified` sahiplik kararında **hiçbir yerde kullanılmaz** (yalnız içe aktarılan "Onaylı" rozeti).
- **Okuma:** 4 profil sayfası + `/sahiplen` → `sahiplenilmisMi(id, row.claimed)` (onaylı sahip **veya** kolon true; kolonu olmayan doktorlarda da doğru). Ana sayfa vitrini doktor sahiplerini **service-role** ile okur (anon istemciye `claim_requests` RLS yüzünden boş döner). Admin Premium listesi doktor sahipliğini `claim_requests`'ten ekler.
- **Kartlardaki "✓ Onaylı" rozeti (Eki 2026):** `DoktorCard` ve `HekimRosterKart` (hastane/klinik kadrosu) `d.verified`'ı okur; ham kolon içe aktarılan CSV "Onaylı"sı olduğundan sahipsiz hekimler "Onaylı" görünüyordu (Özel Koru Hastanesi kadrosu şikâyeti). Sunucu, kartlara giden doktor satırlarını `gercekOnayIsaretle(rows)` (`lib/sahiplik.ts`, toplu `claim_requests` okuması, yönetici hariç, `claimed===true` da sayılır, hata → rozet yok) ile süzer: hastane + klinik detayı kadrosu, `/doktorlar`, `/klinikler` (hepsi/devlet/üniversite + fallback), `lib/devlet-dis.ts`. **Yeni bir yerde doktor kartı basarken satırı bu süzgeçten geçir.** HekimKart rozeti `premium`'a bakar, dokunulmadı.
- **Yazma:** sahiplik değişen her yol (`claim-action` onay **ve red**, admin `sahiplik` POST/DELETE, `release-claim`, `delete-claim`, yeni işletme onayı) `claimedEsitle(db, tip, id)` çağırır — koşulsuz `claimed=true/false` **yazma**. Dönen `sahipVar` claim_requests'ten gelir, kolon yazılamasa da doğrudur: "son sahip ayrıldı mı?" kararları (`release-claim` premium/randevu kapatma, admin DELETE `sahipsiz`) buna bakar, `claimed`'a değil. Admin "Sahip" penceresi `uyari`'yı (ör. kolon yok) gösterir. Admin "Kaydı Düzenle" artık `claimed` yazmaz (eski anlık görüntüden onayı geri alıyordu); sahiplik "Sahip" düğmesiyle.
- **Başvuru (`/api/claim`):** itiraz mı normal mi kararını **sunucu** verir (istemcinin `status`'u yok sayılır); işletme varlığı + kayıttaki ad doğrulanır; e-posta küçük harfe çekilir; aynı kişinin bekleyen başvurusu varsa yeni satır açılmaz, bekleyen satır yeni telefon/not ve güncel durumla **güncellenir** + admin'e "Güncellenen …" maili; sahibe ya da sahipli işletmenin yöneticisine 409 (sahibi ayrılmış işletmedeki yönetici normal başvurabilir); itiraz mailinde mevcut yöneticilerin e-postası **yazılmaz** (yalnız sayı — replyTo başvuran olduğundan alıntılı yanıtta sızardı); IP hız sınırı (10 dk/6); mail gövdesinde kullanıcı alanları `esc()` ile.
- **Admin Talepler:** `dispute` "Bekleyen" filtresinde ve sayaçta (stats `pending` = pending+dispute), "İtiraz" rozeti, Onayla/Reddet düğmeleri; detayda **"Şu an yöneten"** e-postaları. Erişimi olan biri varken onaylamadan önce uyarı (onay eski erişimi kaldırmaz; devretmek için "Sahip" düğmesi).
- **SQL (ŞART, kullanıcı çalıştırır):** `supabase/migrations/2026-10-25_sahiplik_duzelt.sql` — `doktorlar.claimed` (yoksa), e-postaları küçük harf, sahipsiz `dispute` → `pending`, dört tabloda `claimed` yeniden hesap (sahipsiz → false), `claim_requests(entity_id,status)` indeksi. Teşhis (yalnız okuma): `2026-10-25_sahiplik_teshis.sql`.
- **Yan düzeltmeler:** panel doktorda işlevsiz "Adres" kutusu gizlendi (doktorlar'da adres kolonu yok; yazılan sessizce atılıyordu); `update-entity` `sigorta/conditions/tags` metin gelirse diziye çevirir ("malformed array literal" tüm kaydı düşürüyordu); iletişimi gizli **ve sahipsiz** doktora randevu talebi alınmaz (`katilmamisGizli`; eskiden hasta bilgisi katılmamış kişinin içe aktarılan e-postasına gidiyordu) — sahiplenmiş hekim iletişimini gizlese de talep alır; kamu hastanesi randevu kuralı da sunucuda `sahiplenilmisMi` ile (profil ile aynı kaynak).
- **Kapandı (2026-10-25, commit + dağıtım kullanıcıda):** panel rotalarının oturumu `getSession()` ile çerezden imza doğrulamadan okuması (sahte `sb-…-auth-token` çereziyle başka bir sahip adına service-role işlem). `panelOturum` + 13 rota + `lib/stripe-owner.ts` (portal/subscription) + `lib/supabase-server.ts` artık `getUser()` kullanıyor — kural için bkz. "Auth & Yetkilendirme → Sunucuda kimlik". Yerelde sahte Auth sunucusuyla denendi (sahte çerez → 41 metotta 401, gerçek oturum → 200); gerçek Supabase'le denenmedi.
- **Açık kalanlar:** son sahip ayrılınca yönetici/asistan satırları kalıyor (erişim sürüyor); `release-claim` Stripe aboneliğini iptal etmiyor; doktor `tags` listelere/aramaya girmiyor; doktorda adres alanı yok (web sitesi + 2. bağlantı Eki 2026'da Pro'ya eklendi — bkz. `2026-10-25_web_baglantilari.sql`); `/katil` formunda "bu işletme listede olabilir" önerisi yok (mükerrer profil artık sunucu + admin onayında engelleniyor).

### Admin Güvenlik
- **Coğrafi kısıt (middleware.ts):** `/admin` ve `/api/admin/*` yalnızca **TR + CZ** (`x-vercel-ip-country`). Diğer ülkelerden 403. Ülke boşsa (localhost) engellenmez. `ALLOWED = ['TR','CZ']`.
- **`app/admin/layout.tsx`** `force-dynamic` — admin sayfaları cache'lenmesin ki middleware her istekte çalışsın.
- **Giriş uyarısı:** başarılı admin girişinde `/api/admin/login-alert` (access_token doğrulamalı) → admin adresine zaman+IP+cihaz maili.
- **Admin listeleri service-role API'den:** `claim_requests` tarayıcıda RLS özyinelemesi ("infinite recursion in profiles") verdiği için `/api/admin/claims` (+ stats) service-role ile okur. Talepler sekmesi her açılışta taze çeker.
- **Admin girişi:** `kemalonurozman@gmail.com` (Supabase Auth, şifre `app/api/admin/setup/route.ts`'te seed). Yalnızca bu e-posta admin panelini görür.

### Devlet Ağız ve Diş Sağlığı Hastaneleri (ayrı kategori)
- Mevcut `hastaneler` (type='Devlet') + `doktorlar` (`tags=['devlet-dis-hastanesi', spec]`, `clinic_name`=hastane adı). DDL yok.
- **Gizleme:** `/doktorlar`'ın 4 sorgusunda `.not('tags','cs','{devlet-dis-hastanesi}')` → standart doktor aramasında görünmezler.
- **Sayfalar:** `/devlet-dis-hastaneleri` (il il) + `/[il]/[slug]` (bölüm bölüm). Veri: `lib/devlet-dis.ts`.
- **Import:** `node scripts/import-devlet-dis.js <csv> --commit` (elle `HOSP` map: csvName→{q,il,ilce}; q ile mevcut hastaneyi bulur ya da oluşturur). Durum: ~35 hastane / ~2653 hekim.
- **Tuzak:** `toLocaleLowerCase('tr')` İ'de combining-dot üretir → ilçe casing'i elle temizle.

### SEO + Marka
- **Favicon:** H monogramı (lacivert kare + beyaz H + altın orta bar). `app/icon.svg` + `favicon.ico` (16/32/48) + `apple-icon.png` + `app/manifest.ts`. Google güncellemesi haftalar sürebilir (`s2/favicons` ile teşhis edilebilir).
- **Kombinasyon SEO sayfaları:** `/dis-tedavileri/[il]/[...seg]` (il+uzmanlık, ilçe+uzmanlık, tedavi), `/klinikler/[il]/[ilce]` landing, FAQPage JSON-LD (`lib/faq.ts`: buildKlinikFaq/buildDoktorFaq/buildEczaneFaq).
- **Sitemap ağacı:** `app/sitemap.xml` (index) + `sitemap-{genel,klinikler,dis-tedavileri,hastaneler,doktorlar,eczaneler}.xml`. `lib/sitemap-data.ts`. RSS: `app/rss.xml`.
- **Canonical (Eki 2026):** `app/layout.tsx`'te canonical **yok** — oradaki ana sayfa canonical'ı, kendi canonical'ı olmayan her sayfaya (tüm eczaneler, /hastaneler, /blog…) miras kalıyordu. **Yeni sayfa eklerken `alternates.canonical` ver.**
- **İ slug tuzağı:** `"İ".toLowerCase()` → `i` + U+0307. Tüm il/ilçe URL yardımcılarında `toLowerCase()`'tan hemen sonra `.replace(/\u0307/g, '')` var. `middleware.ts` → `ilIlceYonlendir()` /klinikler|hastaneler/<il>/<ilce> içindeki kanonik olmayan biçimleri tek adımda 301'ler.
- **Birleşik nokta slug'da (Kas 2026):** `toSlug` (`lib/helpers.ts`) önce U+0307'yi siler ve â/î/û'yu harfe çevirir — eskiden tireye dönüyordu (veride "Pendi̇K" → `/klinikler/istanbul/pendi-k`, Search Console'da `/pendik` ile ikinci sayfa). Eski bozuk biçimler `lib/slug-onarim.ts` → `onarilmisSlug()` (resmî il/ilçe listesinden üretilen eşleme; testli) ile middleware'de 301'lenir: `/klinikler|hastaneler/<il>/<ilce>[/<slug>]` ve `/dis-tedavileri/<il>[/<ilce>]/<uzm>`. İlçe sayfası ve combo sayfası aynı slug'a düşen tüm yazımları `.in('ilce', …)` ile toplar, adı `gorunenAd()` (resmî yazım) verir; site haritası ilçeyi slug'a göre tekilleştirir. `/klinikler?il=&ilce=` (tip/uzmanlık yoksa) kanonik olarak `/klinikler/<il>/<ilce>`'yi gösterir. Veri düzeltmesi: `supabase/tek-seferlik/2026-11-27_ilce_yazim_duzelt.sql`.
- **Sitemap lastmod:** satırların gerçek `updated_at`'i (sütun yoksa lastmod yazılmaz, sorgu düşmez). Index'te lastmod yok. `buildSection` loc'ları tekilleştirir.
- **IndexNow (Kas 2026):** anahtar `public/<anahtar>.txt` (adı = içeriği). **Yayından sonra** `npm run indexnow -- --send`: canlı sitemap'i okur, yalnızca metni değişen/yeni/kaldırılan sayfaları Bing (ChatGPT arama, Copilot), Seznam ve Yandex'e bildirir; özetler `.indexnow-state.json`'da. Kuru çalışma: `npm run indexnow`.
- **Karşılaştırma:** `components/CompareButton.tsx` (corner variant absolute) + `CompareBar.tsx`. Kart isimlerinde float `-shim span` ile buton çakışması önlendi.

### Yorum Şikayet / Moderasyon Akışı
- **Amaç:** İşletme sahibi istenmeyen yorumu şikayet eder; **son kararı yalnızca admin verir** (gizle / kalıcı sil / reddet).
- **Migration (ŞART):** `supabase/migrations/add_yorum_moderation.sql` — `yorumlar` tablosuna `hidden bool`, `report_status text` (null|pending|resolved|dismissed), `report_reason`, `reported_by`, `reported_at`, `admin_note`.
- **Sahip tarafı:** panel **Yorum Inbox** (`app/panel/yorumlar`) — her yorum kartında `YorumSikayet.tsx` ile "Bu yorumu şikayet et" + gerekçe. Gönderim `/api/panel/report-yorum` (session + onaylı claim e-posta eşleşmesi doğrulanır, reply-yorum ile aynı desen). Şikayet edince admin'e mail. Sonuç rozetle görünür (inceleniyor/kaldırıldı/reddedildi).
- **Admin tarafı:** admin panel **Şikayetler** sekmesi (`SikayetlerTab`). Liste `/api/admin/reported-yorumlar` (service-role, entity isim çözümlemesi), aksiyonlar `/api/admin/yorum-action` (`hide`/`delete`/`dismiss`/`unhide`). Sidebar'da bekleyen şikayet sayacı (kırmızı rozet, `reportPending`).
- **Gizleme herkese yansır:** 4 detay sayfası + kart sayfası `yorumlar`'ı **JS'te `.filter(y => !y.hidden)`** ile eler (kolon yoksa `undefined` → gösterilir; migration'dan önce sayfa bozulmaz — graceful). Not: `hidden` işlemi entity'nin `rat`/`rev` sayılarını değiştirmez, yalnız yorum metnini gizler.

### Yorum Onayı — hiçbir yorum admin onayı olmadan yayınlanmaz (Eki 2026)
- **Kural:** ziyaretçinin yazdığı her yorum (profil formu `/api/yorum`, HekimKart formu, onaylı hasta bağlantısı `/api/yorum/onayli`) **önce admin onayına düşer**. Kayıt `hidden=true` + `report_status='onay-bekliyor'` ile yazılır; 4 profil sayfası + kart zaten `!hidden` süzdüğü için kimse görmez. İşletme sahibi de görmez: panel Yorumlar sekmesi, Yorum Inbox ve MCP `yorumlari_listele` → `sahibeGorunenYorumlar()`.
- **Tek kaynak `lib/yorum-onay.ts`** (client-safe): `YORUM_ONAY_BEKLIYOR | YORUM_ONAY_BELGE | YORUM_ONAY_RED`, `onayBekleyenAlanlar()`, `sahibeGorunenYorumlar()`, `gecerliYorumcuEposta()`, `YORUM_ONAY_MESAJI`. Admin bildirimi `lib/yorum-onay-sunucu.ts` → `adminOnayBildir()` (sunucu). Şikayet akışıyla (`pending/resolved/dismissed`) aynı kolon, farklı değerler — `reported-yorumlar` varsayılan listesi onay değerlerini dışarıda bırakır, `?tip=onay` onay sürecindekiler + yayındaki son 300 yorumu döner (`names` + `urls`).
- **Kimin yazdığı belli:** `author_email` zorunlu (profil formu zaten alıyordu ama göndermiyordu; HekimKart formuna alan eklendi; onaylı hastada talebin e-postası). Ziyaretçiye gösterilmez; admin kartında mailto.
- **Belge talebi:** admin "Belge iste" → `yorum-action` `request_docs`: yorumcuya e-posta (replyTo admin), `report_status='onay-belge'`, `belge_istendi_at` + `belge_notu` yoruma yazılır. **E-posta gitmezse durum değişmez** (502). "Belge alındı" → `docs_received` (`belge_alindi_at`, nota "Alındı: …" eklenir). Sonra Onayla (`approve`: `hidden=false`, `report_status=null`, sahibe "yeni yorum" maili `notify` ile) ya da Reddet (`reject`: `onay-red`, gizli kalır, kayıt durur, mail yok).
- **Migration (ŞART):** `supabase/migrations/2026-10-26_yorum_onay.sql` → `author_email`, `belge_istendi_at`, `belge_alindi_at`, `belge_notu`. Yoksa yorum **yine onay bekler** (e-postasız kaydedilir — insert `author_email` hatasında onsuz yeniden dener) ama belge isteği "kolon eksik" der. `add_yorum_moderation.sql` (hidden/report_status) canlıda çalışmış durumda; o yoksa `/api/yorum` 503 döner (fail-closed: onaysız yayın yok).
- **Admin UI:** kenar çubuğu **Talepler & Üyelik → Yorumlar** (`app/admin/YorumlarTab.tsx`, rozet = bekleyen + belge istenen). Filtreler Bekleyen / Belge istendi / Yayında / Reddedilen / Tümü + arama. Yayındaki yorumda "Yayından kaldır" (`hide`) ve "Kalıcı sil".
- **Yan etkiler:** `profil-puani-sunucu` yalnız yayındaki yorumları sayar; `/api/yorum-itiraz` gizli yoruma itiraz açmaz; ziyaretçi mesajları "yönetici onayından sonra yayınlanacak" der (`ProfilSayfasi` artık yorumu listeye iyimser eklemez).
- **Test:** sahte PostgREST + sahte Auth (`/auth/v1/user`) ile 10 adım (e-posta zorunlu, bekleyen kayıt, 403, liste ayrımı, belge alındı, onay, red). Belge isteği e-postası yerelde geçersiz Resend anahtarı yüzünden gönderilemedi (durum doğru şekilde değişmedi); canlıda denenmedi. Launch: `hekimhane-onizleme-mock-3109` (mock 3996).

### Yorum Yayınlama Kuralları + yorumların sayfaya sızmaması (Eki 2026)
- **Sayfa `/yorum-kurallari`** (`YasalSayfa`; footer Yasal sütunu + alt bant, yasal yan menü, sitemap). Metin kendi yazımımız — doktorsitesi.com örnek alındı ama **kopyalanmadı**; onların "tüm fikri haklar şirkete geçer / gayrikabili rücu tazmin" maddeleri yerine dar bir kullanım izni (ücretsiz, münhasır olmayan) ve "kanunun izin verdiği ölçüde rücu" yazıldı. Avukat kontrolü bekler.
- **Tek kaynak `lib/yorum-kurallari.ts`** (client-safe): `YORUM_KURALLARI_SURUM` (metin değişince artır — her yoruma gönderim anındaki sürüm yazılır), `YORUM_MIN_KARAKTER = 50`, `GELISTIRME_NOKTALARI` ("Sizce hangi noktalar geliştirilebilir?" — isteğe bağlı çoklu seçim, **profilde yayınlanmaz**, yalnız admin + işletme sahibi görür), `yorumGirdiHatasi()` (sunucu: `kurallar_onay === true` + min karakter), `kurallarKabulAlanlari()`.
- **Üç form aynı bileşenler** (`components/yorum/YorumKurallarOnay.tsx`): `GelistirmeSecici`, `KarakterSayaci`, `KurallarOnayKutusu` (aydınlatma = bilgi kutusu, onay değil; kurallar kutusu işaretsiz gelir, işaretlenmeden gönderilmez). Profil formu (`ProfilSayfasi` → `YorumForm`), HekimKart (`KartClient`), onaylı hasta (`/degerlendir`). Sahip tarafı gösterim `components/yorum/GelistirmeEtiketleri.tsx` (panel Yorumlar + Yorum Inbox).
- **Kayıt:** `lib/yorum-onay-sunucu.ts` → `yorumEkle()` — eksik kolon (author_email / kurallar_onay_at / kurallar_surum / gelistirme) hatasında o kolonu atıp yeniden dener; yorum yine onay bekler. **Migration:** `supabase/migrations/2026-10-26_yorum_kurallari.sql`. Admin Yorumlar kartında seçimler + "kurallar kabul edildi: tarih · sürüm".
- **Sızıntı düzeltmesi:** 4 profil sayfası + HekimKart yorumları `select('*')` ile okuyup istemci bileşenine veriyordu → yorumcunun e-postası, yönetici notu, belge notu, tam adı sayfa kaynağındaydı. Artık `herkeseAcikYorumlar()` (`lib/yorum-onay.ts`): gizlileri eler, yalnız herkese açık alanlar, ad sunucuda "Elif K." **Yeni bir yerde yorumu istemciye verirken bunu kullan.** Ölçüldü (sahte PostgREST): sayfa HTML'inde e-posta/not/tam ad 0.
- **Açık kalan:** `yorumlar` tablosunda RLS `for select using (true)` — anon anahtarla REST'ten `author_email`, gizli/onay bekleyen yorumlar okunabilir. Panel (`app/panel/page.tsx`) tarayıcıdan `select('*')` okuduğu için kapatmak panel okumasını sunucu rotasına taşımayı gerektirir.
- **Admin Yorumlar → "Yayından kaldırılan" filtresi:** yayındayken `hide` edilen yorumlar (hidden=true, onay durumu değil) artık "Tümü"de kaybolmuyor; API bunların **tamamını** ayrıca çeker (300 sınırına takılmaz). Kartta "Yeniden yayınla" (`unhide`) + "Tamamen kaldır · Kalıcı sil" (`delete`).

### İş Ortağı İçeriği — Makale Yayınlama (`/makale-yayinla`)
- **Amaç:** Klinik/firma ücretli "iş ortağı makalesi" sipariş eder; proforma e-posta ile gönderilir.
- **Sayfa:** `app/makale-yayinla/page.tsx` (Server — metadata + Supabase'den klinik/hekim sayacı) → `MakaleYayinlaClient.tsx` (`'use client'`, tüm bölümler + iki form). Bölümler: hero+istatistik, neden, nasıl çalışır, **fiyat** (`#fiyat`), makale önizleme, **sipariş** (`#siparis`), soru formu.
- **Fiyat tek noktadan:** `lib/makale-fiyat.ts` — `MAKALE_FIYAT`, `KDV_ORANI`, `PAKET_ICERIK`, `tl()`. Sayfa **ve** e-postalar buradan okur; başka yerde fiyat yazılı değil. **Tek paket, tek fiyat** — Doktor.cz'deki ek modüller (3 bağlantı, ana sayfa, öne çıkarma, bülten) pakete dahildir, ayrı satır yoktur.
- **Aylık ziyaretçi rakamı:** `page.tsx` içindeki `AYLIK_ZIYARETCI` sabiti — **placeholder**, gerçek analytics değeriyle güncellenmeli. Klinik/hekim sayaçları Supabase'den gerçek.
- **API:** `app/api/makale-talebi/route.ts` — `tip: 'siparis' | 'soru'`. Honeypot (`hp`) + IP rate-limit. **DDL yok:** kayıtlar `cekim_talepleri`'ne `isletme_turu='makale-siparis'|'makale-soru'` ile yazılır, `notlar` alanında `[MAKALE SİPARİŞİ]` / `[MAKALE SORUSU]` önekiyle detay durur → admin panelinin Çekim listesinde görünür.
- **Mailler:** admin'e sipariş/soru bildirimi + müşteriye onay (proforma 1 iş günü). `RESEND_API_KEY` yoksa sessizce atlanır, form yine çalışır.
- **Tuzak:** fiyat metinlerinde `toLocaleString` kullanma — SSR/CSR farkı hydration uyumsuzluğu yapar; `lib/makale-fiyat.ts`'teki `tl()` regex ayracı kullanılır.

### Makale Gönderim / Onay Akışı (panel → admin → blog)
- **Amaç:** İşletme sahibi panelden makale yazar → **admin onaylar** → blogda yayınlanır. Admin ayrıca kendi makalesini doğrudan yayınlar.
- **Migration (ŞART):** `supabase/migrations/add_makale_gonderim.sql` — `blog_posts`'a `status` (pending|published|rejected), `author_email`, `entity_id/type/name`, `okuma_dk`, `red_notu`, `kaynak`, `sponsorlu`, `website`. Yoksa API'ler graceful davranır (admin yazısı temel kolonlarla yazılır, panel gönderimi net hata mesajı verir).
- **İçerik biçimi:** `content` **düz metin** (HTML değil — XSS yüzeyi yok). `## ` ara başlık, `- ` madde, boş satır paragraf. Parser + slug + okuma süresi: `lib/makale-icerik.ts` (`parseGovde` → statik bloglarla aynı `BlogBlok[]`).
- **Panel:** `app/panel/MakalelerimTab.tsx` (sidebar → İçerik → Makalelerim). Onaylı claim şartı. Durum rozetleri; reddedilen yazı **editör notuyla** görünür, düzenleyip yeniden gönderilebilir. API `app/api/panel/makale/route.ts` (GET/POST/PUT/DELETE; yayındaki yazı silinemez/düzenlenemez).
- **Admin:** `app/admin/MakalelerTab.tsx` (sidebar "Makaleler", bekleyen sayısı rozetle). Filtreler bekleyen/yayında/reddedilen, satır içi önizleme, Onayla/Reddet(gerekçeli)/Yayından kaldır/Sil + "Yeni Makale" (taslak seçeneği, iş ortağı etiketi). API `app/api/admin/makale/route.ts` (GET/POST/PATCH). Onay/red yazara mail atar.
- **Blog tarafı:** `/blog` listesi DB + statik yazıları **birleştirir** (eskiden DB doluysa statikler gizleniyordu). `/blog/[slug]` statikte bulamazsa `blog_posts`'tan okur (async, `revalidate=300`), `sponsorlu` ise "İş Ortağı İçeriği" şeridi ve `website` bağlantısı gösterir.
- **Tuzak:** blog listesinde `noStore()` **şart** — Next Data Cache sabit Supabase sorgusunu süresiz cache'ler, yeni onaylanan makale görünmez ([[nextjs-datacache-filter-stale]] ile aynı tuzak).
- **Pro'ya haftada 1 ücretsiz makale (Eki 2026):** panelden makale göndermek yalnız **Pro** işletmeye açık (`premium=true`, erken üye dahil); takvim haftası (Pazartesi 00:00 TR) başına işletme başına `MAKALE_HAFTALIK_PRO` (=1). Sayılan: o hafta oluşturulan `kaynak='panel'`, `status in (pending, published)` yazı — reddedilen hakkı geri verir, bekleyen/reddedileni düzenlemek (PUT) hak harcamaz. Tek kaynak `lib/makale-hak.ts` (client-safe: `haftaBaslangici`, `makaleHakki`). Sunucu `/api/panel/makale` POST: Pro değilse 403, hak dolduysa 429; sayım okunamazsa hak **kapalı** (fail-closed). Pro olmayana panelde "Pro'yu incele / Tek makale siparişi (/makale-yayinla)" kartı. **Değişiklik:** eskiden her onaylı sahip sınırsız ve ücretsiz gönderebiliyordu.
- **Aktif işletme:** `MakalelerimTab` artık panelin Aktif İşletme'siyle çalışır (`aktifEntityId`, `key` ile yeniden kurulur); API `entity_id` alır ve yalnız kullanıcının `approved` erişimi olan işletmeyi kabul eder (yalnız asistan olduğu işletmede "sahip ya da yönetici olmalısınız" kartı — başka işletmeye sessizce geçmez). Eskiden ilk onaylı claim'e yazıyordu.
- **Kategori (yazdıkça gelen):** `app/panel/KategoriSecici.tsx` (Apple popover, Türkçe harf duyarsız, ok/Enter/Esc). Seçenekler sunucudan: `lib/makale-kategori-sunucu.ts` → blog kategorileri + hastalık rehberi `KATEGORILER` + `DOKTOR_BRANSLARI` (hastaliklar-data istemci paketine girmesin diye liste GET yanıtında gelir). Sunucu `kategoriDogrula()` ile yalnız listedekini yazar; listede yoksa/boşsa **`category=null` → kategorisiz yayın** (eski varsayılan "Diş Sağlığı" kalktı). Blog detayı kategorisizde rozet/breadcrumb göstermez.
- **Profilde "Makalelerimiz":** `lib/makale-profil.ts` → `profilMakaleleri(entityId)` (noStore, yalnız herkese açık alanlar) → 4 detay sayfası `makaleler` prop'u → `ProfilSayfasi`: Genel sekmesinde son 3 kart + "Tümü (N)", ayrıca **Makalelerimiz** sekmesi (yalnız yazı varsa). Kart `/blog/<slug>`'a gider.
- **Makale sayfası:** `components/PaylasDugmeleri.tsx` (Facebook, Instagram, X, LinkedIn, WhatsApp, bağlantı kopyala; dış betik yok). Instagram'ın web paylaşım adresi yok → telefonda sistem paylaşım menüsü, bilgisayarda bağlantı kopyalanır. Panel yazılarında yazar adı/branşı/profil bağlantısı tüm türler için `isletmeBilgisi()`'nden (eskiden yalnız doktor, "(Diş Hekimi)" sabit yazıyordu) + "Yazar" kutusu → profil.
- **Test:** sahte PostgREST + geçici önizleme sayfasıyla (silindi) kategori seçici, 3 hak durumu, profil bölümü/sekmesi, paylaşım bağlantıları ve 375px taşma denendi. Gerçek gönderim (POST) ve admin onayı canlıda denenmedi.

### Zamanlı Statik Blog Yazıları — FTR + sağlık dizileri (Eki 2026)
- **Diziler:** `lib/blog-ftr/NN-slug.ts` (14 Fizik Tedavi ve Rehabilitasyon yazısı, biçim `tip.ts`) ve `lib/blog-saglik/<slug>.ts` (67 hastalık yazısı, biçim `tip.ts`: `kategori` + `brans`). Kapaklar `public/blog/<slug>.svg` (sol üstte standart "hekimhane / SAĞLIK REHBERİ" logosu). Yazar "Hekimhane Editör". Sağlık dizisinde hekim bağlantısı `[metin](/hekim-bul)` yazılır, index bunu `/doktorlar?spec=<brans>` yapar (`brans` = `doktorlar.spec` birebir; filtre `eq`).
- **Yayın anı DB'siz:** `lib/blog-takvim.ts` (`slug → 'YYYY-MM-DDTHH:MM:SS+03:00'`). `lib/blog-data.ts` → `yayindaMi`: tam zaman damgası o an, yalnız gün ise o gün 09:00 TR. Takvimde olmayan sağlık yazısı yayınlanmaz. Dışarıya yalnız `yayindakiBlogYazilari()` / `getBlogYazi()` (tarihi gelmemiş → 404). `BLOG_YAZILARI` export'u yok — yeni kullanıcı bu fonksiyonları kullanmalı. Liste `noStore`, detay `revalidate=300`, RSS ve sitemap-genel `revalidate=3600`, /site-haritasi 12 saat gecikmeli.
- **Yeni yazı ekleme:** `lib/blog-saglik/<slug>.ts` + kapak → `node scripts/blog-dizi-uret.mjs`. Betik `blog-saglik/index.ts`'i yeniden üretir ve takvimde olmayanları **son kayıttan sonraki günlere** günde 1–3 yazı, farklı saatlerde, kategoriler karışık ekler; **mevcut kayıtlara dokunmaz** (yayınlanmış yazının saati değişmez). Elle saat düzeltmek serbest.
- **Bağlantılar:** yazılar dizideki her yazıya `/blog/<slug>` verebilir; `yayinlanmamisBaglantilariSuz` (detay sayfasında render anında) henüz yayında olmayan hedefi düz metin gösterir, yayına girince bağlantı kendiliğinden döner. `MakaleGovde` site içi `[metin](/yol)` bağlantılarını aynı sekmede açar.
- **Detay sayfası:** statik yazının `brans`'ı varsa "<Branş> uzmanı mı arıyorsunuz?" kutusu; aynı kategoriden "Diğer Yazılar".
- **Konu havuzu:** `lib/blog-konu-havuzu.ts` — sıradaki 261 hastalık başlığı (kategori, önerilen branş, öncelik 1–3, birleştirilen başlıklar `not`'ta). Sitede gösterilmez. Başka sitelerin adı/adresi blogda ve bu dosyada kullanılmaz.
- **Kapak yazının içinde (Eki 2026):** statik yazıda kapak sayfa başında değil, gövdede 2.–4. paragraftan sonra (slug'a göre sabit) gösterilir (`kapagiGovdeyeKoy`, `app/blog/[slug]/page.tsx`); panel/DB yazılarında kapak eskisi gibi üstte. JSON-LD/og görseli aynı.
- **Biçim:** `**kalın**`, `*italik*` (`components/MakaleGovde.tsx` → `renderInline`), `[metin](/blog/slug)`. Kalın içine bağlantı koyma. Satır başında `*` + boşluk liste sayılır (italik değil).
- **Doktor "Baktığınız hastalıklar" (SQL yok):** `doktorlar.conditions text[]` (zaten vardı). Panel Detaylar sekmesi, Uzmanlık Alanları'ndan SONRA `app/panel/HastalikSecici.tsx` (branşa göre öneri + arama + tüm konular + serbest yazım, en çok 30). Seçenekler `lib/hastalik-secenekleri.ts` = `lib/hastalik-yazilari.ts` (yazılmış 81 konu, **OTOMATİK**: yeni yazıdan sonra `node scripts/hastalik-secenekleri-uret.mjs`) + konu havuzu. Profilde "Baktığı Hastalıklar" chip'i yayındaki yazıya bağlanır; yazı sonunda "<konu> konusuna bakan hekimler" kutusu `conditions` kısa adıyla eşleşir (`app/blog/[slug]/page.tsx` → `konuHekimleri`). Kaydı `app/api/panel/update-entity` temizler (tekrar yok, ≤30).

### Diş Doktorlarına Özel Setler — Dijital Hekimlik dizisi (Eki 2026)
- **Ne:** diş hekimlerine yönelik 10 yazılık statik blog dizisi, kategori `Dijital Hekimlik`. Konu başlıkları Cortes (ed.) *Digital Dentistry* (Wiley, 2022) kitabının içindekiler listesinden esinlenildi; kitap metni **kullanılmadı/kopyalanmadı** — yazılar özgün, metin içi atıflı (Yazar ve ark., yıl) ve her biri `## Kaynaklar` ile biter. Kaynaklar WebSearch ile doğrulandı; kitaba metin içinde iddia atfı yok.
- **Dosyalar:** `lib/blog-dijital/<slug>.ts` (biçim `tip.ts`: `sira`, `created_at` tam zaman damgası) + kapak `public/blog/<slug>.svg` (sol üst marka satırı "DİJİTAL HEKİMLİK"). `index.ts` her yazının sonuna dizi listesi (`DIJITAL_SET_ADI`) + mesleki uyarı ekler; `brans` yok (hekim bulma kutusu çıkmaz). Takvime (`blog-takvim.ts`) bağlı değil — yayın anı dosyadaki `created_at`. Yeni bölüm: dosya + kapak + `index.ts` listesi.
- Kategori rengi `app/blog/BlogInteractive.tsx` → `categoryColors['Dijital Hekimlik']`.

### Diş Tedavileri Combo Sayfaları — 404 yerine dürüst fallback
- **Sorun:** `/dis-tedavileri/[il]/[...seg]` bölgede o hizmetle etiketli klinik yoksa 404 veriyordu. Ölçüm: 44 il × 11 uzmanlık = 484 kombinasyonun **367'si** boştu (yalnızca "Genel Diş Hekimliği" tam doluydu) — çünkü import kaynağı kliniklerin çoğuna sadece jenerik etiket veriyor.
- **İki gerçek hata düzeltildi (`lib/uzmanlik-data.ts`):**
  1. `DENTAL_SYNONYMS` genişletildi — tedavi adları ilgili uzmanlığın altına eklendi. "Zirkonyum Kaplama" etiketli klinik `/bartin/zirkonyum-kaplama`'da görünmüyordu.
  2. **`overlaps` virgül tuzağı:** `.overlaps('specs', [...])` değerleri `ov.{a,b,c}` olarak birleştirir; içinde virgül olan etiket ("Ağız, Diş ve Çene Cerrahisi") ikiye bölünüp "Ağız" gibi alakasız etiketlerle eşleşiyordu. `specFilterValues()` virgüllü değerleri çift tırnağa alır — **yeni `overlaps` çağrılarında bu fonksiyonu kullan.**
- **Fallback (veriye dokunmadan):** kapsamda etiketli klinik yoksa `genelListe=true` → (a) hizmeti **fiilen etiketlemiş en yakın klinikler** (`enYakinlar()`: önce aynı ilin diğer ilçeleri, sonra `IL_KONUM` üzerinden haversine ile en yakın iller, ilk 6; her kartın üstünde "Bursa — İstanbul'a yaklaşık 93 km" rozeti) + (b) bölgenin kendi diş klinikleri, üstte şeffaflık notu ve düzeltilmiş SSS metniyle. Başlık/description de değişir.
- **Karar:** klinik kayıtlarına doğrulanmamış hizmet etiketi **yazılmadı** — sağlık rehberinde gerçek işletme hakkında yanlış iddia olurdu. Fallback sayfaları sitemap'e de eklenmedi (aynı klinik listesi 11 başlıkta → yinelenen içerik riski); sitemap yalnızca veri destekli kombinasyonları listeler.

### Yorum JSON-LD — Review + AggregateRating tek kaynak (Eki 2026)
- **Search Console hatası:** "Multiple reviews without aggregateRating object". Sebep: 4 profil sayfası `aggregateRating`'i işletme satırındaki `rat && rev` kolonlarına, `review` dizisini ise `yorumlar` tablosuna bağlıyordu; yorum yazılınca `rat/rev` değişmediği için yorumu olan ama kolonu boş işletmelerde review var, aggregateRating yoktu → Google tüm öğeyi geçersiz sayıyordu.
- **Tek kaynak `lib/yorum-jsonld.ts`** (client-safe): `yorumJsonLd(yorumlar, maskReviewName)` → `{ aggregateRating, review }` ya da boş nesne. Puan = sayfada gösterilen gizli olmayan yorumlardan, hero'daki değerle aynı hesap (`yorumOrtalama`, eski `bayesian` buraya taşındı; ProfilSayfasi import eder). Geçersiz puanlı (1–5 dışı/null) yorum markup'a girmez; `datePublished` önce `created_at` (YYYY-MM-DD), yoksa `date` (YYYY-MM). **aggregateRating olmadan review asla yazılmaz; yorum yoksa ikisi de yok** (sayfa "Henüz değerlendirme yok" der, markup da öyle).
- Kolon `rat/rev` artık profil JSON-LD'sinde kullanılmıyor (liste kartlarında duruyor). Yeni bir profil/kart sayfasında yorum markup'ı basarken bu fonksiyonu kullan, elle Review nesnesi yazma. Düzeltme yayına çıkınca Search Console'da **Validate Fix** basılmalı.

### Sahiplenilmemiş Profil Mührü
- `components/ProfilSayfasi.tsx` — logo üzerindeki tırtıklı mühür üç durumlu: **premium** (altın ✓), **claimed** (lacivert ✓), **sahiplenilmemiş** (çelik mavi **+**, eskiden %50 opak gri).
- Sahiplenilmemişte mühür tıklanabilir (`/sahiplen?id=…&type=…`), hafif nabız animasyonu var ve üzerine gelince profesyonel davet balonu açılır.
- **Tuzak:** hero `overflow:hidden` — balon `position:fixed` ve konumu React state'ten (`sealTip`) hesaplanır; absolute konumlandırma kırpılıyordu. Yukarıda yer yoksa (`r.top < 260`) balon aşağı açılır (`hk-tip--alt`), yatayda viewport'a klemplenir.

### Stripe Ödeme Sistemi — Hekimhane-Pro (aylık 290 TL)
- **Ürün:** Stripe Product Catalog → `Hekimhane-Pro`, `prod_VA4Ez1eZ6NPoBm`, 290 TL/ay abonelik (Eki 2026; başlangıçta 150, sonra 190 idi).
- **Fiyat çözümü (`lib/stripe.ts` → `getProPriceId()`):** önce `STRIPE_PRICE_MONTHLY` env → yoksa ürünün Stripe'daki varsayılan fiyatı (API'den, modül seviyesinde cache) → son çare eski `STRIPE_PRICE_YEARLY`. **Fiyat kodda sabit değil** — Stripe'da değiştirmek yeter. UI'da görünen metin ayrı: `lib/pro-plan.ts` (`PRO_AYLIK_TL`).
- **Rotalar:** `checkout` (abonelik başlat) · `portal` (iptal/kart/fatura — Stripe Müşteri Portalı) · `subscription` (panel için durum okuma) · `webhook` (premium bayrağını yönetir).
- **Yetki:** dördü de `lib/stripe-owner.ts` → `verifyOwner()` kullanır: oturum + `claim_requests`'te `status='approved'` e-posta eşleşmesi. Stripe çağrısından **önce** çalışır, böylece anahtar yokken bile yetkisiz istek 401 alır.
- **Premium bayrağı yalnız webhook'tan değişir:** `checkout.session.completed` → `premium=true`; `customer.subscription.updated/deleted` → `active|trialing` dışında `premium=false`. İmzasız istek 400 — kimse dışarıdan premium açamaz.
- **Metadata düşerse:** abonelik olayında `entity_type/entity_id` yoksa `premium_subscriptions`'tan `stripe_subscription_id` ile bulunur (Stripe panelinden elle açılan abonelikler kaybolmasın).
- **Panel butonu üç durumlu** (`app/panel/page.tsx`): `past_due|unpaid|incomplete` → "Ödeme Sorunu · Kartı Güncelle" (portal) · `active|trialing` → "Aboneliği Yönet" (portal) · yoksa → "Pro'ya Yükselt". **Tuzak:** ödeme sorunlu abonede "Yükselt" göstermek mükerrer abonelik doğurur — bu yüzden durum `subsMap`'ten okunur, tek başına `premium` bayrağından değil.
- **`premium_subscriptions` tarayıcıya kapalı:** abone e-postası + Stripe ID'leri içerir, RLS'te politika yok (yalnız service-role). Panel durumu bu yüzden `/api/stripe/subscription` üzerinden sunucudan okur — `supabase.from('premium_subscriptions')` client'ta **çalışmaz**.
- **Stripe panelinden yapılması gerekenler:** Customer portal etkin olmalı (yoksa "Aboneliği Yönet" hata verir) + webhook endpoint'i 3 olaya abone olmalı. Detay: `SETUP.md` ADIM 9.
- **Yasal eksik:** Mesafeli Satış Sözleşmesi + İptal/İade sayfaları **yok**; Türkiye'de online tahsilat için zorunlu. `/kvkk`, `/gizlilik`, `/kullanim` bunları karşılamaz.
- **Ödeme akışı Payment Link üzerinden (Ağu 2026):** checkout rotası sahiplik + zaten-Pro kontrolünden sonra canlı Payment Link'e `client_reference_id=tip__id` + `prefilled_email` ekleyip yönlendirir (`STRIPE_PAYMENT_LINK` env ile değiştirilebilir; boş string API-session akışına döndürür). Webhook metadata yoksa `client_reference_id`'yi çözer (`tip:id` ve `tip__id`). Fiyat 290 TL/ay (`lib/pro-plan.ts`, Eki 2026; Stripe Payment Link fiyatı da 290 olmalı). **Çıplak link paylaşılmamalı** — referanssız ödemede Pro otomatik açılmaz.
- **Sosyal medya bağlantıları (Ara 2026):** tek kaynak `lib/sosyal-link.ts` (testli). `@hesap` / `hesap` / `instagram.com/hesap` → tam adres; başka site ya da `javascript:` → null (düğme çıkmaz, kayıtta 400). Kayıt (`update-entity`, `/api/kart`), profil, HekimKart ve `sameAs` buradan geçer; ham kolonu **doğrudan `href` yapma**. Panelde `SosyalOnizleme` gidilecek adresi gösterir.
- **Pro'ya kilitli alanlar (Ağu 2026):** `website`, `instagram_url/facebook_url/linkedin_url`, rezervasyon modülü (`randevu_aktif/randevu_slot_dk/randevu_bloke` + embed). Üç katman: panel UI kilidi (EditProfileTab `pro` = formData.premium; RandevuModulTab `proAktif`; ortak `ProKilit` bileşeni) + `update-entity` API'de `PRO_FIELDS` sessizce düşürülür (form tüm formData'yı gönderdiği için hata dönmek her kaydı bozar) + `/embed/randevu` premium değilse kilit HTML döner (fail-closed). `randevu_email` kilitli DEĞİL (Randevu Talepleri sekmesi ücretsiz kalır).

### Abonelik İptali & İletişim Görünürlüğü (Ağu 2026)
- **Sorun:** Pro aboneliğin iptal yolu yalnızca Genel Bakış'taki "Pro Üyeliği Yönet" butonuydu; buton Stripe portalına gidiyor, portal hata verince kullanıcı çıkmazda kalıyordu ("ayarlara giremiyorum").
- **Üç katmanlı iptal yolu:**
  1. `app/panel/page.tsx` → **Hesabım** sekmesinde "Hekimhane-Pro Üyeliği" kartı: her işletme için durum (Pro/ücretsiz/ödeme sorunu), sonraki yenileme tarihi, **"Aboneliği Yönet · İptal"** butonu + "Nasıl iptal edilir?" açıklaması. `ProfileTab` artık `approvedClaims/premiumMap/subsMap/onManage/managingId` alır.
  2. Genel Bakış butonu "Pro Üyeliği Yönet" → **"Aboneliği Yönet · İptal"** (iptal kelimesi görünür olmalı).
  3. `handleManage` başarısız olursa `iptalYolunuOner()` → kullanıcıya `/abonelik-iptali` formunu önerir (eskiden düz `alert` ile çıkmaz).
- **`/abonelik-iptali` sayfası:** panelden 3 adımda iptal anlatımı + iptal talep formu (`AbonelikIptalForm.tsx`) + iptal SSS'i. Form `/api/iletisim`'e `konu='abonelik-iptali'` ve `isletme` ile gider; admin'e "ABONELİK İPTAL TALEBİ — <işletme>" başlıklı mail (kemalonurozman@gmail.com), aboneye onay maili. Kayıt `cekim_talepleri`'ne `isletme_turu='abonelik-iptali'` ile düşer — **DDL yok.**
- **Footer:** marka sütununda ayrı **İletişim** bloğu (info@hekimhane.com.tr + iletişim formu + Pro abonelik iptali); "Abonelik İptali" hem Şirket hem Yasal listesinde. Ödeme alan sitede iptal yolunun görünür olması yasal gereklilik.
- **Randevu Takvimi işletme seçici:** `<select>` yerine `IsletmeSecici` — her işletme ismiyle listelenir, **Pro / Takvim açık / Takvim kapalı / Ücretsiz** rozetleri ve "Yönetiliyor" işaretiyle. Durumlar tablo başına tek `.in('id', ids)` sorgusuyla topluca çekilir. İşletme değişince `proAktif` **null'a çekilir** (yoksa bir an önceki işletmenin kilit/açık ekranı görünüyordu).
- **Not:** Stripe portalı, `STRIPE_SECRET_KEY` Vercel'de geçersizse "Stripe anahtarı geçersiz" döner — bu env sorunudur, koddan çözülmez; iptal formu bu durumda yedek yoldur.

### MCP Sunucusu — Yapay Zeka Asistanından Yönetim (Eyl 2026)
- **Uç nokta:** `app/api/mcp/route.ts` — Streamable HTTP, JSON yanıt, oturumsuz (GET 405). Yöntemler: `initialize`, `ping`, `tools/list`, `tools/call`; bildirimler 202. Kimlik `Authorization: Bearer hkm_…` veya header desteklemeyen istemciler için `?key=`. Anahtar başına dakikada 120 istek. **Erişim Pro'ya bağlı** (hesapta ≥1 premium işletme; her `tools/call`'da kontrol).
- **Araç kataloğu tek kaynak:** `lib/mcp/araclar.ts` (`ARACLAR` + kurulum kodları `kurulumKodu/ISTEMCI_BILGI`). `tools/list`, `/mcp` rehber sayfası ve panel sekmesi buradan okur — araç eklerken dokümantasyon ayrıca güncellenmez. Bu dosyaya sunucu import'u koyma (sayfalarda da kullanılıyor).
- **Yazma araçları panel rotalarını SÜREÇ İÇİNDE çağırır** (`lib/mcp/sunucu.ts` → `rota()`): randevu-talepleri, randevu-ekle, reply-yorum, hasta-mail, update-entity. Sahiplik, Pro kilidi, çakışma, hastaya giden erteleme/iptal mailleri panelle birebir aynı — **iş kuralını MCP'ye kopyalama**. Rotalar oturumu `lib/panel-oturum.ts` → `panelOturum()` ile çözer: çerez **veya** imzalı iç başlık (`x-hk-mcp-email/ts/sig`, HMAC-SHA256, 60 sn; başlık var ama imza geçersizse çereze düşülmez). Yeni bir rotayı MCP'ye açarken o rotadaki `dogrulanmisOturum(request)` çağrısını `panelOturum(request)` ile değiştir (çerez dalı aynı `getUser()` doğrulamasını kullanır).
- **Anahtarlar DDL'siz:** `lib/mcp/anahtar.ts` — SHA-256 özetleri Supabase Auth `app_metadata.mcp_anahtarlari`'nda (kullanıcı değiştiremez). Biçim `hkm_<uuid-tiresiz>_<48hex>` → uuid ile tek `getUserById`. Açık anahtar yalnız üretimde bir kez döner. Panel API: `app/api/panel/mcp-anahtar` (GET/POST/DELETE, max 5, üretim Pro şartlı). `app_metadata` güncellerken **mevcut alanları yay** (`...user.app_metadata`) — provider bilgisi silinmesin.
- **İşletmeye özel anahtar (Eyl 2026):** anahtar kaydında opsiyonel `isletme_id/isletme_ad`. Panelde birden çok işletme varsa anahtar varsayılan olarak sidebar'daki **Aktif İşletme**'ye özel oluşturulur ("Tüm işletmelerime erişsin" kutusu ile genişletilir); listede her anahtarın üstünde işletme rozeti. Eski/kapsamsız anahtar = tüm işletmeler. `anahtarDogrula` → `kapsam`; `aracCalistir(..., kapsam)` işletme listesini süzer. **Tuzak:** panel rotaları hesabın TÜM işletmelerine yetki verir — kimlikle çalışan araçlarda (`randevu_guncelle`, `hastaya_eposta_gonder`, `yoruma_yanit_ver`) kaydın `entity_id`'si `kapsamda()` ile ayrıca doğrulanır. Yeni kimlik-tabanlı araç eklerken bu kontrolü unutma.
- **Takvim slot kuralı tek kaynak:** `lib/takvim-slot.ts` → `gunSlotlari()`; panelin iki `gunSaatleri`'si ve MCP `takvim_durumu`/`randevu_ekle` bunu kullanır.
- **UI:** panel Hesap → **MCP Bağlantısı** (`app/panel/McpTab.tsx`: anahtar oluştur/iptal, istemciye göre hazır kod, araç listesi) + herkese açık **`/mcp`** rehberi (MCP nedir, 3 adım, araçlar, nerelerde, örnek senaryolar, kurulum, güvenlik/KVKK, SSS). Footer + sitemap + /pro kartı bağlantılı.
- **Test notu:** yazma araçlarını test ederken hastası e-postasız kayıt kullan (erteleme/iptal maili gitmesin) ve test kayıtlarını service-role ile sil.

### Panel — Global Aktif İşletme Seçici (Eyl 2026)
- **Amaç:** bir e-postaya birden çok onaylı işletme bağlıysa her sekmede ayrı ayrı seçmek yerine sidebar'daki **"Aktif İşletme"** seçicisi (Genel Bakış'ın üstü) belirler; tüm sekmeler o işletmeyle açılır. Tek işletmede seçici gizli.
- **State:** `PanelPage` → `aktifId` (claim.id, `localStorage['hk_panel_aktif']`'te kalıcı) → `aktifClaim` (kayıtlı seçim artık onaylı değilse ilk işletmeye düşer). Genel Bakış "Düzenle" de `aktifSec()` çağırır.
- **Sekmeler:** `RandevuTalepleriTab`, `YorumlarTab` (`aktifEntityId` → başlangıç filtresi; "Tümü" hâlâ seçilebilir), `RandevuModulTab` (başlangıç `idx`), `HastalarTab` (başlangıç `calEntity`), `HekimKartTab` (`aktifClaimId` → doğrudan o kart, "geri" ile diğerleri), `EditProfileTab` (`selectedClaim = editListe ? null : aktifClaim`). Bu sekmeler `key={... + aktifKey}` ile render edilir — **işletme değişince yeniden kurulur**, iç seçimleri senkronlamak için ayrıca effect yazma.
- Mobil üst bar birden çok işletmede aktif işletme adını gösterir.
- **Kenar çubuğu teması (Eyl 2026):** varsayılan **açık/beyaz** (`sbLight=true`); yalnız `localStorage['hk_panel_theme']==='dark'` ise gece modu. Sağ alttaki ay/güneş düğmesi geçiş yapar ve tercihi yazar. (Eskiden varsayılan geceydi ve 'light' aranıyordu — tersine çevrildi; hiç tercih yapmamış kullanıcılar artık beyaz açar, geceyi seçmiş olanlar korunur.)
- **Genel Bakış — onaylı işletme satırı:** isim sütunu `flex:1 1 200px; min-width:0` (uzun isim alt satıra iner), işlem düğmeleri `flex-wrap:nowrap` + `flex-shrink:0` ile **tek satırda sağa yaslı** (düğmelerde `white-space:nowrap`). 980px altında satır dikey yığılır; o media query'de `.panel-approved-name { flex:none }` **şart** — yoksa `flex-grow` dikey eksende çalışıp isim ile düğmeler arasında dev boşluk bırakır.
- **Randevu Talepleri — Liste / Takvim:** `talepKarti(t)` tek kart fonksiyonu; liste ve takvimdeki ayrıntı penceresi aynı kartı (Arandı/Ertele/Mail/İptal/not) kullanır — kartı iki yerde yazma. `takvimGorunumu()`: bugün en solda 7 gün (‹ › 7'şer kaydırır), satırlar = kapsamdaki işletmelerin `gunSlotlari` birleşimi + saat dışı randevular, iptaller gizli, `randevu_slot`'suz talepler "Saati belirlenmemiş" kutusunda. **İşletme filtresi `entity_id` ile** (eskiden `entity_name` karşılaştırıyordu; global seçici kimlik verdiği için liste boş açılıyordu).
- **Hastalarım — işletme bazlı:** hastalar `entity_id|tel` ile gruplanır (notlar/işlemler/dosyalar zaten böyle anahtarlı); "Tüm hastalar" + işletme chipleri, varsayılan aktif işletme. **`/api/panel/hasta-sil` `entityId` alır** → silme yalnız o işletmeyle sınırlı (verilmezse eski davranış: tüm işletmeler). Haftalık takvim de bugünden başlar.

### Panel Mobil & Randevu Çöp Kutusu (Eyl 2026)
- **iOS yakınlaşma:** iPhone Safari, yazı tipi 16px'ten küçük bir input'a odaklanınca sayfayı büyütür ve geri küçültmez — davet/aktivasyon sonrası panel "zoomlu" açılıyordu. `app/globals.css` sonunda `@media (max-width: 820px)` içinde `input/select/textarea { font-size: 16px !important }` (ölçüler inline style ile verildiği için `!important` **şart**; checkbox/radio hariç). Masaüstü tasarımı değişmez.
- **Mobil üst bar:** üç çizgi düğmesi artık etiketli — kapalıyken "Profil & Ayarlar", açıkken "Kapat" (`aria-label` de değişir). Menünün profil/hesap ayarlarını açtığı yazıyla belli olmalı.
- **Randevu talebi çöp kutusu:** `status='silindi'` (DDL yok, `VALID_STATUS`'a eklendi). Kart üzerindeki **Sil** düğmesi talebi oraya taşır (**hastaya bildirim gitmez** — bildirim yalnız "İptal et"te), "Silinenler" sekmesinde **Geri al** (→ `iptal`) ve **Kalıcı olarak sil** vardır. Kalıcı silme `DELETE /api/panel/randevu-talepleri`, yalnız `status='silindi'` kayıtlarda çalışır (409 ile korur). "Tümü" filtresi ve takvim silinenleri göstermez; erteleme çakışma kontrolü de onları saymaz.

### Randevu Bildirimi — Pro'da 2 adres (Eyl 2026)
- **DDL yok:** `randevu_email` tek metin kolon; birden çok adres **virgülle** saklanır (`a@x.com, b@y.com`). Tek adresli eski kayıtlar aynen çalışır.
- **Tek kaynak `lib/randevu-email.ts`:** `epostaListesi()` (böl/küçült/doğrula/tekilleştir), `epostaListesiYaz()`, `gecerliEposta()`, `RANDEVU_EMAIL_MAX_PRO = 2`. Sunucu import'u koyma (panel de kullanıyor).
- **Sınır sunucuda:** `update-entity` `randevu_email`'i normalize eder — premium ise en fazla 2, değilse 1. **Hata dönmez, sessizce kırpar**: profil formu her kayıtta mevcut değeri de gönderir, Pro'su biten işletmenin iki adresi yüzünden profil kaydı bozulmasın. Panel kendi doğrulamasını (geçersiz/aynı adres) ayrıca yapar.
- **Gönderim:** `lib/entity-link.ts` → `randevuEmailler: string[]` (+ geriye uyum için ilk adres `randevuEmail`); `randevu-talebi` sahip bildirimini listedeki **tüm** adreslere gönderir (admin adresi hariç — admin zaten ayrıca alıyor), admin mailinde iki adres de listelenir.
- Randevu Takvimi sekmesi zaten Pro'ya kilitli; "Farklı adres" seçilince 1. adres + 2. adres (isteğe bağlı) alanları çıkar.

### İşletme Yöneticileri — davetle erişim (Eyl 2026)
- **Model (DDL yok):** yönetici = `claim_requests`'te `status='approved'` bir satır, `role` alanı `[yönetici] Davet eden: <sahip>` ile başlar (`lib/yonetici.ts` → `YONETICI_ONEK`, `yoneticiMi`, `davetEden`, `sahipEpostasi`). Erişim her yerde onaylı claim eşleşmesi olduğu için panel sekmeleri, randevu/hasta/yorum API'leri ve MCP yönetici için **kendiliğinden** çalışır. `role` serbest metin olduğundan önek köşeli parantezli — form metinleriyle çakışmaz.
- **Sahibe özel (yönetici yapamaz):** yönetici ekleme/kaldırma (`/api/panel/yonetici` sahip kontrolü), Pro abonelik başlatma/yönetme/iptal (`lib/stripe-owner.ts` `verifyOwner` + checkout — tüm erişim kayıtları yöneticiyse 403), sahipliği bırakma (`release-claim`: yönetici için yalnız kendi kaydını siler, işletmenin `claimed/premium`'una dokunmaz).
- **API `/api/panel/yonetici`** (`panelOturum`): GET sahip olunan işletmeler + yöneticileri (durum) + yönetici olunan işletmeler; POST `{entity_id,email,ad}` — işletme başına en fazla 10, sahip başına saatte 20 davet; `createUser` başarılıysa hesap yoktu → `account_activations` token + "hesabını oluştur" daveti (mevcut `/hesap-aktivasyon` akışı), hesap varsa "yönetici olarak eklendiniz" bildirimi; DELETE `{id}` yalnız sahip.
- **Durum hesabı:** "davet bekliyor" = yönetici kaydından SONRA oluşturulmuş, kullanılmamış aktivasyon + kullanıcı hiç giriş yapmamış (`getUserById.last_sign_in_at`). **Tuzak:** e-postanın herhangi bir kullanılmamış aktivasyonuna bakmak yanlış — eski sahiplenme onayından kalan bağlantı, hesabı olan kişiyi "bekliyor" gösteriyordu.
- **Bildirim adresleri sahibi tercih eder:** randevu bildirimi (`randevu-talebi`) ve admin abonelik iptal maili (`premium-action`) `sahipEpostasi()` ile önce sahibi, yoksa herhangi bir onaylı erişimi seçer (eskiden `.limit(1)` rastgele bir yöneticiye gidebilirdi).
- **UI:** Hesabım → **Hesap Yöneticileri** kartı (`YoneticilerKarti`: işletme başına liste, Aktif/Davet bekliyor rozeti, Kaldır, e-posta+ad ile ekleme; "yönetici olarak eriştiğiniz işletmeler"). Yönetici satırlarında ödeme butonları yerine **YÖNETİCİ** rozeti; Genel Bakış'ta "Yöneticilikten Ayrıl"; sidebar Aktif İşletme altında YÖNETİCİ etiketi. Admin Talepler listesinde yönetici kayıtları `[yönetici] …` rolüyle görünür.

### İşletme Asistanları — yetki bazlı sınırlı erişim (Eyl 2026)
- **Model (DDL yok):** asistan = `claim_requests`'te **`status='asistan'`** satır; `role` = `[asistan] Davet eden: <e-posta> | yetkiler: randevu,hastalar,...`. **Bilerek `approved` değil:** sistemdeki tüm yetki kontrolleri `status='approved'` aradığı için asistan varsayılan olarak **hiçbir yere erişemez (fail-closed)**. Yöneticiden farkı bu — yönetici `approved` olduğu için her yere kendiliğinden erişir.
- **Tek kaynak `lib/asistan.ts`** (client-safe): `ASISTAN_YETKILERI` (randevu · hastalar · randevu_ekle · yorumlar; `randevu_ekle` → `hastalar` gerektirir), `yetkileriDuzenle()` (geçersizleri atar, bağımlılığı ekler), `asistanRolu()`, `asistanYetkileri(role)` (bozuk rol → `[]`), `ASISTAN_YAPAMAZ`.
- **Sunucu `lib/erisim.ts` → `yetkiliEntityIdleri(admin, email, yetkiler)`:** onaylı erişim + role'de verilen yetkilerden biri olan asistan işletmeleri. Rotalardaki eski `ownedEntityIds()` gövdesi bununla değiştirildi:
  - `randevu-talepleri` GET → `randevu|hastalar` (Hastalarım listesi talepten türer); POST/DELETE → yalnız `randevu`
  - `randevu-ekle` → `randevu_ekle` · `hasta-notu/islem/dosya` → `hastalar` · `hasta-mail` → `randevu|hastalar` · `reply-yorum` → `yorumlar`
  - `update-entity` → onaylı değilse `randevu_ekle` asistanı **yalnız `randevu_bloke`** yazabilir (profil/fiyat/iletişim/randevu_email asla). Önce tam erişim ayrıca aranır — `.single()` iki onaylı satırı olan sahipte null döndüğü için gerçek sahip asistan kısıtına düşmesin.
  - **Kapalı kalanlar (bilerek):** `hasta-sil`, `report-yorum`, `release-claim`, `makale`, Stripe, MCP, yönetici API'si.
  - **Yeni bir rotayı asistana açarken** yalnız o rotada doğru yetkiyle `yetkiliEntityIdleri` çağır; `status='approved'` sorgularını genişletme.
- **API `/api/panel/asistan`** (`panelOturum`): GET (tam erişimli işletmeler + asistanları, durum hesabı yöneticiyle aynı; + kullanıcının asistan olduğu işletmeler), POST (tam erişimli kişi = sahip **veya yönetici** ekler; en az 1 yetki; işletme başına 10; saatte 20 davet; hesap yoksa aktivasyon daveti, varsa bilgilendirme — mailde yetki listesi), PATCH (yetki değiştir; asistan kendi yetkisini yükseltemez), DELETE (tam erişimli kişi ya da asistanın kendisi).
- **Panel:** Hesap → **Ekip** sekmesi (Kas 2026'ya kadar adı "Asistanlar"di; "Dijital Asistanlar"la karışmasın diye değişti) (`app/panel/AsistanlarTab.tsx`: yetki rehberi + "asistan hiçbir zaman" listesi, onay kutulu yetki kartları, satır içi yetki düzenleme, Aktif/Davet bekliyor, Kaldır). `PanelPage` → `yetkiliListe(yetki)` ile Randevu Talepleri/Hastalarım/Yorumlar sekmelerine asistan işletmeleri eklenir; **yalnız asistan** kullanıcıda kenar çubuğu yetkili sekmelere + Genel Bakış + Hesabım'a iner, Genel Bakış **"Asistan olarak eriştiğiniz işletmeler"** kartını (`AsistanErisimKarti`: alanlar + sekmeye git) gösterir. Aktif İşletme'de ASİSTAN etiketi; Profil Düzenle/HekimKart asistan işletmesiyle açılmaz. Hastalarım: `takvimIds` dışında takvim salt okunur (bilgi bandı), `tamIds` dışında "Hastayı sil" gizli. Başvurularım/sayaçlar asistan satırlarını saymaz (`basvurular`).
- **Test:** imzalı iç başlıkla 20 senaryo (yetki yok/var, alan kısıtı, yükseltme denemesi, sahip PATCH/DELETE, ayrılma) — test satırı service-role ile eklenip silindi; POST davet akışı gerçek mail/hesap oluşturduğu için test edilmedi.

### Ana Sayfa Arama — tüm işletmeler (Eki 2026)
- Hero arama kutusu artık `scope=dental` **göndermez**: klinik + hekim + hastane + eczane birlikte gelir. `scope=dental` API'de duruyor (eski davranış).
- **Renk = tür** (`HeroAnimated.tsx` → `GRUPLAR_CONFIG`): Klinik lacivert, Hekim turkuaz, Hastane kırmızı (`#B42318`), Eczane yeşil (`#067647`). Grup başlığı, satırın sol çizgisi ve sağdaki tür etiketi aynı ton. Metin türü söylüyorsa ("… eczanesi") o grup en üste çıkar; "Tüm sonuçlar" en üstteki türün listesine gider.
- `/api/search`: her kelime **kelime başından** ve VE ile eşleşir ("tepe" → Sancaktepe gelmez). İl/ilçe kelimeleri konum filtresi olur; eczane/klinik/hastanede addaki "(Ankara Keçiören)" yazımı da sayılır (eczanelerin çoğunda `ilce` boş). `%(w%` deseni **çift tırnakta** — tırnaksız `(` PostgREST `or()` gruplamasını bozar.
- Eczane bağlantısı `/eczaneler/<slug>` (eskiden var olmayan `/eczaneler/il/ilce/slug`'a gidiyordu).
- **Hastalıkla arama (Eki 2026):** hekimin "Baktığı hastalıklar"ı (`doktorlar.conditions`) aramaya girer — "lipödem ankara", "bel ağ", "fil hasta". Tek kaynak `lib/hastalik-arama.ts` → `hastalikEslesenHekimler(metin, {il, ilce})`: conditions'ı dolu, yayında olan hekimler küçük bir indekste (`unstable_cache` 10 dk, etiket `facets` → panel kaydı tazeler); aranan kelimelerin **hepsi aynı hastalık adında kelime başından** geçmeli, il/ilçe kelimeleri hekimin il/ilçesine uygulanır. text[] üzerinde PostgREST'te kelime başı ilike olmadığı için eşleşme JS'te (DDL yok). Kullananlar: `/api/search` (ad/branş eşleşmelerinden sonra eklenir, alt satır "Baktığı: Lipödem · …" ile başlar) ve `/doktorlar?q=` (eşleşen kimlikler `.or()`'a `id.in.(…)` olarak eklenir; harita sorgusu da). Ana sayfa **Şehir alanı artık canlı aramaya da gider** (`il`/`ilce` parametreleri; konum değişince arama yenilenir); "Hekim bul" canlı sonuçta klinik yok ama hekim varsa `/doktorlar`'a gider, "Tüm sonuçlar" il/ilçeyi taşır. Rehber yazısı olmayan serbest etiketler (MBST vb.) de aranır.

### Ana Sayfa Hero — Açık, Sade (Eyl 2026)
- **Kas 2026 — hero'nun başı koyu vitrin:** logo + dönen başlıklar kalktı; sayfanın en üstünde `SekmeliVitrin hero` (sayfanın **tek h1**'i vitrinin başlığı; SSR'da ilk sekme "Size yakın kliniği birkaç saniyede bulun"). `HeroAnimated` artık yalnız vitrinin hemen altındaki açık bant: arama kutusu + tedavi çipleri + "Kliniğinizi ekleyin" şeridi + sayaçlar (panel dolgusu 40/32px, telefonda 20/14px). Kullanıcı kararı: arama vitrinin altında; telefonda vitrin ~770px olduğundan arama ilk ekranda görünmez, masaüstünde (1440×900) görünür. Ayrıntı: "Vitrin Dili" → SekmeliVitrin.
- `components/HeroAnimated.tsx`: koyu lacivert gradyan + **partikül/yıldız canvas'ı + fare gradyanı kaldırıldı** (ölü kod bırakılmadı). Zemin `#FBFBFD` + tepede hafif mavi radyal tint, altta `#E5E5EA` hairline (sonraki beyaz "Premium" bölümüyle sınır). Başlık lacivert `#1B3A69`, ikinci satır `#4A6A9A` (tek renk ailesi, altın metin yok), etiket lacivert tint. Arama kutusu beyaz + `#D9DCE3` kenarlık; **Ara** ve **Diş Hekimlerini Listele** düğmeleri düz lacivert (altın gradyan/parlama yok). Çipler beyaz hairline. Sayaçlar lacivert, tabular-nums.
- `HeroKonumSecici.tsx` + `globals.css .hero-konum-*` aynı palete çekildi. Altın (`--gold`) ana sayfada yalnız navbar CTA'sında kaldı.
- Hero `<style>` `dangerouslySetInnerHTML` ile — içinde `>` var (hidrasyon tuzağı), metin çocuğuna çevirme.
- **Konum seçici (Eki 2026):** `HeroAnimated.tsx` → `KonumSecici` (tarayıcı `datalist`'i yerine özel açılır liste). `konumOnerileri(girdi)`: boşsa 81 il; metin bir ile **tam** eşitse "İl (Tüm il)" + o ilin ilçeleri (**Merkez başta** — `merkezOnce`); aksi hâlde önce eşleşen iller (başlayan > içeren, 8), sonra ilçeler (başlayan > içeren > Merkez > alfabetik, 12; "İlçe · İl" biçiminde). İl seçilince liste kapanmaz, ilçeleri gösterir; ilçe seçilince değer `"İlçe, İl"` olur. `konumCoz` virgüllü biçimi **önce** çözer (çok kelimeli ilçe adı boşluktan bölünmesin). Klavye: ok tuşları/Enter/Esc; `role=combobox/listbox`. Stil `.hk-konum-dd*` hero `<style>` bloğunda — **Apple popover**: %96 beyaz + backdrop blur, `::before` ok ucu, iOS grup başlıkları (11px/500/uppercase), satırlar 15px/400 ince, satır arası 0.5px iç ayraç, seçimde hafif lacivert tint (düz dolgu değil), il satırında › (ilçelere iner). Eşleşme yokken "Sonuç yok" boş durumu. Mobilde alan tam genişlik, liste 300px, ok ucu solda.
- **Arama çubuğu odak görünümü:** `.hk-hero-arama input:focus-visible { outline:none }` ve `.hk-hero-arama .hk-search__field:focus-within { box-shadow:none }` — tasarım sistemindeki iki iç içe odak dikdörtgeni (input outline + alan halkası) hero'da kapalı; odak tüm çubuğun kenarlığında (`:focus-within { border-color }`) belli olur. **Her iki alan tamamen tıklanabilir:** sarmalayıcı `onClick` → input `focus()` (`button, a` hedefleri hariç — açılır listedeki satır/temizle düğmeleri odakla yeniden açılmasın).
- **Profil kenar çubuğu (Eki 2026):** "İletişim & Konum" kartı **kaldırıldı** (tel/adres/yol tarifi/web zaten hero'da). **Online Randevu widget'ı en üstte.** Hero'da olmayan bilgiler (çalışma saatleri + sosyal bağlantılar) randevunun altında küçük "Çalışma Saatleri" kartında, yalnız veri varsa.
- **"360° Tur" sekmesi → "Fotoğraflar"** (`fa-images`, YENİ rozeti kalktı): içerik = `fotoGalerisi()` (galeri, Genel ile ortak fonksiyon — `sc/scHd/scBody`'den hemen sonra tanımlı) + altında 360° sanal tur bölümü (boş durumu dahil). Genel sekmesi galeriyi göstermeye devam eder.

### Marka Kimliği v1 — Logo, İkon Seti, Arama Çubuğu (Eki 2026)
- **Kaynak:** Claude Design teslimi "Healthcare identity system" (`Hekimhane Logo.dc.html`, `hk-icons.js`, `Hekimhane Mockups.dc.html`). Zip repoda **tutulmaz** (untracked).
- **Logo ("Akışkan H"):** `components/Logo.tsx` — `HK_LOGO` (48 ızgara: left/right sütun, band = altın dalga, gap = 1.6 birimlik boşluk çizgisi), `HK_RENK` (navy `#12294D`, gold `#C9A04A`, gold300 `#DEC283`). `LogoMark` şeffaf zeminli sembol; boşluk **SVG mask** ile gerçek boşluk (`useId` ile benzersiz id) → cam navbar ve lacivert footer'da doğru. `dark` → beyaz sütun + Altın 300. `Logo` = sembol + "hekimhane" (**Manrope 700, −0.035em**; `--font-manrope` yalnız logoda, `app/layout.tsx`). `.com.tr` eki kalktı; `tld` artık alt satırda aralıklı "hekimhane.com.tr" (varsayılan kapalı). `ToothGlyph` dental yer tutucu olarak duruyor.
- **Mask kullanılamayan yerler** (zemin rengi bilinir, boşluk zemin rengiyle çizilir): `app/icon.svg`, `app/opengraph-image.tsx` (satori), `lib/hekimkart.ts` → `rozetHtml` (`ROZET_LOGO`; yollar orada **tekrar** — logo değişirse üçünü de güncelle).
- **Favicon/app ikonu (düz):** lacivert zemin + beyaz sütun + Altın 300 dalga. `app/favicon.ico` (16/32/48), `app/apple-icon.png` (180, tam kare — iOS kendi maskeler), `public/web-app-manifest-192/512.png`. Rasterleştirici yok (sharp/rsvg yok) → PIL ile bezier düzleştirip çizildi; yeniden üretmek gerekirse aynı yöntem.
- **İkon seti:** `lib/hk-icons.ts` (**üretilmiş**, 57 ikon: gezinme, uzmanlık, kurum, platform, durum; 24 ızgara, 1.5px çizgi) + `components/HkIcon.tsx` (hook yok → server/client ortak). Props: `name`, `size`, `color` (taban), `accent` (altın detay; `false` = tek renk), `active` (dolgulu varyant), `bg`. Durum ikonları (`success/warning/info/open-now/closed`) kendi ton rengini kullanır. **Yeni ikon gereken yerde Font Awesome yerine bunu kullan.** Hareketli sürümü aşağıda.
- **Hero arama çubuğu** (`components/HeroAnimated.tsx`, `.hk-hero-arama*`): beyaz kart, 18px köşe, kenarlık yok + yumuşak gölge; iki alan **etiket + girdi** ("Ne arıyorsunuz?" / "Şehir"), 22px `HkIcon` (search, location-pin), ince dikey ayraç (`::before`), lacivert **"Hekim bul"** düğmesi (12px köşe, min 56px). Alan `<label>` olduğu için tamamı tıklanır; odakta alan zemini `#F6F8FB` olur (çerçeve yok). Tasarım sistemi `.hk-search` sınıfları hero'da artık **kullanılmıyor**. Tedavi çipleri beyaz hap + diş ikonu. Konum listesindeki il/ilçe ikonları da setten (`city`, `location-pin`).
- **Hareket (Eki 2026):** `lib/hk-icons.ts` artık hareket verisini de taşır (`HK_HAREKET`, `HK_BEKLEME`, parça `tag`'leri, ikon başına `hover/idle/origin/shine`). Üretici: tasarımdaki `hk-icons.js` node `vm` ile okunup TS'e dökülür — dosyayı elle düzenleme.
  - `components/HkIconAnim.tsx` (`'use client'`, WAAPI): üzerine gelince oynar — tetikleyici en yakın `a, button, [data-hk-hover]` atası (`hoverTarget` ile değişir), yoksa ikonun kendisi; `playOnView` + `delay` ile görünür olunca bir kez; `idle` döngüsü tanımlı ikonlarda (konum iğnesi, nöbetçi eczane, şimdi açık) sürekli. Statik gereken yerde (server, liste satırı) `HkIcon` kullan.
  - `components/HkLogoAnim.tsx`: hareketli logo (sütunlar yükselir → dalga akar → kıvılcım → yazı). `autoplay` iken görünür olana dek **opacity 0** (1,5 sn yedek zamanlayıcı); `autoplay={false}` → sabit durur. **Üzerine gelince yeniden oynamaz** (`hover` varsayılan kapalı, Kas 2026 kullanıcı isteği; navbar logosu açılışta bir kez oynar). Boşluk maskesi açılma maskesinin içinde → boşluk dalgayla birlikte açılır. Aynı dosyada `HkSpinner` (yükleme göstergesi).
  - **Kullanıldığı yerler:** hero arama ikonları + arama sırasında `HkSpinner`; tedavi çipleri (sırayla oynar); navbar logosu (sayfa açılınca bir kez) ve footer logosu (görününce); ana sayfa kategori kartları ve "Şehre göre" başlığı; 4 liste sayfasının başlığında beyaz ikon kutusu (`.listing-ikon`, `ListingLayout` `icon` prop'u yeniden çiziliyor).
  - "Hareketi azalt" tercihinde hiçbir şey oynamaz. Kök `app/loading.tsx` **bilerek eklenmedi** (tüm sayfaları akışa alır, 404 durum kodlarını etkiler).
- **Hero dönen başlık (Eki 2026) — kaldırıldı (Kas 2026):** `HeroAnimated`'daki `basliklar` + nokta/süre çubuğu + hero logosu yerine koyu sekmeli vitrin geldi (bkz. "Ana Sayfa Hero"). Hekimlere dönük cümleler artık vitrinin kanal sekmelerinde.
- **Bilinçli dışarıda:** site genelindeki `--brand #1a335e` tokenı logodaki `#12294D`'ye çekilmedi; profil, panel ve diğer iç sayfalardaki Font Awesome ikonları değiştirilmedi.

### Klinik Profili — Telefon Gizleme, Hakkında, Fotoğraf Kaydırma (Eki 2026)
- **Telefon numarası sitede hiçbir yerde açıkta yazmaz (Eki 2026, tüm türler):** tek kaynak `components/AraDugmesi.tsx` (`'use client'`) — `tel:` bağlantısı; basınca arar **ve** etiket numaraya döner (masaüstünde numarayı görmenin yolu bu). `goster` biçimi, `children(metin, acik)` özel iç düzen, `durdur` kart tıklamasını keser. Kullanıldığı yerler: `ProfilSayfasi` (`telGizle = !telAcik`, hero + konum sekmesi + `MhrsDugmeleri` "Hastaneyi Ara"; eczane bilgi tablosundaki Telefon satırı kaldırıldı), `EczaneCard`, karşılaştırma tablosu, `/yakin-eczane`, `/bobath-terapistleri/[il]`, HekimKart (`KartClient` düğmesi; **afişteki numara satırı kaldırıldı** — karekod karta götürür), yapay zekâ sohbeti (`HekimhaneAI` 📞 token'ı). `ListMap` balonu her zaman "Telefonla ara" (`telGizli` prop'u kalktı). `KlinikCard`/`DoktorCard`/`HastaneCard` zaten numarasız etiket gösteriyordu. SSS (`lib/faq.ts`) numarayı yazmaz, "Ara" düğmesine yönlendirir. **Yeni bir yerde telefon gösterirken numarayı metin olarak basma, `AraDugmesi` kullan.** **Bilerek duran:** `LocalBusiness` JSON-LD `telephone` (SEO) ve RSC verisinde numara (düğmenin açılması için gerekli). Form alanları ve e-postalar (hastanın kendi numarası) kapsam dışı.
- **Eczanelerde cep numarası yok (Eki 2026):** `eczaneler.tel` cep numarası olan 1.871 kayıt (hiçbiri sahiplenilmemiş, tek numaralı) `null`'a çekildi — import kaynağı eczacıların kişisel numaralarını yazmıştı. Yedek yalnız yerelde: `.yedek/eczane-cep-numaralari-2026-10-18.json` (git dışı). Aktepe Eczanesi (e3282) sahibinin talebiyle tümüyle silindi, yedeği tutulmadı. Yeni eczane importunda 5xx ile başlayan numaraları yazma.
- **"Klinik Bilgileri" kartı klinikte kaldırıldı** (tür/şehir/ilçe/telefon zaten hero'da). Yerinde `klinikHakkinda()`: `bio` paragrafları + öne çıkanlar (hizmet süresi = `deneyim_baslangic`, online randevu, acil, 7/24). Hiçbiri yoksa bölüm çıkmaz. **Doktor Bilgileri** kartında şehir/ilçe/telefon satırları kalktı (hero'da var); yalnız deneyim, seans ücreti, e-posta gösterilir ve hiçbiri yoksa kart çıkmaz. Hastane/eczane kartları aynen duruyor.
- **Panel:** Profil Düzenle'de klinik için **"Klinik Hakkında"** alanı (`bio`, 2000 karakter) eklendi — eskiden `bio` yalnız doktor formundaydı, klinikler tanıtım yazamıyordu (`update-entity` whitelist'inde zaten vardı).
- **Fotoğraflar telefonda kaydırılır:** ≤640px'te `.profil-photo-grid` yatay scroll-snap şerit (%82 genişlik, sonraki fotoğrafın kenarı görünür; fotoğraf varken boş yer tutucular gizli). Lightbox'ta parmakla sola/sağa kaydırma (45px eşik, sürüklerken fotoğraf parmağı izler), aşağı çekince kapanır; `touchAction:none`.

### /klinikler — Varsayılan "Hepsi", Kurum Rozeti, İçerik Araması (Eki 2026, arama Kas 2026)
- **Varsayılan kurum = `hepsi`** (eskiden `ozel`): ilk açılışta özel klinikler + devlet + üniversite hekimleri birlikte (`getHepsi`). "Hepsi" filtre sayılmaz → çip/sayaç üretmez (`ListingLayout` `activeChips`: `hideAll && 'hepsi'` elenir); `hasActiveFilters` de `!== 'hepsi'`. Özet etiketi kuruma göre: klinik / hekim / klinik ve hekim.
- **Kurum rozeti:** `components/KurumRozeti.tsx` (hook yok) — Özel (lacivert tint) / Devlet (yeşil) / Üniversite (mor). `KlinikCard` → `k.kurum || 'ozel'`; `DoktorCard` → `kurumBul(tags)` (devlet/üniversite etiketi yoksa **rozet çıkmaz**, tahmin yürütülmez). Meta satırındaki "Özel" yazısı kalktı.
- **Arama = içerik araması (Kas 2026, tüm kurum modları):** `?q=` varsa liste `lib/icerik-arama-sunucu.ts` → `icerikAra()`'dan gelir (aramasız açılış eski sorgularla). Eşleşme saf `lib/icerik-arama.ts`'te (testli: `tests/icerik-arama.test.mjs`): her kelime **VE** ile ve **kelime başından**; alanlar ad → hizmet (klinikte `specs`; hekimde `spec` + görünür `tags` + `conditions`) → tanıtım (`bio`) → adres. Hizmet/tanıtım/adres yalnız 3+ harfte (ad her uzunlukta: "mehmet y" yazdıkça daralır). İl/ilçe kelimesi (`konumKelimesiMi`, `lib/tr-il-ilce`) konumdur: kaydın il/ilçesi ya da **adı** tutmalı ("mehmet aydın" → Aydın'daki Mehmet'ler + Mehmet Aydın). "dr, klinik, hekim…" gibi dolgu kelimeler başka kelime varsa aranmaz. **Sıra:** katman (ad 0 · hizmet 1 · tanıtım 2 · adres 3) → adı yazılanla başlayan → profil puanı → özel klinik önce → hasta puanı. Kartta `neden` satırı (`components/AramaNedeni.tsx`, `KlinikCard`/`DoktorCard` `neden` prop'u): "Hizmetler: İmplant Tedavisi", "Uzmanlık: …", "Baktığı hastalıklar: …", "Tanıtımında geçiyor: …alıntı…"; adda geçiyorsa satır yok. Özel modda tip/dil/minRat da JS'te uygulanır; il/ilçe/uzmanlık filtreleri her modda.
  - **İndeks:** kaynak başına ayrı `unstable_cache` girişi (10 dk, etiket `facets`) + 60 sn süreç belleği; girdi başına **2 MB sınırı** var → tanıtım 1500, adres 200 karaktere kısaltılır, önbelleğe yazılamazsa doğrudan okunur. Deneme kliniği ve yayında olmayan profil (`profilYayindaDegil`) indekse girmez; iç etiketler (devlet/üniversite/bobath) hizmet sayılmaz. Sayfadaki 20 kaydın tam satırı `.in('id', …)` ile okunur, kartlara yine `puansiz()` + `gercekOnayIsaretle()` ile gider.
  - **Kaynaklar:** `klinik`, `devlet`, `universite` (/klinikler) · `hekim` (/doktorlar: diş hekimi branşları `DIS_HEKIMI_SPECS` + devlet/üniversite/bobath etiketliler hariç — liste sayfasıyla aynı kapsam; `DIS_HEKIMI_SPECS` tek kaynak burada) · `hastane` (/hastaneler; hizmet etiketi "Bölümler: …" = `specs`). Filtreler: il/ilçe; `uzmanlik` (hekimde `spec` birebir, klinik/hastanede `synonymsForSpec` ile `specs`); `tip` (klinik/hastane `type`); `dil` (`yabanci_diller`); `online`; `minRat`.
  - **`/doktorlar?q=`** → `getDoktorlarArama` (spec/online/dil filtreleriyle; `hastalikEslesenHekimler` artık listede değil, `conditions` indekste — harita sorgusunda duruyor). **`/hastaneler?q=`** → aynı yol (`tip` filtresiyle); `HastaneCard` `neden` prop'u bölümlerin altında. Aramasız açılış iki sayfada da eski sorgularla.
  - `/api/search`: her grupta ad eşleşmelerinden sonra `icerikAra` sonuçları (yalnız katman > 0, alt satırda neden): klinik → `klinik`, hekim → `hekim` (hastalık eşleşmelerinden sonra; içerikle gelen hekimde unvan yazmaz), hastane → `hastane`. `scope=dental`'da hekim/hastane içeriği yok. **Tuzak (önceden vardı):** `/api/search` GET rotası, içindeki Supabase fetch'lerini Next Data Cache'ten yanıtlayabiliyor ([[nextjs-datacache-filter-stale]]); yerel denemede aynı sorgu ilk sahte yanıtı döndürdü.
- `DoktorCard`: unvan adın başında zaten varsa tekrar eklenmez ("Dt. Dt. …" düzeltildi).

### Üst Menü — sadeleştirilmiş yapı (Eki 2026)
- **Dört öğe:** `Hekim Bul ▾` · `Sağlık Rehberi ▾` · `Özellikler ▾` · `Booking` (Yeni rozeti). Tek kaynak `Navbar.tsx` → `MENULER` (sütunlar + alt bağlantılar + `aktif` yol listesi) ve `NAV_LINKS` (düz bağlantı: yalnız Booking). Mobil akordeon aynı `MENULER`'den üretilir.
- Eski düz bağlantılar menülere taşındı: "Diş Hekimleri" → Hekim Bul'un ilk satırı (`/klinikler`), "Hizmetler" ve "Diğer Branşlar" → Hekim Bul'un iki sütunu, "Ağız & Diş Sağlığı" + Blog → Sağlık Rehberi, "Neden Hekimhane?" → Özellikler'in alt bağlantısı.
- **Özellikler** paneli ikonlu (`HkIcon`) iki sütun: Booking (Yeni), Randevu Takvimi, Randevu Modülü, Yapay Zekâ ile Yönetim (MCP) [Pro] · HekimKart, Yorum Yönetimi, Makale Yayınlama, Pro Üyelik. Yeni bir özellik sayfası açılınca buraya ekle.
- `MegaMenu` paneli: Hekim Bul düğmeden sola yaslı, diğerleri ortalı (961px'te taşmaz — ölçüldü).
- **Menü genişliği:** 15px; ≤1060px 14px/8px; **≤960px hamburger**. Menüye öğe eklerken 961px ve 1440px'te ölç, "Giriş Yap" tek satırda kalmalı.

### Navbar CTA ve /katil İlk Adım (Eki 2026)
- **"Kayıt Ol" açılır menüsü kaldırıldı** (`regOpen` state'i artık kullanılmıyor). İçindeki "İşletmeni Sahiplen" yolu `/katil` sayfasındaki "İşletmeniz zaten listede mi?" bağlantısına taşındı.
- **Altın çağrı düğmesi `.hk-cta-isik`** (`app/globals.css`): akan altın gradyan + `::after` ile eğik ışık şeridi (4,2 sn), hover'da hafif yükselme; "hareketi azalt"ta sabit. Masaüstü ve mobil menüdeki "Kliniğinizi ekleyin" bunu kullanır. Başka altın düğmede kullanılacaksa `background` inline verilmemeli (sınıf zemini ezer).
- **`/katil` üst bölüm + tür seçimi:** lacivert hero kalktı → beyaz `.katil-ust` (etiket, 40px başlık, alt metin, **1 Tür · 2 Bilgiler · 3 Onay** adım göstergesi; başlık ve alt metin adıma göre değişir). Renkli dört kart yerine tek gruplu liste `.katil-liste` (iOS ayarlar düzeni: tek renk ikon kutusu, ad, açıklama, ok; ikonlar `HkIconAnim` — `TUR_IKON`). Altında dört sade "sunulanlar" sütunu: emoji yok ve **yalnız gerçekten var olan özellikler** (eski "İstatistikler" ve "öne çıkar" vaatleri kaldırıldı — istatistik özelliği yok). 
- **Adımlar tarayıcı geçmişine bağlı (geri tuşu düzeltmesi):** tür seçilince `history.pushState` ile `/katil?tur=klinik` kaydı açılır; `popstate` URL'den adımı okur. Eskiden adım yalnız React state'iydi → geri tuşu tür seçimine değil **önceki sayfaya** (ör. Neden Hekimhane) atıyordu. "Tür seçimine dön" kendi kaydımız varsa `history.back()` yapar (çift kayıt yok); başvuru gönderilince `replaceState('/katil')` (geri tuşu gönderilmiş forma dönmez). `?tur=` ile doğrudan/yenilemede form açılır. **Yeni adımlı sayfa yazarken aynı deseni kullan.**
- **Form adımı:** türe göre renk (yeşil/kahve/mor) kalktı — tüm türler lacivert; başlıkta zaten yazan "Başvuru Türü" kutusu kaldırıldı; yan panel nötr ("Nasıl çalışır?", "Onaydan sonra" — var olmayan "ziyaret istatistikleri" maddesi çıkarıldı); alt not gerçeği söyler (hangi bilgi yayımlanır) + KVKK bağlantısı; doktor türünde alan adı "Hekimin Adı Soyadı". Tamam adımı sade kart + `success` ikonu. Sayfa başlığı için `app/katil/layout.tsx` (sayfa client olduğundan metadata orada).

### Giriş Sayfası, /katil Ek Düzeltmeler ve Mobil Taşma Taraması (Eki 2026)
- **Giriş türü adres çubuğunu izler:** `app/giris/page.tsx` `?tip=` değerini yalnız ilk açılışta okuyordu → sayfa açıkken üst menüden Doktor/Hasta seçilince kart değişmiyordu. `useEffect([tipParam])` ile senkron. Giriş Yap / Kayıt Ol sekmesi belirgin: seçili **lacivert dolgu + beyaz yazı**, 46px, 15px/700.
- **/katil:** form adımında adım göstergesindeki **"1 Tür" tıklanır** (`.katil-adim-geri` → `tureDon`). "Nasıl çalışır?" metni: çoğu başvuru **birkaç saat, en geç 24 saat**; işletme zaten kayıtlıysa **kayıtlar birleştirilir**, güncel hesap gönderilir. Yan panelde "Pro üyelik mi düşünüyorsunuz?" kutusu (sohbet balonu + e-posta + /pro). `/sahiplen` metinlerindeki "1–2 / 2–5 iş günü" de aynı süreye çekildi.
- **Mobil taşma kuralı:** `grid-template-columns: 1fr` içeriğin min-content'ine kadar genişler → geniş tablo/uzun kelime sayfayı sağa taşırır. **Mobil tek sütunda `minmax(0, 1fr)` yaz.** Düzeltilenler: `.hastalik-content-grid` (KVKK), `.yasal-izgara` (çerez tablosu; tablo kendi kutusunda yatay kayar), `.listing-body` (/doktorlar 12px taşıyordu), `.hakk-grid-4`, hastalık rehberi alt çağrısı (`.hast-cta`, eski inline grid). KVKK makalesi telefonda dar iç boşluk (`.kvkk-article`, `.kvkk-iki`).
- **Tarama yöntemi:** 375px iframe'de her sayfa için `main` içindeki, sağ kenarı 376px'i aşan ve kaydırılabilir/kırpan bir atası olmayan öğeler listelenir. 29 sayfa tarandı; son durumda taşan öğe yok.
- **Blog bülteni sahteydi:** düğme hiçbir yere kaydetmeden "Abone oldunuz" diyordu → `FooterBulten` (gerçek kayıt + izin kutusu). Hastalık rehberindeki "12.000+ doktor profili" (gerçek dışı sayı) metinden çıkarıldı.

### Vitrin Dili — özellik tanıtımları (Eki 2026)
- **Kaynak:** kullanıcının gösterdiği referans (geliştirici portalı tarzı): açık gri zemin, büyük yuvarlak beyaz kartlar, iri ve sıkı başlıklar, küçük renkli etiket, köşede **noktalı siluet grafik**, yapışkan yan menülü büyük kart dizisi, siyah "bento" bölümü. Görsel/varlık kopyalanmadı; tümü kendi ikon setimiz + CSS.
- **Stil sınıfları `app/globals.css` → `vt-` öneki:** `vt-zemin`, `vt-bolum`, `vt-ustyazi`, `vt-h1` (76px'e kadar), `vt-h2`, `vt-govde`, `vt-dugme(--koyu|--acik)`, `vt-pro`; `vt-arac*` (yapışkan vitrin), `vt-cihaz` (koyu cihaz çerçevesi), `vt-izgara` + `vt-oz*` (özellik kartı), `vt-koyu` + `vt-bento` + `vt-bk*` (koyu kutular). **Yeni tanıtım bölümü yazarken bunları kullan, sayfaya özel stil yazma.**
- **Bileşenler `components/vitrin/`:** `NoktaGrafik` (ikon setinden maske + nokta deseni; `ikon`, `size`, `koyu` — hook yok, görsel dosyası yok) · `AracVitrini` (`'use client'`; solda yapışkan başlık + liste, sağda büyük kartlar; IntersectionObserver ile kaydırdıkça aktif öğe; telefonda liste yatay çip şeridi) · `Gorseller` (örnek arayüz çizimleri: takvim, yorum, kart, asistan, bölge, puan, ekip, adım — HTML/CSS, temsili içerik, gerçek isim yok).
- **`/neden-hekimhane` baştan yazıldı** (429 satır → vitrin dili): giriş + gerçek sayaçlar → "Öne çıkan araçlar" (Randevu Takvimi, Yorum Yönetimi, HekimKart, Yapay Zekâ Asistanı) → "Panelinizde neler var?" ızgarası (Ücretsiz/Pro etiketli) → koyu bento → ücret (0 TL / `PRO_AYLIK_TL`). **Eski sayfadaki doğrulanamayan iddialar kaldırıldı:** "%90'a varan fiyat–performans", "kripto-şifreli hafıza", "listede öne çıkan sıralama", "Doğrulanmış ✓ rozet".
- **Ana sayfa:** kategori kartları (`KategoriKartlari`) `vt-oz` kartlarına çevrildi (etiket/kayıt sayısı + iri başlık + noktalı siluet); bölüm başlığı `vt-h2`.
- **Renk ve hareket (ikinci tur):**
  - `components/vitrin/SekmeliVitrin.tsx` (`'use client'`) — siyah, sekmeli vitrin: üst yazı + vurgulu iri başlık (`baslik: [normal, vurgulu]`) + bağlantı düğmesi + süzülen ekran çizimi + arkada renkli noktalı siluet. **Her sekmenin kendi rengi** (`renk` → `--vt-vurgu`: başlıktaki sözcük, düğme, ışıma, gölge). Sekmeler altta; 6,5 sn'de kendiliğinden geçer, aktif sekmenin altındaki çizgi süreyi doldurur; **üzerine gelince ve ekran dışındayken bekler**. **Kas 2026'dan beri ana sayfanın en üstünde (`hero` prop'u → başlık h1, küçük üst boşluk/sekme yazısı):** Klinik Bul (mavi) · Randevu (altın) · **Telefon** (yeşil) · **Instagram ve Facebook** (mercan) · **Web Sitesi** (camgöbeği) · **E-posta** (orkide) · Değerlendirmeler (pembe) · Sağlık Rehberi (turkuaz) · Hekimler İçin (mor). Sekme listesi `app/page.tsx` → `SEKMELER`.
    - **Kanal sekmeleri (hekimlere, Hekimhane Booking):** isteğe bağlı `aciklama` alanı (başlığın altında kısa paragraf). **İddia kuralı:** her cümle `/booking` (`KANALLAR`, `FAYDALAR`, `ADIMLAR`) ya da panel "Dijital Asistanlar → E-posta Asistanı" metninde yazan özelliktir; Booking ücretli → "ücretsiz" yok, oran/sayı yok. "Randevular Hekimhane panelinize düşer" **yazılmaz** (Ozvelo köprüsü henüz canlı değil); "tek gelen kutusu" /booking'deki ifade. "İletişim formu" kanalı /booking'de olmadığı için kullanıcı kararıyla yerine E-posta Asistanı yazıldı. Düğmeler `/booking`, `/booking#demo`, `/booking#nasil`.
    - **Kanal çizimleri `components/vitrin/KanalGorselleri.tsx`** (hook yok): `TelefonGorsel` (görüşme ekranı + döküm + takvimde boş saate düşen randevu), `MesajGorsel` (Instagram DM + Instagram/Facebook tek gelen kutusu), `SiteSohbetGorsel` (tarayıcıda site + açık sohbet balonu, saat seçimi, tek satır kod), `EpostaGorsel` (gelen kutusu + asistanın yanıt taslağı, "siz onaylamadan gönderilmez"). Kanal işaretleri `InstagramIsaret` (resmî degrade; `id` sayfada tekil), `FacebookIsaret`, `TelefonIsaret` yalnız kanalı belirtmek için — renk/oran değiştirme, yanlarına Hekimhane işareti koyma. Kişi adları baş harf, numara maskeli, alan adı yok. **Ölçek:** 440×400 birimlik tuval, `u(n)` = `calc(n * var(--u))`, `--u: calc(100cqw / 440)` (`.vt-kn` kapsayıcı sorgusu) → telefonda orantılı küçülür, taşmaz. Hareketler `vt-h-belir` (sıralı, `animationDelay`), `vt-kn-dalga/sec/nabiz/yeni`; hepsi 6,5 sn içinde biter, "hareketi azalt"ta durur ve son hâl görünür.
    - **Sabit yükseklik:** `.vt-sek__olcu` tüm sekmelerin metnini görünmez üst üste çizer → bölüm en uzun metin kadar yer ayırır, sekme değişince altındaki arama kutusu zıplamaz (ölçüldü: 1440'ta 600px, 768'de 781px, 375'te 767px, 320'de 743px; dokuz sekmede aynı). Telefonda ölçü katmanına sahne yüksekliği (`--vt-sahne-h`) eklenir, görünen içerik (`.vt-sek__on`, masaüstünde `display: contents`) sütun olur, kısa metinde artan yer çizimin çevresine dağılır. Sekme şeridi taşarsa kenarları solar (`is-sol/is-sag`, ResizeObserver) ve aktif sekme ortaya kayar (yalnız yatay `scrollTo`); 1440'ta dokuz sekme tek satıra sığar.
  - `AracVitrini` kartları artık **bağlantılı ve renkli**: `href` + `renk: { zemin, vurgu }`. Üzerine gelince kart o renge bürünür, arkasından "Ad →" şeridi akar (`.vt-serit`, `vt-kay`), ekran çizimi yükselir. Ana sayfada "Hekimler için araçlar" bölümü (CTA'dan önce) ve `/neden-hekimhane`.
  - Çizimlerde küçük hareketler (`vt-h-belir/nabiz/buyu/sec/balon`): takvim sütunları sırayla belirir ve seçili saat nabız atar, asistan balonları sırayla gelir, çubuklar büyür, harita işaretleri atar. Yeni çizimler: `AramaGorsel`, `RehberGorsel`. `NoktaGrafik` `renk` alır.
  - "Hareketi azalt"ta tüm vitrin hareketleri kapanır. `color-mix()` kullanılıyor (ışıma/gölge) — eski tarayıcıda yalnız ışıma görünmez.
- **Önizleme notu:** tarayıcı paneli kaydırılmış sayfada boş kare veriyor → uzun sayfayı görmek için `resize_window` ile yüksek bir görünüm alanı (ör. 1280×5200, mobil 390×6400) verip tek kare al.

### Özellik Sayfası Dili — tek standart (Eki 2026)
- **"Özellikler" menüsündeki tüm tanıtım sayfaları** (/booking, /randevu-sistemi, /randevu-modulu, /mcp, /hekimkart, /degerlendirme-sistemi, /makale-yayinla, /pro, /neden-hekimhane) aynı dilden konuşur. Kaynak: Booking sayfası.
- **Bileşenler:** `components/ozellik/Ozellik.tsx` — `OzSayfa`, `OzHero` (fildişi zemin, rozet + ürün etiketi, iri başlık `[normal, teal vurgulu]`, iki düğme, sağda `sahne`), `OzSahne` + `OzSahneBaslik` + `OzBalonlar` + `OzOnayKart` (sağdaki temsili çizim), `OzBant` (koyu lacivert fayda bandı), `OzIzgara` (gri zeminde büyük kartlar, madde listesi), `OzAdimlar`, `OzKartlar` (ikonlu 4'lü), `OzKapanis` (koyu kapanış bandı), `OzSss` + `sssJsonLd`, `OzDugme`. Hook yok → server bileşeni.
- **Stiller:** `app/globals.css` → "Özellik sayfası dili" (`oz-` öneki; Booking'in sayfa içi CSS'i buraya taşındı). Sayfaya özel stil yazma; eksik varsa sete ekle.
- **Canlı düğme/rozet (Eki 2026):** altın düğme hap biçimli, üstte cam parlaması, 2,6 sn'de gelip giden ışık, nabız gibi parıltı, hover'da süzülür + ok ilerler, basınca küçülür (`OzDugme` altın/çerçeveli düğmeye ok ekler). Adım numaraları (`.oz-adim__no`) lacivert squircle + altın rakam + dönen ışık halkası, sırayla nabız atar; kart hover'da süzülür. Tümü `app/globals.css` sonundaki "Canlı düğmeler" bölümünde; hareketi azalt'ta durur.
- **Düğmeler:** birincil = `OzDugme tur="altin"` → `vt-dugme oz-dugme--altin hk-cta-isik` (akan altın + gelip giden ışık; hareketi azalt'ta durur). İkincil = `cerceve` (açık zemin) / `cerceveAcik` (koyu zemin). Formun gönder düğmesi de `hk-cta-isik`.
- Yeni özellik sayfası: bu iskeletle yaz, Navbar `MENULER` → Özellikler'e ekle.
- **Ek parçalar:** `OzHero`/`OzKapanis` → `birincilOzel` (istemci düğmesi için yuva); `OzIzgara` → `id` (çapa) ve `rozet: 'Ücretsiz'` → yeşil `.vt-ucretsiz`; `OzSss` → `alt`; koyu kod kutusu `.oz-kod`. Kart/adım sayısı `--oz-sutun` CSS değişkeniyle verilir (inline `gridTemplateColumns` YAZMA — medya sorgularını ezer, telefonda yan yana kalır).
- **Dönüşüm notları (Eki 2026):** /pro'da satın alma (ProCta, Stripe) yasal not ile birlikte `#fiyat` bölümünde kaldı; giriş düğmesi oraya kaydırır. /makale-yayinla: `MakaleYayinlaClient.tsx` artık yalnız `SiparisFormu` ve `SoruFormu` dışa verir (form mantığı aynı). /randevu-sistemi ve /randevu-modulu kapanış metinleri Pro olduklarını söyler (`PRO_FIYAT_ETIKET`). /randevu-modulu'deki "Google İşletme profili" çipi eski listeden kaldı — oraya iframe gömülemez, gözden geçirilmeli.

### Özellik sayfalarında ortak iskelet, başvuru formu ve sürüklenebilir vitrin (Eki 2026)
- **İskelet (9 sayfa aynı):** OzHero → OzBant (4) → OzIzgara (3) → OzAdimlar (4) → OzKartlar (4) → [sayfaya özel] → **OzBasvuru** → OzSss. /makale-yayinla kendi sipariş/soru formlarını kullanır (OzBasvuru yok).
- **Başvuru formu:** `components/ozellik/BasvuruFormu.tsx` (`OzBasvuru` içinde). "Beni arayın" / "Demo istiyorum"; `#demo` ile açılınca demo seçili gelir. `urun` alanı (lib/booking.ts → `BOOKING_URUNLER`) hangi sayfadan geldiğini söyler; kanal/çağrı soruları yalnız `urun='booking'`. API `/api/booking-bekleme` aynı e-posta + aynı ürün için kaydı günceller (unique `(lower(email), urun)`). Admin "Booking Başvuruları" sekmesinde özellik rozeti + CSV sütunu var. **SQL güncellendi:** `add_booking_bekleme.sql` (urun kolonu + yeni unique index) yeniden çalıştırılmalı.
- **Sürüklenebilir vitrin:** `components/vitrin/useSurukle.ts` (pointer events; alan CSS'inde `touch-action: pan-y`). Ana sayfanın en üstündeki koyu sekmeli vitrin (`SekmeliVitrin`) telefonda parmakla, bilgisayarda fareyle sola/sağa sürüklenir (eşik 56px; içerik parmağı izler, sürükleme sonrası tıklama yutulur). Otomatik/sekme geçişleri de yana kayar (`vt-kay-ileri/geri`); hareketi azalt'ta kayma yok. (Hero dönen başlığı Kas 2026'da kaldırıldı.)
- **Doğrulanamayan, sahibinin bakması gereken:** /pro "ana sayfada ve sağlık rehberinde öne çıkarma" ifadesi ile "Pro sıralamada rol oynamaz" kuralı çelişebilir; /degerlendirme-sistemi "Ücretsiz" rozeti kodda ayrıca doğrulanmadı.

### Kayıt ve sahiplenme formları — sade Apple dili (Eki 2026)
- **Ortak stil:** `app/globals.css` → "Kayıt / sahiplenme formları" (`kf-` öneki). Boş alan gri dolgu/çerçevesiz; odakta beyaz + lacivert halka; **dolu alan** beyaz, belirgin çerçeve, kalın yazı ve yeşil onay işareti (`.kf-in.dolu` + `.kf-tik`); hatalı alan kırmızımsı (`.hata`). 54px yükseklik, 16px yazı (iOS yakınlaştırmaz). Gruplar `.kf-grup` (başlık dışarıda, beyaz kutu içinde alanlar). Gönder düğmesi `.kf-gonder hk-cta-isik` (altın ışıklı; telefonda alta yapışır).
- **/katil:** tür seçimi aynı; form adımında büyük başlık yerine **kompakt yapışkan üst bar** (‹ Tür · tür ikonu + adı · "Adım 2/3" · zorunlu alan ilerleme çubuğu, tamamlanınca yeşil). Başlık 30px "Hastane bilgileri". Gruplar: İşletme (ad, [uzmanlık], şehir/ilçe), Başvuran kişi (ad soyad, ünvan, telefon, e-posta), **İsteğe bağlı bilgiler** (kapalı `<details>`: adres, ek bilgi, 360° tur linki). Hata varsa ilk hatalı alana kayıp odaklanır; yazınca hatası kalkar. 360° önizleme sekmeleri ve sağlayıcı çipleri kaldırıldı (yalnız link alanı + ipucu). API (`/api/claim`) ve alanlar aynı.
- **/sahiplen:** aynı sistem (`SahiplenForm.tsx`, `GeriDugme.tsx`); yan kutudaki var olmayan "kampanya duyurun / ziyaret istatistikleri" maddeleri kaldırıldı (yerine "Randevu taleplerini yönetin"). Yerel `sh-*` sınıfları SahiplenForm içinde duruyor.
- **Profil sayfasında "Bu işletmenin sahibi misiniz?"** kutusu: beyaz kart, lacivert `verified` ikon kutusu, yeşil "Ücretsiz" rozeti, tek altın ışıklı "Profili sahiplen" düğmesi (`.sahiplen-kutu`).

### Giriş Türü Rozeti (Eki 2026)
- `components/GirisRozeti.tsx` (hook yok) — Doktor/İşletme ve Hasta/Ziyaretçi için **tek ortak rozet**: aynı biçim ve ikon ailesi (`HkIcon`), markanın iki rengi ters çevrilmiş. `isletme` = lacivert zemin + beyaz çizgi + altın detay (`doctor-profile`); `hasta` = şampanya zemin + lacivert çizgi + altın detay (`user-account`). Tonlar `GIRIS_TON`'da. `soluk` → seçili olmayan kart.
- Kullanıldığı yerler: üst menü "Giriş Yap" açılır listesi, mobil menüdeki iki giriş düğmesi, `/giris` sayfasındaki "Kim olarak giriyorsunuz?" kartları (seçili kartın kenarlığı/onay işareti de türün tonunda: lacivert ya da altın). **Bu iki giriş türünü gösteren yeni bir yer olursa aynı bileşeni kullan.** `/giris` sekme başlığı için `app/giris/layout.tsx` (noindex).

### Yasal Uyum Düzenlemeleri (Eki 2026)
- **Yasal kimlik tek kaynak `lib/sirket.ts`:** `SIRKET.unvan = 'Doktorio.cz'` (2026-10-25: sahibinin adı sitede geçmez; footer "hekimhane.com.tr bir Doktorio.cz kuruluşudur" + www.doktorio.cz bağlantısı, `anaKurulus`/`anaKurulusSite`), e-posta, `kvkkEposta` (şimdilik info@ — eski `kvkk@` adresinin varlığı doğrulanmadı), `YASAL_GUNCELLEME`. **`adres`, `ulke`, `vergiNo`, `telefon` BOŞ** — doldurulunca KVKK, sözleşme ve footer'da kendiliğinden görünür; boş alan sayfaya hiç basılmaz (eski "[Adres]" yer tutucusu kaldırıldı). Başka hiçbir yerde unvan yazma.
- **Çerez onayı:** `components/CerezOnay.tsx` (layout'ta). Reddet / Tercihler / Kabul et **eşit boyutta**; varsayılan kapalı; tercih `localStorage['hk_cerez_tercih']` (`surum` artarsa yeniden sorulur). **Vercel Analytics + Speed Insights yalnız onay varsa yüklenir** (bu bileşenin içinden — layout'a doğrudan `<Analytics/>` koyma). Footer'da "Çerez tercihleri" (`CerezTercihBaglantisi`, `hk-cerez-ac` olayı). `/embed` altında pencere gösterilmez. Ölçüldü: reddedince 0 istatistik betiği, kabul edince 2.
- **Yasal sayfalar:** ortak iskelet `components/YasalSayfa.tsx` (`YasalBolum`: string = paragraf, string[] = liste, `{tablo}`; `KunyeKutusu`). Yeni: `/mesafeli-satis-sozlesmesi`, `/on-bilgilendirme-formu`, `/iptal-iade`. `/cerez` baştan yazıldı (eskisi sitede olmayan Google Analytics çerezlerini anlatıyordu). `/kvkk`: veri sorumlusu unvanı, gerçek hizmet sağlayıcı listesi (Vercel, Supabase, Resend, Stripe, Google, Ozvelo) ve yurt dışı aktarım açıklaması. Satın alma düğmesinin altında (`app/pro/ProCta.tsx`) sözleşme + ön bilgilendirme bağlantısı.
- **İade politikası değişmedi:** hatalı/mükerrer tahsilat iade, dönem ortası iptalde kısmi iade yok. Sözleşmeye **onaylanmamış taahhüt yazma** (14 gün iade, süre garantisi vb. sahibine sorulmadan eklenmez).
- **E-posta listesi yalnız açık izinle:** `/api/abone` `izin: true` olmadan **400** döner. `AboneWidget` + yeni `FooterBulten` (footer formu eskiden işlevsizdi) izin kutusu ister. Randevu formunda bülten izni **ayrı, isteğe bağlı, varsayılan kapalı** kutu; `randevu-talebi` yalnız `bulten === true` ise listeye ekler (eskiden e-posta bırakan her hasta sessizce ekleniyordu). **Yan etki:** `giris` ve `sahiplen` akışlarındaki sessiz `/api/abone` çağrıları artık 400 alıp atlanıyor → yeni işletme sahipleri listeye otomatik düşmüyor.
- **Randevu formu:** not alanı yer tutucusu artık sağlık şikâyeti istemiyor; onay metni açık rıza olarak yeniden yazıldı.
- **Üstünlük ve puan:** karşılaştırma sayfasındaki "En iyi" rozeti ve yeşil vurgu kaldırıldı. Profilde yorum yokken 4,2 "başlangıç puanı" **gösterilmez** ("Henüz değerlendirme yok"); **31.12.2026'dan beri puan her yerde gerçek ortalama** (`yorumOrtalama`): 4,2'ye yumuşatma kaldırıldı.
- **Sohbet balonu:** `components/SohbetBalonu.tsx` — Ozvelo (`ozvelo.com/widget.js`, `lazyOnload`). `/admin`, `/panel`, `/embed`, giriş ve aktivasyon sayfalarında yüklenmez. Yalnız yerel depo kullanır (çerez yok); çerez politikasında "kullandığınızda çalışan hizmetler" altında açıklandı, onaya bağlanmadı.
- **Bilerek yapılmadı (sahibinin kararı):** ücretli öne çıkarmanın (Pro sıralaması) "reklam/sponsorlu" diye etiketlenmesi.
- **Yerel önizleme:** 3000 portu başka projede olabiliyor → `.claude/launch.json`'da `hekimhane-3100` yapılandırması var.

### Profil Puanı — gizli sıralama sinyali (Eki 2026)
- **Amaç:** profilini eksiksiz dolduran klinik/doktor üst sıraya çıkar (Booking benzeri). **Puan ziyaretçiye hiçbir yerde gösterilmez**; sahibi panelde kalem kalem görür.
- **Sıra kuralı (karar):** **Pro → profil puanı → hasta puanı (`rat`)**. `lib/profil-puani-sunucu.ts` → `profilSirasi(q, puanli)`; `/klinikler` (3 mod) ve `/doktorlar` bunu kullanır. `getHepsi` birleşik sıralaması da aynı (pro, puan, sonra klinik-önce, rat).
- **Migration (ŞART):** `supabase/migrations/add_profil_puani.sql` → `klinikler/doktorlar.profil_puani int` + sıralama indeksleri. **Yoksa her şey graceful:** `puanKolonuVar()` (60 sn önbellek) false döner → sıra yalnız Pro → rat; puan yazımı sessizce yutulur; panel kartı yine çalışır (canlı hesap). Migration'dan sonra bir kez: `node scripts/profil-puani-hesapla.mjs --commit` (kuru çalışma: bayraksız; Node 22.6+ `.ts` importu için).
- **Hesap tek kaynak `lib/profil-puani.ts`** (client + server + Node betiği ortak — `@/` importu ve sunucu importu KOYMA, enum kullanma): `profilPuaniHesapla(tip, row, ek)` → 10 kalem / 100 puan: ana görsel 10, galeri 15 (6 fotoğrafa kadar kademeli), tanıtım 10 (300+ karakter), eğitim 10, deneyim+sertifika 10, uzmanlık+dil 10, saat+adres+konum 10, online randevu 10, yorum yanıtı 5 (yorum yoksa tam puan), HekimKart+video+360° 10. Her kalemde üst sınır → şişirilemez. Süresi dolan Google Places görselleri (`gps-cs`) fotoğraf sayılmaz. `puanSeviyesi()`.
- **Ne zaman yeniden hesaplanır:** `update-entity` ve `reply-yorum` sonrası (`puanGuncelle`, best-effort) + panel kartı her açıldığında (`/api/panel/profil-puani` hesaplar ve kolonu tazeler). HekimKart kaydı ayrıca tetiklemez — panel açılınca düzelir.
- **Panel:** Genel Bakış'ta `app/panel/ProfilPuaniKarti.tsx` (halka gösterge, seviye, "puan kazanabileceğiniz alanlar" +N puan ve ilgili sekmeye götüren düğme, tamamlananlar). Aktif işletmeyi gösterir; `DashboardTab` `ustEk` slotu. Yalnız klinik ve doktor profilleri (hastane/eczane puanlanmaz).
- **Ana sayfa "öne çıkanlar" (son hâl, Eki 2026):** adaylar = Pro üyeler + sahibi tarafından yönetilen profiller; **9 kart, fotoğrafsız** (yalın kart: tür · ad · uzmanlık · konum · değerlendirme; görsel şartı ve görsel yoklaması kaldırıldı). **Sıra yalnız profil puanı** (canlı hesaplanır, migration'a bağlı değil) → ilk üç kart her zaman profili en dolu üç üye. **Puanı eşit olanlar her açılışta kendi aralarında yer değiştirir** (Fisher–Yates karıştır + kararlı sırala). Pro üyelik sıralamada rol oynamaz, yalnız küçük altın yıldızla belirtilir. Yorum yoksa yıldız yerine "Henüz değerlendirme yok". Sahiplik: klinikte `claimed`; doktorda onaylı sahip kaydı (service-role ile; `doktorlar.claimed` canlıda olmayabilir — bkz. "Sahiplik Durumu — tek kaynak").
- **Sızıntı önlemi:** `select('*')` satırları client kartlara gitmeden `puansiz()` ile temizlenir (liste, ilçe, diş tedavileri, kadro, PremiumHekimler); ana sayfada `sira` alanı sıralamadan sonra düşürülür. **Yeni bir yerde satırı client bileşene veriyorsan `puansiz()` kullan.** Ölçüldü: `/`, `/klinikler`, `/doktorlar` HTML'inde `profil_puani` 0 kez geçiyor.
- **Mevcut dağılım (kuru çalışma):** klinik ort. 12,4, doktor ort. 13,7; 60+ yalnız 1 profil — sistem ayırt edici, kimse baştan avantajlı değil.

### Listeleme Sayfaları Başlığı — Açık, Sade (Eyl 2026)
- **Eki 2026 — sıkı tek bant:** gradyan `hk-cathero` paneli ve ayrı breadcrumb şeridi kalktı. `.listing-ust` tek beyaz bant: yol (13px) → 56px tint ikon kutusu + 30px başlık + tek satır özet ("76 klinik · 54 şehir", kapsül yok). Yükseklik ~240px → ~133px (mobil ~108px). **İl seçiliyken "şehir" sayısı gösterilmez** (`activeFilters.il`) — Konya sayfasında "54 şehir" yazıyordu. Aşağıdaki eski `hk-cathero`/stat şeridi notları artık geçerli değil.
- `components/ListingLayout.tsx` üst bandı: koyu gradyan + `HeroParticles` canvas'ı + dekoratif daireler **kaldırıldı**. Beyaz zemin, `var(--border)` hairline'lar, başlık `var(--text)` 700, breadcrumb gri. İkon kutusu düz `color` (sayfanın marka rengi) üstünde beyaz glif — sayfaların `icon` SVG'leri `stroke="white"` olduğu için bu şart. Aktif filtre çipleri `${color}12` tint.
- `gradient` prop'u artık **kullanılmıyor** (opsiyonel bırakıldı; 4 liste sayfası hâlâ geçiyor, kaldırmak isteğe bağlı).
- **Mobil sayaçlar (≤768px):** stat şeridi büyük kutular yerine tek satır (`4 klinik listelendi | 4 şehir`): `.listing-stat-item` flex satır, ikinci öğe `border-left` ile ayrılır (`content:'·'` KULLANILMADI — `<style>` metin çocuğunda tırnak hidrasyon tuzağı). Etiketlere `.listing-stat-label` sınıfı verildi. İkon 44px, başlık 21px.
- **`/neden-hekimhane`** de aynı dile çekildi: koyu lacivert hero/kartlar (Etkimiz, HekimKart spotlight, kapanış CTA) beyaz/açık gri kart + hairline; altın gradyan CTA'lar düz lacivert (`.nh-cta-gold` adı kaldı, rengi lacivert), `.nh-cta-ghost` beyaz kenarlıklı; parlama süsleri (`nh-hero-glow`) kaldırıldı; bölüm üst yazıları altın yerine lacivert.
- **Tuzak:** dış kapsayıcıdaki `overflow: hidden` **kalmalı** — stat şeridi negatif marjla (`-32px`/mobilde `-16px`) taşar, kaldırınca mobilde yatay kaydırma çıkıyor (ölçüldü: 375px'te scrollWidth > innerWidth).

### Admin Paneli — Açık Tema (Eyl 2026)
- **Tek kaynak `app/admin/tema.ts`** (`C`): Apple sadeliği — `#F5F5F7` zemin, beyaz kartlar, `#E5E5EA` hairline, `#1D1D1F/#6E6E73/#AEAEB2` metin kademeleri, tek vurgu **lacivert** (aktif menü, bağlantı), durum renkleri 600 tonları (beyaz zeminde metin olarak okunur). `page.tsx` ve `MakalelerTab.tsx` yerel `C` tanımlarını bıraktı, buradan import eder.
- **Koyu temadan kalan sabitler dönüştürüldü:** `rgba(255,255,255,.0x)` dolgular → `C.soft`, `.07–.15` kenarlıklar → `C.border`, `rgba(0,0,0,.2)` tablo başlıkları → `C.soft`, `#0D1526` → `C.card`, karartmalar `rgba(29,29,31,.32)`. Kalan `rgba(255,255,255,…)` yalnız **renkli düğme üstündeki** spinner/sayaçlarda (doğru). Yeni admin bileşeni yazarken **token dışına çıkma**; `C.dim` eylem metni için değil, yalnız ikincil süs için.
- **Kabuk:** kenar çubuğu beyaz, `LogoMark` + "Hekimhane / Yönetim", aktif öğe `rgba(27,58,105,.08)` + lacivert; altta avatar + tek ikon çıkış. Hover sınıfları `adm-nav / adm-stat / adm-satir` sayfa sonundaki `<style>`'da (tırnak/`>` yok — hidrasyon tuzağı).
- **Genel Bakış:** dört sayaç **tek kartta** hairline ile bölünmüş (grid `gap:1` + `background:C.border` hilesi), 32px tabular-nums rakam, ikon gri; sahiplenme sayaçları renkli nokta + rakam; son başvurular tıklanabilir satırlar. Başlık altında bugünün tarihi.
- **Önizleme yöntemi (oturum gerektiren panel):** geçici rota, `@supabase/ssr 0.1.0` tarayıcıda oturumu **çerezde URI-encoded JSON** tutar (`sb-<ref>-auth-token`; localStorage DEĞİL) — sahte çerez + `window.fetch` mock'u ile `AdminPage` yerelde render edilir; iş bitince çerez silinir, rota kaldırılır. Sunucu tarafında hiçbir şey açılmaz (API'ler mock).
- **Bilinçli dışarıda:** `/admin/giris` hâlâ koyu lacivert — panelle uyum için açık temaya alınabilir.

### Admin — E-postayla Sahiplik Atama (Eyl 2026)
- **Nerede:** admin panel → Klinikler/Hastaneler/Doktorlar/Eczaneler listelerinde her satırda **"Sahip"** düğmesi → `SahiplikModal`: mevcut erişimler (Sahip/Yönetici rozeti, kaldır) + e-posta ile sahiplik atama (ad + "davet gönder" seçeneği).
- **API `app/api/admin/sahiplik`** (yalnız `ADMIN_EMAIL` çerez oturumu): GET `?entity_id` erişim listesi; POST `{entity_type,entity_id,email,ad,notify}` → onaylı `claim_requests` satırı (`role='[admin] Sahiplik atandı: …'` → sahip, yönetici değil) + `claimed=true` (+ doktorda `contact_hidden=false`) + hesap yoksa `account_activations` token ile şifre belirleme daveti, varsa bilgilendirme; DELETE `{id}` erişimi kaldırır.
- **DELETE kuralı:** son sahip kalkarsa `claimed=false` (`sahipsiz:true`), **`premium`'a dokunulmaz** — Stripe aboneliği sürüyor olabilir; iptal admin Premium sekmesinden yapılır (aynı gerekçe `premium_off` guard'ında).
- **Test notu:** admin rotaları çerez oturumu ister; imzalı iç başlık (MCP) admin'e **açılmadı**. Test ederken `adminMi`'ye geçici kanca eklenip sonra geri alındı — commit'te kanca olmamalı (`grep panelOturum app/api/admin/sahiplik/route.ts` boş dönmeli).

### HekimKart Adresi — kalıcı bağlantı ve adres geçmişi (Eyl 2026)
- **İşletme silinince kart da silinir (Kas 2026):** `lib/entity-sil.ts` → `hekimkartlar` satırı **silinir** (eskiden `entity_id=null` yapılıp yayında kalıyordu → kaldırılan kişinin adı/telefonu `/kart/<adres>`'te açıktı). Kaldırma onayında (`kaldirmaKarar` → `kaldir`) kart `yedek.kartlar`'a girer, `profilGeriYukle` geri yazar (adres çakışırsa uyarı, profil yine döner). Admin "Sil"de yedek yok. **Sahiplik bırakma** (`release-claim`, admin Sahiplik → kaldır) karta dokunmaz — işletme yaşadığı için kart işletmenin.
- **Kart sayfası da korur:** `app/kart/[slug]/page.tsx` → `isletmesiSilinmis()` kart bir işletmeye bağlı ve o işletme **kesin yoksa** 404 verir (okuma hatasında kart gösterilir; işletmesiz kişisel kartlar etkilenmez). 2026-11-15 taramasında canlıda böyle kart yoktu (`supabase/tek-seferlik/2026-11-15_yetim_hekimkartlar_teshis.sql`).
- **Sorun:** kartın adresi (slug) değişince daha önce paylaşılmış bağlantılar ve basılı QR kodlar 404 veriyordu; ayrıca profil sayfasındaki "HekimKart" düğmesi **işletme slug'ına** gidiyordu, sahip adresi değiştirince site içi bağlantı ile kartın gerçek adresi ayrışıyordu.
- **Adres geçmişi (migration ŞART):** `supabase/migrations/add_hekimkart_slug_gecmisi.sql` → `hekimkartlar.eski_sluglar text[]` + GIN index. Adres değişince eskisi bu diziye eklenir (en fazla 20), `/kart/<eski>` **308 ile** yeni adrese gider (`app/kart/[slug]/page.tsx` → `eskiAdrestenCoz`). Kolon yoksa her iki taraf da sessizce eski davranışa düşer (`unknownCols` listesinde `eski_sluglar` var).
- **Kanonik adres:** `/kart/<işletme-slug>` isteği, o işletmenin kayıtlı kartı varsa kartın adresine yönlendirilir (`isletmeninKarti`). Profil sayfaları da `lib/hekimkart-sunucu.ts` → `kartSlugCoz(entityId, entitySlug)` ile **kartın gerçek adresini** bağlar — 4 detay sayfasında `kartSlug={kartSlug}`.
- **Varsayılan adres = tam ad:** `lib/hekimkart.ts` (client+server ortak, sunucu importu KOYMA) → `kartSlugify`, `kartSlugTemel(ad,soyad)`, `kartSlugYaz` (elle yazarken sondaki tireyi korur), `kisalt` (70 karakter, kelime ortasından kesmez). Rastgele ek **yalnızca çakışmada** eklenir (eskiden her karta `-ab12` geliyordu).
- **Panel (`HekimKartTab`):** kayıtlı kartta adres **kilitli** görünür; "Değiştir" uyarı penceresi açar (eski bağlantılar yönlendirilir · yönlendirme eski adresi başkası almadığı sürece geçerli · sık değiştirmeyin). Kaydedince yeşil bilgi kutusu eski→yeni adresi gösterir. Yeni kartta adres ad–soyaddan **canlı** üretilir (`slugElle` ile kullanıcı yazınca durur).
- **`/api/kart` yetki modeli değişti:** GET artık kendi kartları + **onaylı sahipliği olan işletmelerin kartlarını** döndürür (eskiden yalnız `user_email`; aynı işletmenin ikinci sahibi "kart yok" görüp mükerrer kart açıyordu). POST kaydı `id` yoksa `entity_id` ile bulup **günceller**; kart yoksa yeni işletme kartı için onaylı sahiplik şart (403). Kartı başkası oluşturduysa `user_email` satırı korunur.
- **Kart alanları profilden tamamlanır:** kayıtlı kartta **boş bırakılan** fotoğraf/tel/web/konum/sosyal/bio/uzmanlık/kurum/il-ilçe alanları işletme satırından doldurulur (`entityKartAlanlari` + `bos()`); eskiden yalnız adres/puan/onay geliyordu, bu yüzden elle kaydedilen kart otomatik karttan **daha fakir** görünüyordu (foto yerine harf baş harfi, web/konum düğmesi yok). `cover` gibi `preset:` değerleri fotoğraf sayılmaz. Panel formunda bu davranış yazılı — boş alan = profilden devral.
- **Profil ↔ kart canlı bağ:** `/api/kart` kaydederken, kart alanı işletme profilindeki değerle **birebir aynıysa boş kaydedilir** (`profildenDevralinanlariBosalt`). Panel formu kartı açarken alanları profilden ön-doldurduğu için, aksi hâlde kart o anın kopyasını dondurur ve profil güncellenince kart eski bilgiyi gösterirdi. Panel de kayıtlı kartı açarken profili çekip **boş alanları profil değeriyle** gösterir (`selectClaim`: profil → kartın dolu alanları üste yazılır). Net davranış: **farklı yazarsan kartın, aynı/boş bırakırsan profilin.**
- **Panel önizlemesi = gerçek kart:** "Önizle & Paylaş" artık elle çizilmiş mini kopya değil, `/kart/<slug>?onizleme=1` **iframe**'i (telefon çerçevesi, 700px). Profilden devralınan foto/web/konum/yorumlar dahil ziyaretçinin gördüğü kartın aynısı. `?onizleme=1` → kart sayfası `.site-nav,.site-footer{display:none}` basar (`<style dangerouslySetInnerHTML>` — metin çocuğu olarak yazma, hidrasyon tuzağı). Navbar `<nav className="site-nav">`, Footer `<footer className="site-footer">`. Her kayıttan sonra `onizlemeAnahtar` değişir → iframe yeniden yüklenir.
- **Web sitesi rozeti:** `lib/hekimkart.ts` → `rozetHtml({ kartUrl, ad, tema: 'acik'|'koyu' })`. İşletmenin kendi sitesinin footer'ına yapıştırdığı "Onaylı Üye · Bu işletme hekimhane.com.tr üyesidir · Dijital kartvizitimizi görüntüleyin →" bağlantısı. **Tamamen kendi içinde** (inline stil + inline SVG logo, dış script/görsel/CSS yok) → WordPress/Wix/düz HTML'de çalışır, sitenin CSS'iyle çakışmaz. HekimKart'a `utm_source=rozet&utm_medium=footer` ile gider; `rel="noopener"` (nofollow YOK — Hekimhane'ye geri bağlantı). Panelde tema seçimi + canlı önizleme (kopyalanacak kodun kendisi render edilir) + kopyala + nereye yapıştırılır notu. Puan/yorum sayısı bilerek konmadı: statik kodda bayatlar.
- **Adres rezervasyonu (`adresSahibi`):** yeni/değişen kart adresi üç yerle çakışamaz — başka kartın **güncel** adresi, başka kartın **eski** adresi (yönlendirme için ayrılmıştır) ve **işletme slug'ları** (`/kart/<işletme-slug>` o işletmenin otomatik kartını açar). Kullanıcı adresi elle yazdıysa **409 + net mesaj** döner (sessizce `-ab12` eklemek yanıltıcı olur: paylaşacağı adres başka çıkar); otomatik üretilen adreste ek koyulup devam edilir. **Adres değişmiyorsa hiç sorgulanmaz** — yoksa sonradan oluşan bir çakışma sahibin kendi kartını kaydetmesini engellerdi.
- **Not:** işletme slug'ı çalışma zamanında hiçbir API'den üretilmiyor (import script'leri + admin). Bir import, kart adresiyle aynı slug'ı yazarsa `/kart/<slug>` kartı göstermeye devam eder; import'ta bu ihtimal gözetilmeli.
- **Tuzak:** adresi bu tarihten **önce** değişmiş kartların geçmişi yok — eski bağlantı hâlâ ölü. Kurtarmak için ilgili kartın `eski_sluglar` dizisine elle eklemek yeterli.

### Admin — Pro Aboneliklerin Yönetimi (Ağu 2026)
- **Liste:** admin panel **Premium Üyeler** sekmesi (`PremiumTab`). `/api/admin/premium` premium=true işletmeleri döndürür; `premium_subscriptions` kaydına ek olarak **Stripe'tan canlı durum** okunur (tek `subscriptions.list({status:'all'})` çağrısı, sayfalı, en fazla 500). `cancel_at_period_end` DB'de tutulmuyor — "dönem sonunda bitecek" bilgisi yalnız buradan gelir. Stripe'a ulaşılamazsa liste DB kaydıyla çalışmaya devam eder ve sekmede kırmızı uyarı çıkar (`stripeHata`).
- **Aksiyonlar:** `/api/admin/premium-action` (admin oturumu şartı, service-role):
  - `cancel_period_end` — dönem sonunda iptal (`cancel_at_period_end=true`); premium dönem sonuna kadar açık kalır, webhook kapatır.
  - `cancel_now` — `subscriptions.cancel` + `premium=false` + kayıt `canceled` (webhook'u beklemez).
  - `resume` — dönem sonu iptalini geri alır.
  - `premium_off` — **elle** açılmış premium'u kapatır. Stripe aboneliği hâlâ `active/trialing/past_due/unpaid` ise **409 ile reddeder** — yoksa üyelik kapanır ama kart çekilmeye devam ederdi.
- **UI kuralı:** yalnız Stripe'ta yaşayan abonelikte (`active|trialing|past_due|unpaid|incomplete`) iptal butonları görünür; `canceled` satırda sadece "Premium'u Kapat" çıkar — zaten iptal edilmiş aboneliğe `cancel` çağrısı Stripe'ta hata verir.
- **Bildirim:** her iptalde "işletme sahibine mail gönderilsin mi?" sorulur (claim onayıyla aynı desen). Adres önce `premium_subscriptions.email`, yoksa onaylı `claim_requests.email`. `RESEND_API_KEY` yoksa sessizce atlanır.
- **Geçmiş aboneler listede kalır:** liste yalnız `premium=true` çekiyordu, iptal edilen üyelik ekrandan tamamen kayboluyordu. Artık `premium_subscriptions` kaydı olan ama premium'u kapalı işletmeler de çekilir (`premiumAktif:false`, "PRO KAPALI" rozeti) ve **Tüm kayıtlar / Pro aktif / Sona ermiş** durum filtresi eklendi. Geçmiş satırlarda iptal butonu gösterilmez.
- **DDL yok** — mevcut `premium_subscriptions` tablosu yeterli.

### Abonelik Hareketlerinde Admin Bildirimi (webhook → Resend)
- **Sorun:** müşteri Stripe portalından aboneliğini iptal ettiğinde admin hiçbir bildirim almıyordu.
- **Tuzak:** portaldan iptalde Stripe abonelik **durumunu değiştirmez** (hâlâ `active`), yalnız `cancel_at_period_end` true olur. Bu yüzden iptal `event.data.previous_attributes.cancel_at_period_end === false` geçişinden yakalanır — sadece `status`'a bakan kod iptali göremez.
- **Gönderilen bildirimler** (`app/api/stripe/webhook/route.ts` → `adminBildir()`, hepsi kemalonurozman@gmail.com'a): `checkout.session.completed` → "Yeni Pro üye"; iptal geçişi → "Abonelik iptal edildi" (dönem sonu tarihiyle); iptalin geri alınması → "İptal geri alındı"; `customer.subscription.deleted` → "Pro üyelik sona erdi". Best-effort — mail hatası webhook'u 200'den düşürmez.
- **Düzeltilen hata:** `applyPremium` upsert'i `email: opts.email ?? null` yazıyordu; her abonelik olayı kayıtlı abone e-postasını **siliyordu**. Artık e-posta yalnız geldiğinde yazılır — yoksa iptal bildirimi de portal fallback'i de adresi bulamıyordu.
- **Stripe koşulu:** webhook endpoint'i `checkout.session.completed`, `invoice.paid`, `customer.subscription.updated`, `customer.subscription.deleted` olaylarına abone olmalı; `RESEND_API_KEY` Vercel'de tanımlı olmalı.

### Onaylı Yorum — yalnız randevusu tamamlanan hasta (Eki 2026)
- **Akış:** işletme panelde talebi **Tamamlandı** yapar → hastanın e-postası varsa "Deneyiminizi Değerlendirin" maili (tek kullanımlık bağlantı) gider; e-postası yoksa talep kartındaki **"Yorum bağlantısını kopyala" / "WhatsApp ile gönder"** (`app/panel/OnayliYorumDugmesi.tsx`) → hasta `/degerlendir?t=…` sayfasında puan + yorum bırakır → `yorumlar`'a `verified=true` yazılır, profilde yeşil **"Onaylı hasta"** rozeti (`ProfilSayfasi` → `OnayliHastaRozeti`, Genel ve Yorumlar sekmesinde).
- **Tek kaynak `lib/onayli-yorum.ts`:** `yorumTokeni` / `yorumTokeniCoz` (HMAC imzalı `talepId.sonGecerlilik.imza`, 60 gün, `YORUM_TOKEN_SECRET` → `MCP_INTERNAL_SECRET` → service-role), `talepYorumDurumu` (`yok | tamamlanmadi | yazildi | acik`; içinde `noStore()` **şart** — yoksa yazıldıktan sonra sayfa formu yeniden açıyordu).
- **DDL yok. Tek kullanım işareti `cekim_talepleri`'nde:** `isletme_turu='onayli-yorum'`, `notlar=<talepId>`, `tel='-'` (kolon zorunlu). Önce işaret, sonra yorum yazılır; yorum yazılamazsa işaret silinir. Admin talep listesi bu satırları `.or('isletme_turu.is.null,isletme_turu.neq.onayli-yorum')` ile gizler. **Tuzak:** `yorumlar.user_id` kullanılamaz — `profiles` tablosuna yabancı anahtarlı (23503).
- **Rotalar:** `POST /api/yorum/onayli` (token + puan 1–5 + en az 10 karakter; admin'e bildirim maili) · `GET /api/panel/yorum-baglantisi?talep=` (`panelOturum` + `yetkiliEntityIdleri(['randevu'])`; yazıldıysa `{yazildi:true}`) · `randevu-talepleri` POST'u tamamlandı geçişinde maili atar (yalnız durum gerçekten değiştiyse ve yorum açıksa).
- Onaylı yorum da normal yorum gibi işletmenin `rat/rev` alanlarını değiştirmez.

### "Yeni İşletme" Başvurusu → Onayda Kayıt Oluşturma (Eki 2026)
- **Sorun:** `/katil` ve panel "Yeni Başvuru" listede olmayan işletme için `claim_requests`'e **`entity_id='new'`** yazar. Admin onayı eskiden yalnız `status='approved'` yapıyordu; **işletme satırı hiç oluşmuyordu**. Sahibi panelde "Onaylı işletme: 1" görüyor ama tüm sekmeler `entity_id !== 'new'` süzdüğü için Profil Düzenle boş geliyordu, işletme sitede de görünmüyordu (Aktepe Eczanesi vakası: eski kayıt e3282 silinmişti, sahibi /katil'den yeniden başvurdu, onay kayıt üretmedi).
- **Çözüm:** `lib/yeni-isletme.ts` → `yeniIsletmeOlustur(admin, claim)`: `role` metninden il / ilçe / adres / ünvan ayrıştırır (`basvuruBilgisi`; ünvan yalnız **ilk** parça, il 81 il listesiyle eşleşir), türe göre satır ekler (`k/h/d/e` + `Date.now()` kimlik, benzersiz slug) ve `claim-action` talebi yeni kimliğe bağlar (`claim_requests.entity_id`). Yanıt `created:{id,slug}`; admin toast'ta görünür.
- **KİŞİSEL VERİ:** başvurandaki telefon/e-posta işletme kaydına **yazılmaz** (`tel=null`) — cep numarası sitede açığa çıkmasın; sahibi panelden iş yeri numarasını girer.
- **Eski onaylar için:** admin Talepler → onaylı + `entity_id='new'` talepte **"İşletme Kaydını Oluştur"** düğmesi (`claim-action` `approve` + `notify:false`; mail gitmez, bekleyen sayacı değişmez). Onayda bağlı kayıt DB'de yoksa (silinmiş) `warning` döner, otomatik oluşturulmaz.
- **Panel graceful:** `EditProfileTab` 'new' ya da DB'de satırı olmayan talepte boş form yerine "işletme kaydı henüz hazır değil" kartı (`kayitYok`, `maybeSingle`); Genel Bakış satırında "Kayıt hazırlanıyor" rozeti.
- **Doktor (Eki 2026 düzeltmesi):** formlarda doktor için **zorunlu "Uzmanlık"** alanı var (`lib/doktor-branslari.ts` → `DOKTOR_BRANSLARI` öneri listesi, yazımlar mevcut `doktorlar.spec` değerleriyle aynı); role'e `Uzmanlık: X` parçası olarak yazılır. Eskiden form uzmanlık sormuyordu ve "Ünvan" (başvuranın rolü: "Sahip") uzmanlık sanılıyordu. Uzmanlıksız doktor `/doktorlar`'da görünmez (liste boş `spec`'i dışarıda bırakır) → eski başvurularda admin'e uyarı çıkar. "Dr./Uzm. Dr./Prof. Dr." ön eki `unvan` kolonuna ayrılır (`unvanAyir`).
- **Diş hekimi "doktor" başvurusu** (`disHekimiBransi`) `klinikler`'e `type='Diş Hekimi'` olarak açılır ve talebin `entity_type`'ı `klinik`'e çevrilir ([[dental-doctor-table-placement]]).
- **360° tur linki** başvurudan profile işlenir (`tour360url`, best-effort). Şehir çözülemezse admin uyarısı.
- **/katil fotoğrafları:** form 6 fotoğraf seçtirip "eklendi" diyordu ama dosyalar **hiçbir yere yüklenmiyordu** (yalnız sayısı nota yazılıyordu). Bölüm kaldırıldı, yerine "onaydan sonra panelden yüklersiniz" notu; kullanılmayan `DocSlot`/`PhotoSlot` silindi. Form altı metni de düzeltildi: başvurudaki telefon profilde **yayımlanmaz**.
- Uyarılar admin'de `window.alert` ile gösterilir (toast 3 sn'de kayboluyordu).
- **Mükerrer koruması (Kas 2026):** aynı kişinin iki "yeni işletme" başvurusu iki onayla iki profil açmıştı (Niğde "Dişhekimi Çetin Bender": k1795444072179 + k1795529715918 `-2`, ikisine de ücretsiz Pro). Kurallar `lib/mukerrer-isletme.ts` (saf, testli: `isletmeAnahtarlari` unvan/dolgu kelimesi atar — "Dişhekimi", "Dt.", "Polikliniği", "Eczanesi"…; `isletmeBenzerligi` Jaccard + kısa adın tüm kelimeleri uzun adda ise ≥0,8; eşik `MUKERRER_ESIK` 0,6; il bilinmiyorsa engel sayılmaz). Arama `lib/mukerrer-isletme-sunucu.ts` → `olasiMukerrerler()`: aynı ildeki kayıtlar (doktor/klinik başvurusunda iki tabloya da bakar) + kaydı açılmamış `entity_id='new'` başvurular + başvuranın onaylı erişimleri (`kaynak: kayit | basvuru | kendi`); sorgu hatası o kaynağı boş sayar.
  - **`/api/claim` (yeni):** `kendi` → 409 `zatenErisim`; aynı e-postanın açık `new` başvurusu → yeni satır açılmaz, o güncellenir (`tekrar:true`; onaylıysa 409); başkalarına ait benzerler engellemez, admin mailinde "Olası mükerrer" kutusunda listelenir.
  - **`claim-action` (onay + "İşletme Kaydını Oluştur"):** aday varsa durum DEĞİŞMEDEN 409 `{mukerrer, basvuru}` → admin `MukerrerPenceresi.tsx`: "Bu kayda bağla" (`mukerrerKarar:{tur:'bagla',id,entityType}` → talep koşullu güncellemeyle `entity_id='new'`'den hedefe bağlanır, normal sahiplenme onayı gibi sürer; ilk kullanıcı Pro'su işletme başına bir kez) ya da "Yine de yeni kayıt oluştur" (`{tur:'yeni'}`). **Yeni bir yerde başvurudan işletme satırı üretirken bu kapıdan geçir.**
  - Mevcut çift için `supabase/tek-seferlik/2026-11-27_cetin_bender_mukerrer_birlestir.sql` (sonundaki teşhis sorgusu aynı yoldan açılmış başka çiftleri listeler) + `next.config.js` 308. İçe aktarmadan gelen eski çiftler (ör. Yasemin Eski Erdoğan k17/k404, Makro Dent k511/k649) bu kuralın kapsamı dışında, ayrıca bakılmalı.
  - Test: `npm test` (+6) + sahte PostgREST/Auth ile 12 senaryo ve admin penceresinde "Bu kayda bağla" (yalıtılmış kopyada — ortak `.next` başka oturumlarca eziliyordu). Gerçek Supabase'te denenmedi.

### /eczaneler — Doğru Sayaçlar, İl/İlçe Sıralaması, İlçe Filtresi (Eki 2026)
- **Sorun:** "8.788 eczane · 7 şehir"; Ankara 876 (gerçekte ~1.547). İl sayaçları `select('il').limit(100000)` ile çekiliyordu — **PostgREST tek sorguda en fazla 1000 satır döndürür, `.limit()` bunu aşmaz**; yalnız ilk 1000 satır sayılıyordu.
- **Kural:** tüm satırları gerektiren her sorguda `lib/fetch-all.ts` → `fetchAllRows(() => sorgu)` kullan (sayfalı toplar; builder her sayfada yeniden kurulur, `.order('id')` ekle). `/doktorlar` (il + uzmanlık sayaç yedeği) ve `/hastaneler` (il + tür sayaçları) de aynı hatayı taşıyordu → düzeltildi; `/klinikler`'deki yerel kopya ortak yardımcıya bağlandı.
- **Yeni yapı:** `app/eczaneler/page.tsx` → `eczaneIndeksi()` (unstable_cache, 10 dk, etiket `eczane-indeks` + `facets`): tüm eczanelerin özeti `[id, il, ilce, ad, nobetci]`. Filtre, il/ilçe sayaçları, Türkçe sıralama ve sayfalama **`lib/eczane-liste.ts`**'te (saf, sunucu importu yok); yalnız görünen 30 kaydın tam satırı `.in('id', ids)` ile çekilir.
- **Sıra:** il → ilçe → nöbetçi önce → ad, `Intl.Collator('tr')` ile (veritabanı sıralaması Ç/İ/Ş/Ö/Ü'yü alfabenin sonuna atar). Liste ara başlıklı: şehir seçili değilse il başlıkları, seçiliyse ilçe başlıkları (adet ile).
- **İlçe:** şehir seçilince "<İl> İlçeleri" filtresi çıkar. İçe aktarılan eczanelerin çoğunda `ilce` boş ama ad ilçeyi taşır → `ilceCikar()` iki biçimi çözer: "(Ankara Keçiören)" ve "(Alaplı - Zonguldak)"; yalnız `lib/tr-il-ilce.ts`'teki resmî ilçeyse kabul (mahalle adı → null), "Kazan" → Kahramankazan, "(Tokat Tokat)" → Merkez. Ölçüm: Ankara 1000/1000 çözüldü; yalnız "(Tokat)" gibi il yazan adlar ilçesiz kalır ("İlçesi belirtilmemiş" grubunda, sonda). Türetilen ilçe kartta da gösterilir; **veritabanına yazılmaz**.
- **Arama:** ad + il + ilçe, Türkçe harf duyarsız, her kelime eşleşmeli ("kecioren" → Keçiören).
- **ListingLayout:** şehir değişince/kaldırılınca `ilce` parametresi de düşer (başka ilin ilçesiyle boş sonuç kalmaz).
- **Önbellek tazeleme:** admin sil (`delete-entity`), admin düzenle (`admin/update-entity`), panel düzenle ve onayda yeni kayıt (`claim-action`) → `revalidateTag('facets')`.
- Kullanılmayan harita için sayfaya gömülen 1000 eczanelik `markers` kaldırıldı (ListingLayout haritayı çizmiyor).
- **Hız (Eki 2026):** canlıda her şehir tıklaması ~1,8 sn sürüyordu (hastaneler 0,5 sn). Üç düzeltme:
  1. `fetchAllRows` sayfaları **8'erli paralel** çeker (9 sıralı tur → 2 tur) ve her zaman `id` sırası ekler — çağıran `.order('id')` eklemesin.
  2. İndeks `lib/eczane-indeks.ts`'e taşındı: süreç belleği (60 sn, eşzamanlı istekler tek yüklemeyi paylaşır) → `unstable_cache` (10 dk) → veritabanı. Yerel ölçüm: ilk istek ~1 sn, sonraki tıklamalar 20–30 ms.
  3. **İyimser filtre (ListingLayout, tüm liste sayfaları):** tıklanan seçenek sunucuyu beklemeden işaretlenir (`bekleyen` durumu + `useTransition`), sonuç alanı yüklenirken soluklaşır. Ölçüm: işaret 15 ms'de.
- **Arama önerileri:** `FilterSection.oneriUrl` verilirse arama kutusu yazarken listeyi süzmez, altında öneri listesi açar (en fazla 8; ok tuşları, Enter = seçili öneriye git / seçim yoksa tüm sonuçları listele, Esc kapatır). Kenar paneli kendi içinde kaydığı için liste **panelin içinde** açılır (havada açılır liste kırpılırdı). Eczane için `/api/eczane-ara?q=` → `eczaneOnerileri()` (bellekteki indeksten; normalleştirilmiş adlar `WeakMap`'te liste başına bir kez hesaplanır, öneri başına ~0,2 ms). İndekste artık `slug` da var.
- **Eczane profil başlığı:** ilçe boşken "Ad — , Ankara" çıkıyordu; profil sayfası da `ilceCikar` ile ilçeyi addan türetir, başlık boş parçaları atlar.
- **Yerel test yöntemi (anahtar yokken):** scratchpad'de küçük bir PostgREST taklidi (`/rest/v1/eczaneler`, offset/limit + `id=in.()` + `slug=eq.`) ve `NEXT_PUBLIC_SUPABASE_URL=http://localhost:<port>` ile önizleme; veri canlı sayfalardan alınan herkese açık satırlardı.

### Hekimhane Booking — başvuru ve demo talebi (Eki 2026)
- **Ne:** Ozvelo.com ortaklığıyla sunulacak yapay zekâ randevu asistanı (telefon 7/24 + web sitesi balonu + Instagram/Facebook mesajları). **Sistem hazır** (telefon + mesaj yanıtlıyor): sayfa "Şimdi kullanımda" der, **başvuru (beni arayın) ya da demo talebi** toplar. Formda `talep` seçimi (`kurulum` | `demo`); "Demo talep edin" düğmesi `#demo`'ya gider ve demo seçili açılır, "Hemen başvurun" → `#basvuru`. Tablo/API adları (`booking_bekleme`) ilk sürümden kaldı. Sayfa `/booking` (`app/booking/page.tsx`, form `BeklemeFormu.tsx`). Doğrulanamayan oran/sayı yazılmadı (referans sayfadaki "%70" gibi iddialar bilerek alınmadı).
- **Öne çıkarma:** üst menüde "Booking" + teal **Yeni** rozeti (`Navbar.tsx` → `NAV_LINKS[].yeni`, `YeniRozet`; masaüstünde rozet yazının sağ üstünde, genişlik eklemez; mobilde "Hekimhane Booking"). Ana sayfa "Hekimler için araçlar"ın ilk kartı (`Arac.yeni` → `.vt-yeni`, çizim `BookingGorsel`). Footer + sitemap'te.
- **Veri:** `booking_bekleme` tablosu (`supabase/migrations/add_booking_bekleme.sql`; RLS açık, politika yok → yalnız service-role). Aynı e-posta tekrar gelirse satır güncellenir (`durum` korunur). Seçenekler tek kaynak `lib/booking.ts` (rol, kanal, çağrı yoğunluğu, durum).
- **API:** `POST /api/booking-bekleme` — bot tuzağı (`website` alanı + 3 sn), il/rol/kanal beyaz liste, `izin` zorunlu; isteğe bağlı bülten kutusu → `email_aboneleri` (`kaynak='booking'`, tip `isletme`). Admin'e Resend bildirimi + başvurana onay e-postası. **Tablo yoksa** kayıt kaybolmasın diye admin e-postası uyarıyla yine gider, ziyaretçi başarı görür.
- **Admin:** "Booking Başvuruları" sekmesi (demo talepleri rozetli) (`app/admin/BookingTab.tsx`, `GET/PATCH /api/admin/booking-bekleme`): durum (Yeni → İletişime geçildi → Teklif gönderildi → Müşteri oldu / Kapandı), admin notu, arama, CSV.
- **Eski `/hekim-ai`** ("HekimAI — Çok Yakında", aynı ürün) kaldırıldı; `next.config.js` → `/hekim-ai` ve alt yolları kalıcı (308) `/booking`'e yönlenir.
- **Test:** sahte PostgREST ile yerelde denendi (kayıt, tekrar, izinsiz, bot, oturumsuz admin). Canlı veritabanı ve gerçek e-posta ile denenmedi.

### Ücretsiz Görüşme / danışmanlık talebi — `/ucretsiz-gorusme` (Kas 2026)
- **Ne:** hekim ve kliniklere işletmelerini (görünürlük, randevu/telefon, yorumlar, mesajlar) nasıl büyütebileceklerini konuştuğumuz ücretsiz, yükümlülüksüz görüşme. Sayfa `app/ucretsiz-gorusme/page.tsx`, özellik sayfası iskeleti (OzHero → OzBant → OzIzgara `#konular` → OzAdimlar → OzKartlar → OzBasvuru → OzSss).
- **Form ve kayıt — yeni tablo yok:** `OzBasvuru urun="danismanlik"` → ortak `BasvuruFormu` → `/api/booking-bekleme` → `booking_bekleme`. `urun='danismanlik'` iken: talep `kurulum` = **Telefonla**, `demo` = **Online görüntülü görüşme** (`DANISMANLIK_TALEPLER`); kanal yerine **görüşme konuları** sorulur (`DANISMANLIK_KONULAR`) ve `kanallar` kolonunda saklanır (API konu kimliklerini beyaz listeyle süzer). Etiketleri okurken `kanalEtiketi(urun, id)` / `talepEtiketi(urun, talep)` kullan (`lib/booking.ts`) — admin sekmesi, CSV ve e-postalar bunları kullanır. Admin'de "Ücretsiz Görüşme" rozeti, online talepte "Online" rozeti, "Konular" satırı. Başvurana ayrı onay e-postası (konu listesi + "yükümlülük yok").
- **Hızlı form (31.12.2026, sahibinin kararı):** uzun form kalktı; sayfanın en üstünde `components/ozellik/HizliGorusmeFormu.tsx` — yalnız **işletme adı + telefon** → "Beni arayın", ayrıntı telefonda. API `hizli: true`; e-posta sorulmadığı için `email` kolonuna `tel:5XXXXXXXXX` yazılır (`telKayitAnahtari`), okurken `telKaydiMi` ile ayır, buna **mail gönderme**. Yeni alan ekleme.
- **Menü:** `NAV_LINKS` → `gorusme: true` (yeşil nabız noktası `GorusmeNokta`; ≤1180px'te "Talep Edin" gizlenir → giriş yapmış işletme sahibinde sağ taraf geniş olduğu için). Mobilde "Ücretsiz Görüşme Talep Edin". Özellikler menüsünün alt bağlantısı, Footer ve `lib/sitemap-data.ts`'te de var. 961px'te ölçüldü (çıkışlı hâlde Giriş Yap tek satır, yatay taşma yok); giriş yapmış hâlde ölçülmedi.
- **İddia kuralı:** sonuç/oran vaadi ve süre yazılmadı ("30 dakika" gibi taahhüt sahibinin kararı). Görüşmede yalnız Hekimhane'de var olan araçlar anılır.
- **Test:** sahte PostgREST ile yerelde (geçerli kayıt, izinsiz, geçersiz konu süzme, Booking akışının bozulmadığı, tarayıcıdan form gönderimi, 375px taşma). Canlı veritabanı ve gerçek e-posta ile denenmedi.

### İlk 100 İşletmeye Ücretsiz Pro — erken üye politikası (Eki 2026)
- **Kural (`lib/erken-uye.ts` → `erkenUyeProVer`):** sahiplenmesi onaylanan (`/api/admin/claim-action` approve; yeni işletme onayında oluşturulan kayıt dahil) ya da admin "Sahip" ile sahibi atanan (`/api/admin/sahiplik` POST) işletme, **ilk 100**'e girdiyse Stripe'sız `premium=true` olur. İşletme başına bir kez; zaten Pro olan (ödeyen) işletmede kota harcanmaz; yönetici onayı/daveti saymaz. Kota yalnız `kaynak='otomatik'` satırları sayar (`ERKEN_UYE_KOTA`, `lib/erken-uye-metin.ts`).
- **Migration (ŞART):** `supabase/migrations/2026-10-25_erken_uye_pro.sql` → `erken_uye_pro` (entity_type+entity_id benzersiz, `sira`, `kaynak`, `kutlama_goruldu`; RLS açık, politika yok). İki kurucu profil (Osman Alper Arslan, Klinik 99) `kaynak='elle'` ile eklenir: kutlamayı görür, kotadan düşmez. **Tablo yoksa hiç Pro verilmez** (fail-closed), admin toast/uyarısında migration notu çıkar.
- **Metinler tek kaynak `lib/erken-uye-metin.ts`** (client-safe): pencere + e-posta + panel durum yazısı. **Süre yazılmadı** (sahibinin kararı) — "ömür boyu/12 ay" gibi taahhüt onaysız eklenmez; Pro sıralamayı etkilemediği için görünürlük vaadi de yok.
- **Kutlama penceresi:** `app/panel/ErkenUyeKutlama.tsx` (z-index 1100; çerez onayı 9000 üstte kalır). Panel `GET /api/panel/erken-uye` (`panelOturum`) ile **sahibi olunan** işletmelerin kayıtlarını okur; görülmemiş + Pro açık ilk kayıtta açılır. "Randevu takvimini açın" → o işletme aktif + Randevu Takvimi sekmesi; iki düğme de `POST` ile `kutlama_goruldu` yazar (bir kez gösterilir, cihazlar arası).
- **Panel:** Stripe aboneliği olmayan erken üyede "Aboneliği Yönet · İptal" yerine **"Ücretsiz Pro · İlk kullanıcılara özel"** rozeti (Genel Bakış + Hesabım; portal açılmaya çalışılmaz).
- **E-posta:** onay maili yeniden yazıldı (emoji yok, `replyTo` info@); Pro verildiyse `erkenUyeMailBolumu()` altın kutusu + konu satırına ek. Admin atama mailleri de aynı bölümü alır. `notify=false` onayda mail gitmez ama Pro + pencere yine çalışır.
- **Admin:** claim-action / sahiplik yanıtında `erkenUye {verildi, sira, kalan, not}` → toast'ta "Ücretsiz Pro verildi (3/100, kalan 97)". Admin Premium listesinde bunlar "elle açılmış premium" olarak görünür; kapatmak = "Premium'u Kapat".
- **Kontenjan sayacı — tek kaynak `lib/erken-uye-sayac.ts` (2026-10-26):** `dolu = ERKEN_UYE_BASLANGIC (52, sistem öncesi sahiplenmeler) + kaynak='otomatik' kayıt sayısı + kayıtsız geçen gün sayısı` (150'de durur). **Günlük kural (sahibinin kararı):** `ERKEN_UYE_SAYAC_TARIH` ('2026-10-26') gününden başlayarak biten her Türkiye takvim gününde hiç gerçek kayıt yoksa **bir yer kapanır**; kayıt olan günde ek düşüş yok. Bugün bitmeden sayılmaz. Ana sayfa bandı (`kontenjanOku`) ve `erkenUyeProVer` kota kontrolü **aynı** hesabı kullanır → kapanan yer gerçekten kapanır, ekrandaki "kalan" verilecek Pro sayısına eşittir. **Yalnız bandı azaltan ayrı bir sayaç yazma** — "Sayı canlıdır" yazan bantta gerçek dışı kıtlık yanıltıcı reklam olur. Kart alt notu kuralı söyler ("başvuru onaylanmayan her gün de bir yer kapanır").
- **"Tanıdığınız bir hekime gönderin" (Eki 2026):** bandın kontenjan kutusunun altında `components/ErkenUyeDavet.tsx` (`'use client'`). **WhatsApp** → `wa.me/?text=` hazır mesaj (telefonda uygulama açılır, kişi seçilir). **Instagram** → web'den DM'e metin gönderme adresi yok: telefonda `navigator.share` (sistem menüsünden Instagram seçilir), bilgisayarda mesaj panoya + `instagram.com/direct/inbox` yeni sekme. **Bağlantıyı kopyala** → mesaj + bağlantı. Mesaj gerçek `kalan` sayısını içerir; bağlantı ana sayfa `#erken-uye` (bölüme `id` verildi), kanal `utm_source=whatsapp|instagram|kopya&utm_medium=davet&utm_campaign=erken-uye`. Kontenjan kutusundaki `role="img"` yalnız sayaç kısmını sarar (düğmeler erişilebilir kalsın).
- **Kontenjan 150 (Eki 2026, sahibinin kararı; önce 100):** `ERKEN_UYE_KOTA` tek yerden — ana sayfa bandı, kutlama, e-posta ve admin notları buradan okur.
- **Ana sayfa bandı** `components/ErkenUyeKampanya.tsx` (hero ile koyu vitrin arası, `euk-` sınıfları — paneldeki kutlama `eu-` kullanıyor): başlık, gerçek Pro özellikleri (`ERKEN_UYE_OZELLIKLER`), "İşletmemi bulup sahipleneyim" → `/klinikler`, "Listede yoksa ekleyin" → `/katil`, sağda **150 noktalık canlı kontenjan** (dolu = `erken_uye_pro` `kaynak='otomatik'` sayısı, `app/page.tsx` → `getErkenUyeKullanilan`, service-role). **Tablo yoksa/okunamazsa bant gösterilmez** (o durumda Pro verilmiyor → vaat edilmez); kontenjan dolunca da gizlenir. Sayı gerçek veriden gelir — sabit/şişirilmiş "kalan" yazma (yanıltıcı reklam).
- **Bilinen sınır:** son sahip `release-claim` ile ayrılınca premium kapanır; kayıt kaldığı için aynı işletmenin yeni sahibi tekrar ücretsiz Pro almaz (gerekirse admin elle açar). Test: sahte PostgREST ile 10 senaryo (ilk/tekrar/zaten Pro/kayıt yok/'new'/100. ve 101./tablo yok/HTML kaçış); canlı veritabanı ve gerçek mail ile denenmedi.

### Bekleyen migration'lar (kullanıcı Supabase SQL Editor'da çalıştırmalı)
- `supabase/tek-seferlik/2026-11-27_cetin_bender_mukerrer_birlestir.sql` — Niğde çift profilini birleştirir (bkz. "Yeni İşletme Başvurusu → Mükerrer koruması"). Yeniden çalıştırmak güvenli.
- `supabase/migrations/2026-11-27_hekim_kurum_bagi.sql` — hekim ↔ kurum bağı + kurum talepleri (**şart**; yoksa kadro eski ad eşleşmesiyle çalışır, "Bize bildirin" kapalı). Ardından tek seferlik `supabase/tek-seferlik/2026-11-27_koru_mukerrer_birlestir.sql`.
- `supabase/migrations/2026-11-22_kaldirma_epostalari.sql` — kaldırma talebi sahiplerine elle gönderilen e-postaların kaydı + "e-posta istemiyor" (ret) listesi (**şart**; yoksa "Mail gönder" penceresinde yalnız "Kendime deneme gönder" çalışır, gerçek gönderim ve ret işareti kapalı). İki tablo; yeniden çalıştırmak güvenli.
- `supabase/migrations/2026-11-04_ozvelo_baglanti.sql` — **çalıştırıldı (2026-11-04)**. Yapay zekâ asistanı (Ozvelo) bağlantı ve olay tabloları.
- `supabase/migrations/2026-10-26_yorum_kurallari.sql` — yorum kuralları kabul zamanı/sürümü + "geliştirilebilir noktalar" (yoksa yorum yine kaydolur, bu alanlar saklanmaz).
- `supabase/migrations/2026-10-25_erken_uye_pro.sql` — ilk 150 işletmeye ücretsiz Pro + kutlama penceresi + ana sayfa bandı (**şart**; yoksa otomatik Pro verilmez, panel bozulmaz).
- `supabase/migrations/2026-10-25_web_baglantilari.sql` — `doktorlar.website` + `website2` (doktor/klinik/hastane). **Pro'ya kilitli** 2 web bağlantısı (ör. kişisel site + kurumun resmi randevu sayfası): panel "Website" ve "2. Web Bağlantısı" alanları (eczane hariç tüm türler), `update-entity` whitelist + `PRO_FIELDS`, profil **Kurum Bilgisi** kartında alan adı etiketiyle bağlantılar (yalnız `premium`) + sosyal ikonlar (Çalışma Saatleri kartından buraya taşındı); hero "Web Sitesi" düğmesi doktorda da çıkar. **Yoksa** Pro üye bu alanları yazınca kayıt "website kolonu veritabanında yok" ile reddedilir (diğer alanlar da kaydolmaz) — migration önce çalıştırılmalı.
- `supabase/migrations/add_booking_bekleme.sql` — Hekimhane Booking başvuruları (`talep` kolonu dahil) (**şart**; yoksa kayıtlar yalnız admin e-postasıyla gelir).
- `supabase/migrations/add_account_activations.sql` — **çalıştırıldı** (aktivasyon akışı için şart).
- `supabase/migrations/add_premium_column.sql` + `add_premium_subscriptions.sql` — Stripe akışı için **şart**. `add_premium_subscriptions.sql` daha önce çalıştırıldıysa **yeniden çalıştırılmalı**: eski sürümdeki `USING (TRUE)` SELECT politikası abone e-postalarını herkese açıyordu, yeni sürüm onu `DROP` eder.
- `supabase/migrations/add_whatsapp.sql` — `whatsapp text` kolonu (4 tablo). WhatsApp butonu bu alan doluysa görünür (telefonu körü körüne WhatsApp saymaz).
- `supabase/migrations/2026-10-26_yorum_onay.sql` — yorum onayı: yorumcu e-postası + belge talebi kayıtları (**şart**; yoksa yorumlar yine onay bekler ama e-posta kaydı ve belge isteği çalışmaz).
- `supabase/migrations/add_yorum_moderation.sql` — yorum şikayet/moderasyon kolonları (yukarıdaki akış için **şart**; çalıştırılmadan şikayet/gizleme çalışmaz).
- `supabase/migrations/add_bobath_contact.sql` — `doktorlar.email` + `doktorlar.contact_hidden` kolonları. Bobath terapistleri importu (`scripts/import-bobath.js`) ve gizli-iletişim akışı için **şart**. Çalıştırılmadan import commit edilemez.

### Özel Hastane Kadrosu — Özel Ömür Hastanesi (Eyl 2026)
- **Kayıt:** `klinikler` **k1270** "Özel Ömür Hastanesi" (Adana/Seyhan; slug eski İngilizce çeviri `adana-seyhan-special-lifetime-medical-center`, sahiplenilmiş). Hastane olduğu halde `klinikler`'de — taşınmadı (URL, sahiplik ve yorum bağları kırılırdı).
- **Kadro:** 27 hekim `doktorlar`'a (d4688–d4714), `clinic_name='Özel Ömür Hastanesi'`, kurumun il/ilçe/tel/konumu, `verified=false`. Kaynak: hastanenin kendi "Hekim Kadromuz" sayfası (yalnız isim/unvan/branş — **fotoğraflar kopyalanmadı/bağlanmadı**). Script: `node scripts/import-omur-hastanesi.js [--commit]` (idempotent: kurum+isim eşleşeni atlar). Bölüm adları sitedeki yerleşik branş yazımına eşlendi (ör. Dahiliye → İç Hastalıkları, KBB → Kulak Burun Boğaz Hastalıkları); diş hekimleri `Diş Hekimliği` → `/doktorlar` genel aramasında gizli, kadroda görünür.
- **Klinik profilinde kadro:** `/klinikler/[il]/[ilce]/[slug]` artık hastane sayfasıyla aynı sorguyla (Kas 2026'dan beri `kurum_tipi/kurum_id`, bkz. "Hekim ↔ Kurum Bağı") "Hekimler" sekmesini gösterir (`ProfilSayfasi` sekmesi `hastane || klinik`). O an eşleşen tek diğer klinik k174 Bartın Şehit Cem Kanbur ADSM (30 devlet diş hekimi — doğru).
- **Hekim → kurum bağlantısı:** `app/doktorlar/[slug]` önce `hastaneler`, bulamazsa `klinikler`'de **ad + il** eşleşmesi arar; birden çok eşleşmede bağlantı verilmez.
- **Yeni bir hastane kadrosu eklerken** bu script'i şablon al: kurum id'si, `KADRO` listesi ve `BRANS` eşlemesi değişir.

### Bobath Terapistleri (fizyoterapist kategorisi + gizli iletişim)
- **Amaç:** ~379 Bobath (fizyoterapist) terapisti; her biri kendi ilinde, ayrı kategori. E-posta/telefon **kayıtlı ama varsayılan gizli** (`contact_hidden=true`); kişi profilini sahiplenince otomatik açılır, admin de elle açıp kapatabilir.
- **Veri modeli:** `doktorlar`'a `spec='Fizyoterapist'`, `tags=['bobath-terapisti','Fizyoterapist']`, `email`, `contact_hidden=true`, `verified=false`, `clinic_name=null`. Standart `/doktorlar` aramasında **tag ile gizli** (4 sorguya `.not('tags','cs','{bobath-terapisti}')` eklendi — devlet/üniversite gibi).
- **Import:** `node scripts/import-bobath.js [--commit]` — kaynak `scripts/bobath-data.txt` (pipe: `konum|isim|email|telefon`). Konum→il/ilçe eşlemesi (ALANYA→Antalya, ÇORLU→Tekirdağ, İSTANBUK→İstanbul, "İL / İLÇE" ayrımı, yabancı yerler olduğu gibi); isim ön-eki (ERG./DKT.) temizlenir; Türkçe title-case; e-posta ile dedup. Migration çalışmadan commit **hata verir** (email/contact_hidden kolonu yok).
- **Sayfalar:** `/bobath-terapistleri` (il il + arama) ve `/bobath-terapistleri/[il]` (terapist kartları, gizli iletişim kilitli rozetle). Veri katmanı `lib/bobath.ts` (il bazında gruplar; `noStore`). Footer 'Diğer Sağlık'ta.
- **Gizli iletişim gating:** `ProfilSayfasi` `contactHidden` prop'u ile tel+email+Randevu butonunu gizler, "İletişim gizli" notu gösterir (`tel` yeniden atanarak tüm `{tel && ...}` noktaları otomatik kapanır). `/bobath-terapistleri/[il]` kartlarında da aynı.
- **HekimKart da aynı kurala uyar (Eki 2026):** `app/kart/[slug]/page.tsx` → `iletisimGizliMi()` hekimin `contact_hidden`'ı true ise `tel`'i **sunucuda** siler (sayfa kaynağına girmez, "Telefonla ara" çıkmaz). Eskiden kart bu işarete bakmıyordu; gizli hekimlerin numarası kartta açıktı. Yeni bir yerde hekim telefonu gösterirken bu işareti kontrol et.
- **Otomatik açılma:** `/api/admin/claim-action` onayında entity_type='doktor' ise `contact_hidden=false` (best-effort). **Admin elle toggle:** admin doktor listesinde e-postası olan satırlarda "Gizli/Açık" butonu → `/api/admin/toggle-contact`.
- `supabase/migrations/add_makale_gonderim.sql` — `blog_posts` onay akışı kolonları (panelden makale gönderimi için **şart**).
- `supabase/migrations/add_makale_placement.sql` — `blog_posts.show_homepage` kolonu (admin "Anasayfada öne çıkar" için **şart**; yoksa anasayfa öne çıkan bölümü boş kalır, graceful).
- `supabase/migrations/add_hekimkart_slug_gecmisi.sql` — `hekimkartlar.eski_sluglar text[]` (HekimKart adresi değişince eski bağlantıların yönlendirilmesi için **şart**; yoksa adres değişir ama eski link 404 verir — graceful).
- `supabase/migrations/add_doktor_meslek.sql` — `doktorlar`'a `uzmanlik_kurum`, `deneyim_baslangic`, `deneyimler jsonb`, `sertifikalar jsonb` (doktor "Mesleki Bilgiler" paneli + profil bölümü için **şart**; yoksa bölüm gizli kalır, graceful).

### DB Tabloları (Ağustos eki)
| Tablo | Açıklama |
|-------|----------|
| `randevu_talepleri` | Randevu talepleri (entity_type/id, ad_soyad, tel, email, tercih, mesaj, status: yeni/arandi/tamamlandi/iptal) |
| `claim_requests` | Sahiplenme/itiraz talepleri (status: pending/approved/rejected; email eşleşmesi = sahiplik) |
| `cekim_talepleri` | 360° çekim + randevu fallback |
| `email_aboneleri` | E-posta listesi (email, isim, tip, **kaynak**, entity...). **Unique constraint YOK** → upsert onConflict çalışmaz, **check-then-insert** kullan. |
| `account_activations` | Tek-kullanımlık şifre-belirleme token'ları (yalnızca service-role) |

---

## Sık Yapılan Geliştirici Hataları (Common Gotchas)

1. **Yanlış Supabase client:** Client component'te `supabase` (service role) yerine
   `createSupabaseBrowser()` kullanmak zorundasın — aksi halde cookie hatası alırsın.

2. **Event handler Server Component'e:** `onMouseEnter`, `onClick` gibi handler'lar
   `async` page component'lere yazılamaz. Çözüm: ilgili parçayı `'use client'` bileşenine taşı.

3. **`altKategoriSlug` uyumsuzluğu:** Hastalığa yeni bir `altKategoriSlug` değeri
   yazarken KATEGORILER dizisinde tanımlı olduğundan emin ol. Tanımlı değilse 404 verir.

4. **Türkçe kesme işareti:** `'PKOS'ta çalışır'` → string parse hatası.
   `\'` ile escape et: `'PKOS\'ta çalışır'`.

5. **`ciddiyeti` büyük harf:** `'Yüksek'` veya `'Orta-Yüksek'` geçersizdir.
   Sadece `'düşük'`, `'orta'`, `'yüksek'` (küçük harf).

6. **`tedaviSecenekleri` eksik `ikon`:** Her tedavi seçeneğinde `ikon` zorunludur.
   Unutulursa TS2741 hatası alırsın.

7. **Migration script'i root'tan çalıştır:**
   ```bash
   # Doğru:
   npm run migrate
   # Yanlış:
   cd scripts && node migrate-to-supabase.js
   ```

8. **CORS ve port:** Backend API varsa `localhost:3000`'in izinli olduğundan emin ol.
   Next.js varsayılan portu 3000'dir.

9. **`tour360url` kolonu eksikliği:** "Could not find the 'tour360url' column in schema cache"
   hatası alınırsa `supabase/migrations/add_tour360url.sql` SQL Editor'da çalıştırılmamış demektir.
   Ardından `NOTIFY pgrst, 'reload schema';` çalıştır.

10. **`tour360url` alanına iframe kodu girilmesi:** Düz URL veya `<iframe src="...">` kodu
    kabul edilir. `extractTourSrc()` fonksiyonu her iki formatı da işler.
    Panel formunda `type: 'textarea'` kullanılır (`type: 'url'` değil) — uzun kodlar için.

11. **Profil sayfası `force-dynamic`:** 4 detay sayfası `export const dynamic = 'force-dynamic'`
    ile işaretlidir. Bu, Next.js fetch cache'ini devre dışı bırakır; Supabase'den her zaman
    taze veri çekilir. Kaldırılırsa eski/stale veriler görünebilir.

---

## Gelecek Geliştirme Fikirleri

**Kısa vadeli (düşük efor):**
- Hastalık rehberine client-side arama/filtreleme
- Doktor detay sayfasında uzmanlık alanına göre benzer doktorlar
- Eczane sayfasında nöbetçi / değil rozeti

**Orta vadeli:**
- Doktor-Klinik eşleştirme (çalıştığı klinikle ilişkilendirme)
- Kullanıcı yorumları moderasyon paneli
- İşletme profili fotoğraf yükleme (Supabase Storage)
- SEO: `schema.org/MedicalCondition` structured data

**Uzun vadeli:**
- Nöbetçi eczane için konum bazlı otomatik güncelleme
- Çok dilli destek (TR/EN)
- İşletme sahiplerinin analitik dashboard'u (profil görüntülenme, tıklanma)
- Mobil uygulama (React Native + aynı Supabase backend)

---

## Veri Akışı Özeti

```
Ziyaretçi
    ↓
Next.js Server Component (app/*/page.tsx)
    ↓
Supabase sorgusu (lib/supabase.ts veya supabase-server.ts)
    ↓
TypeScript tipleri (lib/types.ts)
    ↓
Server Component'te render veya Client Component'e prop olarak geçilir
    ↓
Kullanıcıya sayfa gösterilir

Auth gerektiren işlemler:
    ↓
middleware.ts → session kontrolü → /panel erişimi veya /giris yönlendirmesi
```

### Uyum Güncellemeleri — profil kutusu, kaldırma akışı, aydınlatma metinleri (Eki 2026)
- **Kaynak:** Claude Docs belgesi "Hekimhane Uyum Güncellemeleri ve Site Metinleri" (21 maddelik liste + metinler). Kod tarafı yapıldı; operasyon/avukat maddeleri (İYS kaydı, VERBİS, yurt dışı aktarım envanteri, veri kaynağı envanteri, Pro sözleşme eki, avukat kontrolü) **yapılmadı**.
- **Metinler tek kaynak `lib/uyum.ts`** (client-safe): kutu başlıkları (`sahiplenKutusu`), yönetiliyor/derlenmiş notları, rozet açıklaması (`rozetAciklamasi`), `YORUM_NOTU`, `FOOTER_BILDIRIMI`, `PANEL_MODERASYON_NOTU`, `yasakIfade()`, `saglikRizaMetni()`, `UYUM_SURE` (belge inceleme 2 iş günü, kaldırma 30 gün / tipik 3 iş günü, onay bağlantısı 72 saat), `AYDINLATMA_YOL`. Aynı cümleyi başka yerde yazma.
- **Profil (`ProfilSayfasi`):** sahiplenilmemişte "Bu profil size mi ait? / Bu kliniğin yetkilisi misiniz?" kutusu, **üç eşit düğme** (sahiplen · bilgileri düzelt · kaldırılmasını iste; `.sahiplen-kutu--uclu`, "kaldır" soluk/küçük yapılmaz) + aydınlatma ve "hatalı bilgi bildir" bağlantıları; sahiplenilmişte kutu yerine "yönetilmektedir … Bildirin" satırı. Sol kolonun en üstünde sahiplenilmemiş notu (kamuya açık kaynak + teyit önerisi). Mühür/çip etiketi "Sahiplenilmiş" + rozet açıklaması ("nitelik değerlendirmesi değildir"). Yorumların üstünde `yorumNotu`. **Ücret bilgisi profilden, liste kartından ve panel formundan kaldırıldı** (`fee` `update-entity` whitelist'inden de çıktı; kolon duruyor).
- **Sayfalar:** `/bilgileri-duzelt?id&type` (doktor/yetkili; e-posta zorunlu), `/hatali-bilgi?id&type[&konu=yorum]` (hasta; tek seçimli konu listesi, e-posta isteğe bağlı) → `POST /api/profil/bildirim` → `cekim_talepleri` (`isletme_turu='bilgi-duzelt'|'hatali-bilgi'`, DDL yok) + admin maili. Ortak form `components/uyum/BildirimForm.tsx`, iskelet `components/uyum/ProfilFormSayfasi.tsx`, özet `lib/profil-ozet.ts`.
- **Kaldırma akışı (2026-10-26'dan beri YÖNETİCİ KARARI):** `/profil-kaldir?id&type` → `POST /api/profil/kaldir` (**kaldırma nedeni ≥10 karakter + Türkiye cep telefonu zorunlu**, `cepTelefonu()` → `05XXXXXXXXX`) → `lib/profil-kaldirma.ts`. Profil **yayında kalır**; talep admin **Kaldırma Talepleri** sekmesine düşer (`app/admin/KaldirmaTab.tsx`, `/api/admin/kaldirma`, kırmızı rozet). İşletme satırına `duraklat_at = talep + 48 saat` yazılır → o an geçince 4 detay sayfası `profilYayindaDegil(row)` (`lib/uyum.ts`) ile 404 verir — **cron beklenmez**. Cron `/api/cron/kaldirma-zamanasimi` (günlük, vercel.json) ve admin listesi açılışı `kaldirmaZamanAsimi()` ile talebi `duraklatildi` yapar, `gizli=true` yazar, admin + talep sahibine mail atar, süresi geçen yedekleri boşaltır. Kararlar: **Neden sor** (talep sahibine soru maili, replyTo admin, `soru_metni` kayıtlı) · **Şimdi duraklat** · **Yayında tut** (reddet; `gizli=false`, `duraklat_at=null`, isteğe bağlı notla mail) · **Kaldır** (silmeden ÖNCE `kaldirilan_profiller.yedek = {kayit, yorumlar, claims}` yazılır; yedek yazılamazsa **silinmez**; `yedek_silinme` = +`UYUM_SURE.kaldirma_yedek_gun` (30) gün). "Kaldırılan Profiller" filtresinde **Geri yükle** (`profilGeriYukle`: kayıt + yorumlar + sahiplik geri yazılır, aynı id/slug). E-postadaki bağlantı (`/profil-kaldir/onay`) artık **yalnız e-postayı doğrular** (`email_dogrulandi_at`), hiçbir şeyi silmez. **Migration ŞART:** `supabase/migrations/2026-10-26_kaldirma_karari.sql` (`duraklat_at` ×4, talepte `karar_son/email_dogrulandi_at/duraklatildi_at/soru_*/karar_*`, kaldırılanlarda `yedek/yedek_silinme/talep_id/geri_yuklendi_at`; eski akışta anında gizlenmiş bekleyen profilleri yayına geri alır). Yoksa: talep yine kaydolur, profil gizlenmez, "Kaldır" yedek yazamadığı için silmez. **Tuzak (eski akış):** 2026-10-25–26 arasında onay bağlantısı tıklanan profiller yedeksiz silindi (ör. d3192 Yavuz Kaya; elle geri yükleme: `supabase/tek-seferlik/2026-10-26_geri_yukle_d3192_yavuz_kaya.sql`). Yedek süresi (30 gün) avukat onayı bekler; aydınlatma metni buna göre yazıldı.
- **Sahiplenme formu:** Kullanım Şartları kutusu zorunlu; aydınlatma yalnız bağlantı (kutu yok); ticari ileti izni **kanal kanal, ayrı, işaretsiz** (e-posta/SMS/telefon) → `claim_requests.role` sonuna "İletişim izni: …"; `/api/abone` yalnız e-posta izni varsa `izin:true` ile çağrılır (eski sessiz abone kaydı kalktı). Doğrulama kodu (OTP) ve belge yükleme **yapılmadı** — admin incelemesi sürüyor.
- **Randevu:** not alanı yalnız ayrı **sağlık verisi açık rıza** kutusu işaretliyse gönderilir (`saglik_rizasi`; sunucu rızasız notu hiç kaydetmez); onay metni `/aydinlatma/hasta`'ya bağlanır. İşletmeye giden randevu mailinin altında aydınlatma + sahiplen/düzelt/kaldır bağlantıları (şablon 4; Pro/kampanya cümlesi EKLENMEZ — ticari ileti olur).
- **Sıralama:** `profilSirasi` ve `/klinikler` `getHepsi` **Pro'yu sıralamadan çıkardı** (profil puanı → hasta puanı). Liste kartlarında PremiumBadge/PREMIUM rozeti/altın çerçeve kalktı — Pro ile ücretsiz aynı görünür; `PremiumBadge.tsx` dosyası duruyor (kullanılmıyor). Footer'daki "Ücretli paketler sıralamayı etkilemez" cümlesi buna dayanır; Pro'yu sıraya geri eklersen cümleyi kaldır.
- **"Önerilen diş hekimleri" kalktı (Eki 2026):** sitede hiçbir hekim "önerilen / tavsiye edilen" diye sunulmaz. `components/PremiumHekimler.tsx` (hastalık + çocuk diş sayfalarının altı) artık **yalnız profilinde sayfanın uzmanlığını belirten** Pro üyeleri listeler; başlık "X alanında hizmet veren diş hekimleri" (genel "Diş Hekimliği"nde "Bu konuda hizmet veren…"), eşleşen üye yoksa "Hekimhane Pro üyesi diş hekimleri" — eşleşmeyen klinik eşleşiyormuş gibi gösterilmez. Açıklama "öneri, tavsiye ya da nitelik değerlendirmesi değildir" der. Kartlar kompakt (`pk-` sınıfları, `app/globals.css`): ad 2 satır (uzun "Ad / Kanal Tedavisi / …" adları `/`'tan kesilir, tam ad `title`'da), ilk uzmanlık + "+N", konum ve puan birer satır, iki küçük düğme; 3 kart ~180px yükseklik, eskiden ~600. **Yeni bir yerde hekim listelerken "önerilen/tavsiye" başlığı yazma.**
- **Pro metinleri:** "öne çık / üst sıra / görünürlük / rakip / daha fazla hasta" ifadeleri `/pro`, blog yazısı ve iletişim sayfasından temizlendi; `/pro` fiyat kutusunda "Pro sırayı/görünürlüğü değiştirmez; sahiplenme, güncelleme, yanıt ücretsiz" cümlesi. Pro **muayenehane yönetim aracı** olarak anlatılır.
- **Panel:** Profilimi Düzenle başlığı altında mevzuat notu; `update-entity` `bio/name/clinic_name` içinde `yasakIfade()` (en iyi, garanti, kampanya, indirim, ₺/TL tutar, önce/sonra) → 400 ve ifade adı. Önce/sonra fotoğrafı ve hasta teşekkürü için görsel moderasyon **yok**.
- **Aydınlatma:** `/aydinlatma/profesyoneller`, `/aydinlatma/hasta` (`YasalSayfa`, `guncelleme` prop'u). Künye `lib/sirket.ts`'ten: `mersis`, `kep`, `adres` boş → cümleden düşer; `editorAd` boşken footer "Editör" satırı çıkmaz. **Avukat kararı bekleyen ifadeler:** kaldırılanlar listesi saklama süresi, randevu/sohbet saklama süreleri (amaçla sınırlı genel ifade yazıldı), tedarikçi ülkeleri (Supabase bölgesi doğrulanmalı).
- **Footer:** `FOOTER_BILDIRIMI` paragrafları + son güncelleme + bağlantı satırı tüm sayfalarda; Yasal sütununda iki aydınlatma metni.
- **Önizleme (anahtar yokken):** `.claude/launch.json` → `hekimhane-onizleme-mock` (port 3106, `NEXT_PUBLIC_SUPABASE_URL=http://localhost:3999`) + scratchpad'de küçük PostgREST taklidi.

### Profil Düzenle — profil fotoğrafı ilk sekmede (Eki 2026)
- **Profil Bilgileri** sekmesinin en üstünde `app/panel/ProfilFotoKarti.tsx`: büyük önizleme (doktorda yuvarlak, işletmede yuvarlatılmış kare) + kamera/artı rozeti, "İyi bir profil, iyi bir fotoğrafla başlar." başlığı, neden önemli olduğunu anlatan 3 madde (güven · ilk görünen görsel · ipucu), klinik/doktorda "+10 profil puanı" (`lib/profil-puani.ts` ana görsel kalemiyle aynı). Kartın tamamı sürükle-bırak alanı; telefonda dokununca sistem seçicisi (kamera / arşiv, `accept="image/*,.heic,.heif"`). Metin telefonda/dokunmatikte "Dokunun; fotoğraf çekin…" olur.
- **Seçilince hemen kaydedilir:** `EditProfileTab` → `profilFotoYukle` (önce `dosyayiHazirla` ile JPEG'e küçültür) → `/api/panel/upload-photo` → `profilFotoKaydet` yalnız `{logo|photo}` alanını `update-entity`'ye yazar; formdaki diğer kaydedilmemiş değişikliklere dokunmaz, `entityData` da güncellenir ("Sıfırla" fotoğrafı geri almaz). "Kaldır" da hemen kaydeder. Fotoğraflar sekmesindeki eski küçük kutu (URL ile ekleme dahil) aynen duruyor, aynı alanı kullanır.
- **Test:** bileşen geçici önizleme sayfasında (silindi) boş/yükleniyor/kaydedildi durumları, masaüstü + 375px (taşma yok) denendi. Panel içindeki gerçek yükleme + kayıt canlıda denenmedi.

### Profil Düzenle — Apple dili form (Eki 2026)
- **Ham `<select>` yok:** Safari `<select>`'te padding'i yok sayıp küçük gri yerel kutu çiziyordu (İl/İlçe/Tür). Yerine `app/panel/FormParcalari.tsx` → `SecimKutusu`: masaüstünde tetikleyicinin altında menü (12'den uzun listede arama, seçili satır ortada + solda ✓, ok/Enter/Esc, aramasızda harfe basınca atlar), ≤640px'te **alttan açılan sayfa** (büyük satırlar, "Bitti", arka plan kaymaz). Menü `createPortal` + `position:fixed` (form kartı `overflowX:hidden` — absolute menü kırpılırdı); kaydırmada yeniden konumlanır, altta yer yoksa yukarı açılır. Listede olmayan kayıtlı değer korunur.
- **Diğer parçalar:** `Segment` (iOS bölümlü seçim: Kurum türü, WhatsApp; ≤480px'te yazı iki satıra iner, kesilmez), `SecenekKartlari` (başlık+açıklamalı kart: hekim "Telefon ve e-postam" Görünür/Gizli), `AnahtarSatir`/`Anahtar` (ayarlar listesi + iOS anahtarı: 24 saat açık, online randevu, acil hasta kabulü, gün aç/kapa), `BolumBaslik`/`Grup` (iki tonlu başlık: "**Konum.** <gri>Hastalar sizi kolayca bulsun.</gri>").
- **Profil Bilgileri sekmesi gruplu:** Kimlik/İşletme (foto kartı, ad, tür) → Konum (il, ilçe, adres, Haritalar; hekimde çalıştığı kurum) → İletişim (telefon, web, 2. bağlantı, hekim e-posta + görünürlük, WhatsApp) → Hakkında (klinik/hekim `bio`, klinikte sayaç) → Çalışma saatleri (gün satırları, telefonda Pzt/Sal/Çar/Per/Cum/Cmt/Paz) → Sosyal medya. Alanlar ve kayıt mantığı değişmedi; yalnız yerleşim + görünüm.
- **Ortak alan stili `EditProfileTab` içinde:** `INP` (48px, 15px, `#D2D2D7` ince kenar, 12px köşe; odakta lacivert kenar + 4px halka), `KAPALI_ALAN` (Pro kilitli), `LBL` (13px/600, cümle düzeni — BÜYÜK HARF yok). Stiller `app/globals.css` → "Panel profil formu" (`pf-`). Bölüm sekmeleri iOS bölümlü kontrol görünümü (`.pf-sekmeler`), Kaydet/Sıfırla/Önizle hap biçimli. **Bu formda yeni alan eklerken** etiket cümle düzeninde, seçim için `SecimKutusu`/`Segment`, aç-kapa için `AnahtarSatir` kullan.
- **Test:** sahte Auth + PostgREST ile panel yerelde açıldı (klinik + hekim): il arama + Enter, ilçe sıfırlanması, saat menüsü, telefonda alttan sayfa + seçim, 375px'te taşma yok, kesilen segment yazısı yok. Gerçek kayıt (Kaydet) canlıda denenmedi.

### Yapay Zekâ Asistanı — Ozvelo bağlantısı, Hekimhane tarafı (Kas 2026)
- **Kaynak:** Claude Docs belgesi "Hekimhane Hekimler İçin Yapay Zeka Asistanı: Sayfa Kurgusu ve Ozvelo Entegrasyonu". Bu turda yalnız **bağlantı altyapısı** yapıldı; ana sayfa satış sayfası sırada (önce ayrı, aramada görünmeyen adreste — bağlantı çalışmadan "profiliniz güncellenince asistan güncellenir" vaadi doğru olmaz).
- **Sözleşme `docs/ozvelo-partner-baglantisi.md`** — adresler, alanlar, imzalar, olaylar. Değişiklik önce orada. **Ozvelo tarafı yazıldı (2026-11-04, ayrı oturum, yerelde 53 adımlık uçtan uca deneme; canlıda değil)** — durum, Ozvelo env adları ve sözleşmeden sapmalar belgenin "Ozvelo tarafının durumu" bölümünde. Ozvelo klasörü git deposu değil.
- **Kod `lib/ozvelo/`:** `ayar.ts` (env, HMAC imza `t=…,v1=…` bağlam önekleriyle: `hk-ozvelo-istek` / `hk-ozvelo-olay` / `hk-ozvelo-jeton`; 5 dk jeton; `donusAdresiGecerli` yalnız Ozvelo kökü + `/partner/`), `esleme.ts` (profil → Ozvelo verisi, saf), `senkron.ts` (PUT/DELETE, eşitleme, kapatma, toplu, erişim, widget kodu).
- **Env (dördü) — Ozvelo tarafı hazır olmadan Vercel'e girilmez** (girilirse hekim "Asistanı aç"a basar, gönderim düşer, "Eşitlenemedi" görür): `OZVELO_API_URL`, `OZVELO_PARTNER_ANAHTARI`, `OZVELO_IMZA_SIRRI` (≥32), `OZVELO_SITE_URL` (varsayılan ozvelo.com). Biri eksikse `ozveloAcik()` false → hiçbir istek gitmez, panel "Çok yakında" + /booking#demo der.
- **Önbellek tuzağı (düzeltildi):** `ozveloIstemcisi()` `global.fetch` ile `cache:'no-store'` kullanır ve Ozvelo rotaları/sayfası `fetchCache = 'force-no-store'` taşır. Yoksa Next 14 Data Cache gece görevinin "aktif bağlantılar" listesini ilk okumadaki hâliyle saklıyor, sonraki gecelerde hiçbir işletme gönderilmiyordu (`gonderilen: 0`; Ozvelo oturumu buldu, burada yeniden üretilip düzeltildi). Bu modüle yeni okuma eklerken bu istemciyi kullan.
- **Opt-in:** asistan yalnız panelde **açık aktarım onayıyla** açılır (`etkinlestir`, `aktarim_onay_at`) — belge "sahiplenince otomatik" diyordu; her sahiplenmede kişinin verisini üçüncü sisteme göndermemek için bilinçli değişiklik. Yalnız klinik + doktor; yalnız onaylı sahip/yönetici (insan asistan rolü `status='asistan'` erişemez).
- **Ne gider / gitmez:** ad, uzmanlık, hizmetler (doktorda iç etiketler — `devlet-dis-hastanesi` gibi tireli — elenir), hastalıklar, konum, iletişim, saatler, diller, tanıtım, eğitim, fotoğraflar (gps-cs hariç), randevu ayarı, sahip e-postası. **Hasta verisi, yorum, puan, Pro gitmez.** `contact_hidden` hekimde telefon/WhatsApp/e-posta `null`.
- **Eşitleme:** `update-entity` sonunda `profilDegisti` (≤4 sn, etkin değilse tek okuma); veri özeti (`son_ozet`) aynıysa gönderilmez. Hata → `durum='hata'`, 5 dk→6 sa geri çekilme; panel sekmesi açılınca vakti gelen yeniden denenir; cron `/api/cron/ozvelo-senkron` (02:00 UTC) aktiflerin tamamını zorla gönderir. İşletme satırı silinmişse kapatır. **Ozvelo hatası profil kaydını asla düşürmez.**
- **Kapatma:** panel "Asistanı kapat", `claimedEsitle` → `sahipVar===false` (son sahip ayrıldı: `sahiplik-bitti`), Ozvelo olayı `isletme.kapatildi`. Sahiplik devredilince Ozvelo hesabı eski sahipte kalır (v1 sınırı).
- **Şifresiz geçiş:** `POST /api/panel/ozvelo/gecis` (yalnız çerez oturumu, MCP iç başlığı değil) → `{url: OZVELO_SITE_URL/partner/hekimhane/giris?jeton=…}`; panel yeni sekmeyi tıklama anında açar (açılır pencere engeli).
- **"Hekimhane ile giriş yap":** sayfa `app/ozvelo/giris/page.tsx` (`?donus=&durum=`, noindex). Oturum yoksa `/giris?tip=isletme&redirect=…`; varsa jetonla (işletmeler + asistan durumu) Ozvelo'ya 307.
- **Gelen olaylar:** `POST /api/ozvelo/olay` (`X-Ozvelo-Imza`): `randevu.olusturuldu` → `randevu_talepleri` (tercih "Yapay zekâ asistanı · …", `mesaj` yalnız `saglik_rizasi:true`, e-posta gönderilmez), `randevu.durum` (onaylandi→arandi, reddedildi/iptal→iptal, tamamlandi), `isletme.kapatildi`. `olay_id` tekilliği `ozvelo_olaylari`; hata olursa olay kaydı geri alınır ki Ozvelo yeniden gönderebilsin.
- **Panel:** İşletmem → **Yapay Zekâ Asistanı** (`app/panel/YapayZekaAsistaniTab.tsx`, ikon `spark`): aktarılan bilgiler listesi + onay kutusu → durum rozeti (Çalışıyor/Hazırlanıyor/Eşitlenemedi/Kapalı), "Şimdi eşitle", "Asistanımı yönet", "Sitenize ekleyin" kodu (`widget.js?k=<widget_anahtari>`), "Asistanı kapat". İnsan asistanların "Asistanlar" sekmesiyle karışmasın diye ad "Yapay Zekâ Asistanı".
- **Migration (çalıştırıldı 2026-11-04):** `supabase/migrations/2026-11-04_ozvelo_baglanti.sql` (`ozvelo_baglantilari`, `ozvelo_olaylari`; RLS açık, politika yok). Yoksa panel "altyapı kuruluyor" der, olay rotası 503.
- **Panel → Dijital Asistanlar grubu** (İşletmem'den sonra): Yapay Zekâ Asistanı (`yzasistan`) · E-posta Asistanı (`epostaasistan`) · Randevu Talebi Asistanı (`randevuasistan`) · Soru-Cevap (`sssasistan`). Alt sayfalar `app/panel/DijitalAsistanlar.tsx` → `AsistanBolumuTab`. **Görünürlük:** grup yalnız onaylı klinik/hekim sahip-yöneticisine; Ozvelo ayarları yoksa (`acik:false`) menüde yalnız Yapay Zekâ Asistanı ("Çok yakında") — boş "yakında" sayfaları menüyü doldurmasın. Asistan kapalıyken alt sayfalar ne işe yaradığını anlatıp kurulum sayfasına götürür. Durum `useAsistanDurumu` ile; PanelPage'de bu kanca **`if (loading) return`'dan önce** (kanca sırası hatası yaşandı).
- **İçerik Ozvelo'dan, saklanmaz:** `GET /api/panel/ozvelo/ozet?entity_id=` → Ozvelo `GET /isletmeler/{dk}/ozet` (sözleşme 4b). `ozetSuz` sayıları sınırlar, metni kısaltır, kişi adını "Ad S." yapar, bilinmeyen durumu `bekliyor` sayar, tanımsız alan geçmez. Ulaşılamazsa "şu an alınamadı" + tekrar dene.
- **Ozvelo markası:** yatay logo `public/brand/ozvelo-lockup.svg` (Ozvelo sitesindeki dosyanın aynısı, üst veri temizlendi) → `OzveloLogo`, "Ozvelo'ya giriş" kartının başında; simge `OzveloIsaret` (Ozvelo `brand.tsx` Mark çizimi, `useId` ile tekil gradyan) tüm Ozvelo'ya giden düğmelerin içinde. Ozvelo logosu değişirse bu iki yeri güncelle.
- **"Ozvelo'ya giriş yap":** ortak `OzveloyaGit` (`hedef`: genel/gelen-kutusu/eposta/randevular/soru-cevap/bildirimler/asistan, jetonda `hedef`; bilinmeyen → genel). Yapay Zekâ Asistanı sayfasında ayrı "Ozvelo'ya giriş" kartı + "Dijital asistanlarınız" listesi (sosyal medya "Yakında").
- **Profil formu notu** (`AsistanBilgiNotu`, klinik/hekim): asistan açıkken "Bu bilgiler yapay zekâ asistanınızı doğrudan bilgilendirir" + son güncelleme (gönderilemediyse kırmızı not); kapalıyken "açarsanız bilgilendirir"; bağlantı kurulmamışsa **not çıkmaz** (doğru olmayan vaat yok). Kayıttan sonra yenilenir.
- **Kullanım kararları:** randevu talepleri tek yerde kalır (Hekimhane Randevu Talepleri; asistan sayfası özet + oraya düğme), ad/adres/saat yalnız Profilimi Düzenle'den değişir (Ozvelo sayfaları bunu söyler). İnsan çalışanlar için "Asistanlar" sekmesinin adı sahibinin kararıyla **"Ekip"** oldu (Hesap grubu); içerideki rol adı (asistan) aynı.
- **Test:** sahte PostgREST + Auth + Ozvelo tek sunucuda (scratchpad, oturuma özel) + `hekimhane-ozvelo-3113` önizlemesi: 45 senaryo geçti (yetki, onay, alan süzme, değişmeyen veri, gizli iletişim, Ozvelo hatası, yeniden deneme, cron, geçiş ve giriş jetonları, yabancı dönüş adresi, olaylar + tekrar, kapatma, son sahip ayrılınca kapanma) + panel görünümü masaüstü/375px. **Gerçek Ozvelo ve canlı veritabanıyla denenmedi.**

### Deneme Hesabı — hekimlere gösterilecek örnek profil + panel (Kas 2026)
- **Ne:** Ankara/Çankaya'da "Lilly Diş Kliniği" (`klinikler` **`kdeneme1`**, slug `deneme-lilly-dis-klinigi`, `type='Diş Kliniği'`, premium + sahiplenilmiş). Profil üstünde "Bu bir deneme profilidir" bandı (`components/DenemeBandi.tsx`), noindex, JSON-LD yok. Telefon/WhatsApp **bilerek boş** (gerçek birinin numarası olabilirdi), adres "temsili", örnek hasta telefonları 0500… , hiçbir örnek kayıtta e-posta yok.
- **Tek kaynak `lib/demo.ts`** (client + server + middleware ortak; sunucu importu KOYMA): `DEMO_KLINIK_ID`, `DEMO_KULLANICI_ID` (sabit Auth kimliği), `DEMO_EPOSTA` (deneme.hesap@… — bu adrese mail gitmez), `DEMO_METIN`, `demoMu()`, `demoYazmaKapali(yol, metot)`. Sunucu tarafı `lib/demo-sunucu.ts`: `demoSifirla`, `demoDurumu`, `demoAnahtarGecerli`, `demoGirisKodu`.
- **Listelerden gizli:** herkese açık her `from('klinikler').select(…)` sorgusuna `.neq('id', DEMO_KLINIK_ID)` eklendi (ana sayfa, /klinikler tüm modlar + sayaçlar + harita, il/ilçe sayfası, diş tedavileri, arama, AI yardım, site haritası + sitemap, PremiumHekimler, sayaçlar). **Yeni bir yerde klinik listelerken aynı filtreyi ekle.** İl/ilçe/uzmanlık RPC sayaçları (`klinik_il_counts` vb.) deneme kaydını sayar → Ankara/Çankaya sayacı 1 fazla (DDL'siz düzeltilemez, zararsız).
- **Giriş (şifresiz):** admin → **Deneme Hesabı** sekmesi (`app/admin/DenemeHesabiTab.tsx`, `/api/admin/demo` GET/POST `kur|yeni-baglanti`) bağlantıyı verir: `/deneme-hesabi?k=<anahtar>` (noindex). Sayfadaki form `POST /api/deneme-hesabi/giris` → anahtar doğrulanır (`app_metadata.deneme_anahtar`, sabit zamanlı) → `admin.generateLink('magiclink')` ile e-postasız tek kullanımlık kod → `verifyOtp({token_hash})` oturum çerezini yazar → `/panel`. Şifre hiçbir yerde tutulmaz/paylaşılmaz (her sıfırlamada rastgele yenilenir); biri e-postayı değiştirirse giriş anında geri alınır. "Yeni bağlantı" eski bağlantıyı geçersiz kılar. IP başına 10 dk/20 deneme.
- **Kısıtlama iki katmanlı:** (1) `middleware.ts` oturum token'ındaki `sub` deneme kimliğiyse kapalı yazmalara **403** `{error, deneme:true}` (imza burada doğrulanmaz ama yalnız ENGELLEMEK için kullanılır; token'la oynanırsa rota `getUser()` ile reddeder — denendi, 401); (2) `lib/panel-oturum.ts` `dogrulanmisOturum` doğrulanmış kimlikle aynı kuralı uygular (oturum yok sayılır). Korumalı önekler `/api/panel/`, `/api/kart`, `/api/stripe/`, `/api/hesap/`, `/api/claim`, `/api/admin/`; **izinli yazmalar** `IZINLI_YAZMA`: randevu-talepleri, randevu-ekle, update-entity, reply-yorum, hasta-notu, hasta-islem, hasta-sil, erken-uye. **Yeni bir panel rotasını izinliye eklemeden önce** deneme işletmesi için e-posta/dosya/ödeme/davet üretmediğinden emin ol.
- **Rota içi korumalar:** `update-entity` deneme profilinde yalnız `DEMO_DUZENLENEBILIR` alanlarını yazar (ad, telefon, adres, bağlantılar, görseller, randevu e-postası sessizce düşer — profil gerçek bir hekim gibi gösterilemesin); `randevu-ekle` ve `hasta-notu` e-postayı atar; `/api/randevu-talebi` deneme profilinde kaydeder ama e-posta saklamaz, bülten/bildirim yok (`{ok, deneme:true}`); `/api/yorum` deneme profiline 403.
- **Gece sıfırlaması:** `/api/cron/demo-sifirla` (vercel.json `0 0 * * *` = 03:00 TR; kurulmamışsa atlar) → `demoSifirla`: işletme satırı upsert (eksik kolonu atıp yeniden dener), `claim_requests`'te yalnız deneme sahipliği, `randevu_talepleri/yorumlar/hastalar/hasta_islemleri/hasta_dosyalari/hekimkartlar` deneme kayıtları silinip örnekler (7 talep, 3 yorum, 2 hasta kartı) yeniden yazılır. Tüm silmeler `entity_id = kdeneme1` ile sınırlı. Bağlantı anahtarı değişmez. DDL yok. **Önbellek tuzağı (yakalandı):** cron GET rotası olduğundan Next 14 Data Cache içindeki DELETE isteklerini önbellekten yanıtlıyordu → silmeler gitmiyor, örnekler her gece katlanıyordu. `demoIstemcisi()` `cache:'no-store'` fetch kullanır, dört deneme rotası `fetchCache = 'force-no-store'` taşır ([[nextjs-datacache-filter-stale]]).
- **Bilinen sınırlar:** panel tarayıcıdan doğrudan Supabase'e yazdığı tek yer yorum yanıtı (`YorumYanitla`, deneme yorumu — zararsız); deneme oturumu panelde Pro olduğu için "Aboneliği Yönet" düğmesi görünür ama 403 alır; aynı tarayıcıda açık gerçek oturum deneme girişiyle kapanır (sayfa söyler).
- **Test:** sahte PostgREST + Auth (scratchpad) + `hekimhane-deneme-3114` önizlemesi: kurulum, geçerli/geçersiz/yenilenmiş anahtar, giriş → panel bandı, 14 kapalı rota 403, izinli rotalar 200, kilitli profil alanları, e-postasız randevu, yorum 403, listeler/arama/site haritası/ana sayfada görünmezlik, gece sıfırlaması, 375px taşma yok. **Gerçek Supabase'te denenmedi** (özellikle `generateLink` + `verifyOtp` ve sabit `id` ile `createUser`).

### Kaldırma talebi sahibine dostça e-posta — "Mail gönder" (Kas 2026)
- **Nerede:** admin → Kaldırma Talepleri → her talep kartında (açık + sonuçlanan) ve **Kaldırılan Profiller** satırında "Mail gönder" (gönderildiyse "Tekrar mail gönder" + yeşil "Mail gönderildi: tarih · şablon (toplam n)"). Pencere `app/admin/KaldirmaMailPenceresi.tsx`: şablon seç → konu + metin düzenle → canlı önizleme → **Kendime deneme gönder** (yalnız `ADMIN_EMAIL`'e, `[Deneme]` konulu, kayıt yazmaz) / **Gönder**. `page.tsx`'e dokunulmadı.
- **Şablonlar tek kaynak `lib/kaldirma-sablonlari.ts`** (client-safe; önizleme ve giden e-posta aynı `epostaGovdesi()`): bağlam talep durumundan (`baglamBul`: bekliyor/duraklatildi → `acik`, kaldirildi → `kaldirildi`, diğer → `yayinda`). `veda` (dostça son mesaj), `ozellik` (ücretsiz olanlar), `davet` (geri dönüş), `alternatif` (kaldırmak yerine sahiplenip yönetmek; profil yayındaysa), `serbest`. Geri dönüş cümlesi: yedek varsa "{tarih}'e kadar yorumlarıyla saklanıyor, yanıtlayın geri yükleriz", yoksa `/katil`; yayındaysa `/sahiplen?id&type`. Düz metin → HTML: boş satır paragraf, "• " madde, http(s) bağlantı; bağlantılar ham metinde ayrılıp her parça ayrı kaçışlanır.
- **Metin kuralı (kullanıcı kararı 2026-11-22):** yalnız kodda olan özellikler. Instagram/Facebook/LinkedIn **Pro'ya kilitli** (`PRO_FIELDS`) → "ücretsiz" yalnız ilk kullanıcı kontenjanıyla anılır; `kontenjanOku` okunamaz ya da `kalan=0` ise Pro cümlesi şablondan kendiliğinden düşer. Randevu talebinin doğrudan e-postaya gelmesi yalnız **sahiplenilmiş** profilde (şablon "sahiplendiğinizde" der). Öne çıkma/sıralama vaadi yazma.
- **Düzenlenemeyen alt not** (sunucu ekler): "talebinizde verdiğiniz adrese yalnızca bir kez gönderiyoruz… başka e-posta göndermeyeceğiz" (açık talepte: "talebiniz geçerli, kararımızı ayrıca bildireceğiz") + Profesyoneller Aydınlatma Metni bağlantısı. `replyTo` = `ADMIN_EMAIL`.
- **Sunucu `lib/kaldirma-eposta.ts`**, rota `app/api/admin/kaldirma/eposta` (GET `{kayitlar, migration, kontenjanKalan}` · POST `{talepId, kaldirilanId?, sablon, konu, metin, deneme?, tekrarOnay?}`, `isAdminRequest`). **Alıcı istemciden alınmaz**, talebin e-postası. Kaldırılan kaydın talebi `talep_id`, yoksa (eski akış) tür + `eski_entity_id` eşleşmesi; ikisi de yoksa satırda "E-posta adresi yok". Aynı talebe **ya da aynı adrese** önceki gönderim varsa `tekrarOnay` olmadan **409** `{tekrar}` → pencere uyarır, ikinci onayla gönderir. Toplu/otomatik gönderim yok; cron çağırmaz.
- **Kayıt `kaldirma_epostalari`** (talep_id, kaldirilan_id, alici küçük harf, sablon, konu, created_at; **metin saklanmaz**; RLS açık, politika yok). Tablo yoksa gerçek gönderim **kapalı** (503, fail-closed — tekrar uyarısı çalışamaz); pencere kırmızı uyarı + "Gönder" pasif.
- **Test:** sahte PostgREST + Auth + **sahte Resend** (`RESEND_BASE_URL` → mock; resend SDK bunu okur) + `hekimhane-kaldirma-3118` önizlemesi (mock 3984; bu yapılandırma gerçek e-posta gönderemez): şablon/bağlam, hafif düzenleme → giden HTML'de, deneme, gönderim + kayıt + "Mail gönderildi" satırı, tekrar 409 (istemcinin görmediği kayıt dahil), eski akış eşleşmesi, yanlış kaldırılan 400, geçersiz şablon/kısa konu/metin 400, olmayan talep 404, oturumsuz 403, HTML/öznitelik kaçışı, tablo yokken 503 + pasif düğme, 375px taşma yok; otomatik kaldırma e-postası retli/retsiz (tanıtım var/yok, replyTo), ret işaretle → elle gönderim 409 → işareti kaldır. **Gerçek Resend ile denenmedi:** yereldeki `.env.local` `RESEND_API_KEY` yer tutucu (7 karakter, Resend "API key is invalid"); yayından sonra canlıda "Kendime deneme gönder" ile kontrol edin.
- **Otomatik "Profiliniz kaldırıldı" e-postası** (`kaldirmaKarar` → `kaldir`, her Kaldır'da yalnız talep sahibine; `kaldirildiEpostasi()` in `lib/profil-kaldirma.ts`, `replyTo` = admin): ana mesaj en üstte yeşil kutu ("Talebiniz yerine getirildi · X profili tarih itibarıyla kaldırıldı"), ardından 30 gün yedek cümlesi, teşekkür + "ücretsiz kayıt olabilirsiniz" (`/katil`), aydınlatma, imza; **en altta** kısa "Hekimhane Booking" bilgisi (`BOOKING_MADDELERI`, /booking sayfasındaki ürün metniyle aynı iddialar: telefon 7/24 + çalışma saatlerine göre, Instagram/Facebook mesajları, randevu oluşturma; Booking ücretli → "ücretsiz" yazılmaz) + `RET_SATIRI`. Kullanıcı isteği 2026-11-22.
- **Ret (6563 / ret hakkı):** tanıtım içeren her e-postada (elle gönderilenlerin alt notu + otomatik kaldırma e-postası) "bu tür e-posta almak istemiyorsanız yanıtlayın" satırı. Yanıt gelince yönetici pencerede **"Bu kişi e-posta istemiyor"** ile işaretler → `kaldirma_eposta_ret` (alici PK). İşaretli adrese elle gönderim **409, onayla aşılamaz**; kartta/satırda kırmızı "E-posta istemiyor · tarih" + "İşareti kaldır"; otomatik kaldırma e-postası tanıtım bölümünü ve ret satırını **hiç koymaz** (`epostaRetVar`; tablo yoksa ret yok sayılır).
- **Avukat:** adres kaldırma talebi için alındı; ücretsiz özellik/Pro/Booking anlatan e-posta ticari ileti sayılabilir (Yol Haritası → Yasal).

### Yorum Toplama — ofis posteri + e-posta daveti (Eki 2026)
- **Panel → Yorumlar** sekmesinin üstünde `app/panel/YorumToplaKarti.tsx` (seçili işletme; "Tüm İşletmeler"de ilk işletme; yorum yokken de görünür). İki bölüm: **Ofis için değerlendirme posteri** (A5/A6 canlı önizleme + PDF indirme + yorum bağlantısını kopyala) ve **Hastalarınıza e-posta gönderin** (adres listesi, kişisel not, hastanın göreceği e-postanın önizlemesi, izin onay kutusu, gönderilen davetler geçmişi).
- **Poster tek kaynak `components/yorum/DegerlendirmePosteri.tsx`:** `PosterSayfa` (520×738 px = A5/A6 oranı, lacivert bant + `Logo dark` + altın yıldızlar + QR + 3 adım + "Yorumlar yayınlanmadan önce Hekimhane tarafından incelenir"), `posterPdfIndir(el, 'a5'|'a6', ad)` (html2canvas ×3 + jsPDF), `yorumQr()`, `kisaAdres()`. HekimKart (`KartClient`) da aynısını kullanır — eski yeşil gizli poster kaldırıldı. Logo maskesi html2canvas'ta doğru çıkıyor (ölçüldü). QR `/kart/<kart-slug>?yorum=1`'e gider; `/kart/[slug]` eski-adres yönlendirmesi artık `?yorum=1`'i korur (basılı poster adres değişse de yorum formunu açar).
- **API `app/api/panel/yorum-daveti`** (`panelOturum` + `yetkiliEntityIdleri(['yorumlar'])` — sahip, yönetici, yorum yetkili asistan): GET `?entity_id&entity_type` → `{ad, kurum, yorumUrl, davetler, bugun, gunlukMax}` (ad/kurum/slug önce kayıtlı HekimKart'tan, yoksa işletme satırından). POST `{entity_id, entity_type, adresler, not, onay:true}` → her adrese **ayrı** e-posta (alıcılar birbirini görmez); görünen gönderen `"<Hekim adı> · Hekimhane" <bildirim@…>` (`sendEmail` → yeni `fromName` seçeneği, adres değişmez), `replyTo` = panel kullanıcısı. Bağlantıya `utm_source=eposta&utm_medium=yorum-daveti` eklenir.
- **Sınırlar tek kaynak `lib/yorum-daveti.ts`** (client-safe): tek seferde 20 adres, işletme başına 24 saatte 50 davet, aynı adrese 30 gün içinde ikinci davet yok (409), not ≤500 karakter, `onay` zorunlu (400). `davetAdresleri()` virgül/boşluk/satır ayırır, küçük harfe çeker, tekilleştirir.
- **DDL yok:** her davet `cekim_talepleri`'ne `isletme_turu='yorum-daveti'`, `email`=hasta, `ad_soyad`=gönderen panel kullanıcısı, `durum='gonderildi'|'hata'`, `tel='-'` ile yazılır. Admin talep listesi (`/api/admin/talepler`) bu satırları ve `onayli-yorum` işaretlerini göstermez (`isletme_turu.not.in.(onayli-yorum,yorum-daveti)`).
- **Davetle gelen yorum "Onaylı hasta" sayılmaz** (hekim kendine davet atıp rozet alabilirdi); normal yorum akışı + admin onayı.
- `RESEND_API_KEY` yoksa POST 503 döner (form hatayı gösterir). **Test:** sahte PostgREST + imzalı iç başlıkla yerelde — GET, tekrar engeli, onaysız, yetkisiz, 21 adres, oturumsuz, kayıt yazımı, A5/A6 PDF (panel + HekimKart), 375px taşma yok. Geçersiz Resend anahtarıyla denendi (kayıt `hata` düştü); **gerçek e-posta gönderimi canlıda denenmedi.** Önizleme yapılandırması: `.claude/launch.json` → `hekimhane-davet-3112` (mock 3993).

### Çocuklar İçin Oyunlar — 2 Dakika Fırçala (Eki 2026)
- **Sayfalar:** `/cocuk-dis-sagligi/oyunlar` (liste) + `/cocuk-dis-sagligi/oyunlar/dis-fircalama`. Liste tek kaynak `lib/cocuk-oyunlar.ts` (`COCUK_OYUNLAR`) — liste sayfası ve sitemap buradan okur. `/cocuk-dis-sagligi` sayfasının başında "Yeni: 2 Dakika Fırçala" şeridi (`.oy-serit`). Stiller `app/globals.css` → `oy-` (sayfalar) ve `fo-` (oyun).
- **Oyun `components/oyun/FircaOyunu.tsx`** (`'use client'`, kendi tasarımımız — başka sitedeki oyun kopyalanmadı): 20 süt dişi, 4 bölge (Üst sol → Üst sağ → Alt sağ → Alt sol) × 30 sn = 2 dk. Yalnız parlayan bölge fırçalanır (başka bölgeye dokununca uyarı); dişe basılı tutup sürüklemek kiri azaltır (mesafe × 0,45), dokunma 10, klavye boşluk 22. Bölge temizlenince süre dolana kadar "parıltı" toplanır. Bölge geçişinde 0–3 yıldız (5 temiz = 3). Sekme gizlenince duraklar. Klavye: oklar / boşluk / Esc; `aria-live` duyurular. Hareketi azalt'ta animasyon yok.
- **Kurallar:** veri toplanmaz, üyelik yok, ses yok, emoji yok. Sayfadaki fırçalama önerileri genel kabul görmüş bilgiler (günde 2 × 2 dk, florürlü macun miktarı yaşa göre, tükür–çalkalama, yetişkin kontrolü); yeni iddia eklerken kaynağı doğrulanmış olsun.
- **Başka sitelere gömme (iframe):** `/embed/oyun/dis-fircalama` (`FircaOyunu gomulu`, noindex, canonical oyun sayfası). Oyun sayfasında **"Oyunu sitenize ekleyin"** (`#sitenize-ekleyin`, `components/oyun/GommeKodu.tsx`): Standart 600×680 / Kompakt 460×560 iframe kodu + isteğe bağlı altta metin bağlantısı (SEO geri bağlantısı; bu kısım gömen sitede silinebilir) + isteğe bağlı canlı önizleme. **Logo + hekimhane.com.tr bağlantısı iframe'in içinde** (`.fo-marka` alt şerit + başlangıç/bitiş ekranında `KaynakSatiri`, UTM `utm_source=oyun-gomme`): gömen site farklı kökenden olduğu için iframe içeriğini değiştiremez (denendi: `SecurityError`). Çerçeve 280×420'den küçükse oyun yerine kaynağa giden bağlantı çizilir (logoyu kırpıp oyunu göstermek mümkün olmasın). **Engellenemeyenler:** iframe'in tamamen silinmesi (o zaman oyun da gider) ve gömen sitenin iframe'in üstüne kendi kutusunu koyması. `/embed/*` rotalarında `Navbar`, `SiteFooter`, `CompareBar` çizilmez (çerez penceresi ve sohbet balonu zaten gizliydi); çerçevelenme izni `next.config.js` → `frame-ancestors *`. Yeni oyunu gömülebilir yapmak için `app/embed/oyun/<slug>/page.tsx` + `GommeKodu slug=…`.
- **Yeni oyun:** `COCUK_OYUNLAR`'a ekle + `app/cocuk-dis-sagligi/oyunlar/<slug>/page.tsx` (canonical ver). Önerilen sıradakiler: Mikrop Avı, Dişe Dost mu?, fırçalama sıralama oyunu, yazdırılabilir yıldız çizelgesi.
- **Test:** sahte Supabase önizlemesinde (veri gerekmez) masaüstü + 390px; dokunma/fare olayları ve klavye ile tam 2 dakikalık tur oynatıldı.

---

## Admin → Pazarlama e-postaları (Kas 2026)

Sahiplenilmiş profil sahiplerine şablonlu, kişiye özel e-posta; yönetici onaylamadan hiçbir şey gitmez. Tasarım: `docs/superpowers/specs/2026-11-24-pazarlama-epostalari-design.md`.

- **Dosyalar:** `lib/pazarlama-sablonlari.ts` (şablonlar, yer tutucular, e-posta HTML'i — istemci+sunucu ortak, SAF; önizleme = giden e-posta), `lib/pazarlama-alicilar.ts` (alıcı kuralları, SAF), `lib/pazarlama.ts` (motor; yalnız `PazarlamaDepo` + `Postaci` arayüzleri), `lib/pazarlama-depo.ts` (Supabase + Resend), `app/api/admin/pazarlama`, `app/api/eposta-iptal` (GET yalnız onay sayfası, POST çıkarır), `app/admin/PazarlamaTab.tsx`. Kabuk: `lib/eposta-kabuk.ts` (`mailShell` + `esc`, saf; `lib/email.ts` yeniden dışa verir).
- **Hal hatır eksikleri:** yalnız ekibin ücretsiz doldurabileceği kalemler (`ucretsizDuzeltilebilir`): randevu takvimi yalnız Pro'da, yorum yanıtı ve HekimKart/video/360° hiç sayılmaz.
- **Tanıtım onayı:** `email_aboneleri` `tip='isletme'`, `aktif`, ve (`kaynak='booking'` ya da `created_at >= 2026-10-27 TR`). Eski satırlar onaysız yazıldı — bu tarihi geri çekme. Hizmet şablonları (hal hatır, yorumlar, ücretsiz araçlar) sahiplenmiş herkese gider.
- **Metin kuralı:** şablonda yalnız kodda/sayfada var olan iddia; Booking ve makale ücretli ("ücretsiz" yazma); "öne çıkma/sıralama/daha çok hasta" yok; Pro'nun ücretsiz paragrafı `{pro_kalan}`'a bağlı. Dosya başındaki doğrulama notunu güncel tut.
- **Gönderim:** onayda seçilenler `bekliyor` satırı olur; istemci 10'luk parçalar yollar; kişi başı Resend idempotency anahtarı `pz-<kampanya>-<alıcı>`; e-postalar arası 1,2 sn (Resend hız sınırı randevu bildirimleriyle ortak); günlük sınır `PAZARLAMA_GUNLUK_SINIR` (varsayılan 60, İstanbul günü). Kampanyalar arası: aynı şablonda başka gönderimde sırada olan kişi yeni kampanyaya girmez, yarışta önce açılan kazanır; kalıcı atlananlar `atlandi`. Ret ve gönderim kaydı okunamazsa parça gönderilmez (yalnız gerçekten olmayan tablo boş sayılır: `tabloGercektenYok`). Migration: `supabase/migrations/2026-11-24_pazarlama.sql` (yoksa yalnız deneme çalışır).
- **Test:** `npm test` (Node yerleşik test + `tests/ts-cozumle.mjs` kancası; DB'ye dokunmaz). Yeni saf `lib/` dosyasında `enum`/`namespace` kullanma, tip importlarını `import type` yaz.

---

## Hekim ↔ Kurum Bağı — listeden seçim + kurum talebi (Kas 2026)

- **Sorun (Koru vakası):** hekimin kurumu yalnız serbest metindi (`doktorlar.clinic_name`), hastane/klinik kadrosu `clinic_name = kurum adı` birebir eşleşmesiyle kuruluyordu. Osman Alper Arslan (d463) panelde "Koru Ankara Hastanesi" yazınca 75 kişilik "Özel Koru Hastanesi" (h7) kadrosundan düştü, aynı adreste duran mükerrer h792 kaydında tek başına göründü. Tersi de açıktı: kayıtlı bir kurumun adını aynen yazan herkes onaysız kadroya giriyordu.
- **Model:** `doktorlar.kurum_tipi` ('hastane'|'klinik') + `doktorlar.kurum_id`. Kadro **yalnız kimliğe** bakar (`lib/kurum-sunucu.ts` → `kurumKadrosu`; kolon yoksa eski ad eşleşmesi). `clinic_name` görünen ad önbelleği: bağlı hekimde kurumun resmî adı, bağsız hekimde talep ettiği ad (düz metin, bağlantı yok, hiçbir kadroda değil). Hekim sayfası bağlantıyı kimlikten kurar (`'kurum_id' in d` ise; değilse eski ad mantığı).
- **Tek kaynak `lib/kurum.ts`** (client-safe, testli: `tests/kurum.test.mjs`): `katla`, `aramaKelimeleri`, `aramaSkoru` (her kelime ad kelimesinin başında), `kurumBenzerligi` (dolgu kelimeleri "özel/hastanesi/tıp/merkezi…" sayılmaz), `ilikeDeseni` (Türkçe harfler `_` jokeri), `kurumAlaniKarari` (panel kaydı kuralı), `KURUM_TALEP_DURUM`, `kurumHref`. Sunucu: `lib/kurum-sunucu.ts` (`kurumAra`, `kurumOnerileri`, `kurumAdlaBul`, `hekimiBagla`, `kurumOlustur`, `kurumAdiniEsitle`, `kurumKolonuVar` 60 sn önbellek, `kurumIstemcisi` no-store).
- **Panel:** Profil Düzenle → Konum → `app/panel/KurumSecici.tsx` (`/api/panel/kurum-ara`, hekimin ili önce, deneme kliniği hariç). Seçim formun Kaydet'iyle yazılır; `update-entity` kurumu doğrular, adı **kurumdan** yazar, istemcinin `clinic_name`'ini yok sayar. **Serbest metin bu yoldan değişmez** (yalnız boş = kurumu kaldır). Listede yoksa "Bize bildirin" → `POST /api/panel/kurum-talebi` (sahip/yönetici, asistan değil; il zorunlu, `yasakIfade`, bekleyen talep varsa güncellenir; hekimin `clinic_name`'i yazdığı ad olur, kurum bağı boşalır; admin'e e-posta). Seçicide "İnceleniyor" rozeti GET ile.
- **Admin:** Talepler & Üyelik → **Kurum Talepleri** (`app/admin/KurumTalepleriTab.tsx`, `/api/admin/kurum-talepleri`, amber rozet). Bekleyen talepte olası eşleşmeler (`kurumOnerileri`: ayırt edici en uzun 2 kelimeyle arama + benzerlik, aynı il önde), elle arama, **Eşleştir** / **Yeni kurum oluştur** (sahipsiz, telefonsuz, `h|k` + zaman damgası kimlik) / **Reddet** (hekimin bağsız adı silinir). "Sonucu hekime e-postayla bildir" kutusu (hizmet bildirimi). Sonuçlanmış talebe ikinci karar 409.
- **Admin "Kaydı Düzenle" (doktor):** yeni "Kurum kimliği (h…/k…)" alanı; boşsa yazılan ad tek kuruma (gerekirse aynı ilde) birebir tutuyorsa bağlanır, tutmuyorsa düz metin kalır ve `uyari` alert'i çıkar. Hastane/klinik adı değişince bağlı hekimlerin `clinic_name`'i eşitlenir.
- **Aktarım betikleri** (`import-devlet-dis`, `import-amasra-dis`, `import-omur-hastanesi`) artık `kurum_tipi/kurum_id` yazar — migration'dan önce çalıştırılırsa insert "kolon yok" hatası verir. **Yeni bir yerde hekimi kuruma bağlarken `clinic_name` değil `kurum_id` yaz** (`hekimiBagla`).
- **Migration (ŞART):** `supabase/migrations/2026-11-27_hekim_kurum_bagi.sql` — kolonlar + `kurum_talepleri` (RLS açık, politika yok) + mevcut hekimleri bugünkü kadroyla aynı sonuç verecek şekilde bağlar (ad tüm tablolarda tekse; değilse aynı ilde tekse). Son SELECT bağlanamayanları listeler (aynı ad birden çok kurumda). Sonra tek seferlik `supabase/tek-seferlik/2026-11-27_koru_mukerrer_birlestir.sql` (h792→h7, h793→h196; mükerrer yalnız yorum/claim/randevu/HekimKart yoksa silinir; h7'yi yeniden adlandırma satırları yorumda). `next.config.js` mükerrer iki adresi asıl kayda 308'ler.
- **Test:** `npm test` (61) + sahte PostgREST/Auth (`hekimhane-kurum-3119`, mock 3967): kadroda bağsız aynı adlı hekim görünmüyor, hekim sayfası bağlantısı, panelde arama/seçim/kayıt, update-entity kötüye kullanım (serbest ad, olmayan kimlik, eczane türü, istemci adı yok sayılır, kaldırma), talep (il, yasak ifade, başkasının profili, tekrar), admin listesi + öneriler, eşleştir/oluştur/reddet, 409, kolonsuz modda eski davranış + talep 503, 375px taşma yok. **Gerçek Supabase'te ve SQL dosyaları gerçek veride denenmedi.**
- **Açık kalan:** sahipli hastanenin kendi kadrosunu denetlemesi / onaylaması yok (Yol Haritası).

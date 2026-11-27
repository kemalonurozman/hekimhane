# Admin → Pazarlama E-postaları Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Admin paneline, sahiplenilmiş profillerin sahiplerine şablonlu, kişiye özel, tek onayla toplu e-posta gönderen bir Pazarlama sekmesi eklemek.

**Architecture:** Saf (DB'siz) iki modül kuralları taşır: `lib/pazarlama-sablonlari.ts` (şablonlar, yer tutucu doldurma, e-posta HTML'i; istemci + sunucu ortak, önizleme = giden e-posta) ve `lib/pazarlama-alicilar.ts` (ham veriden alıcı listesi + uygunluk). `lib/pazarlama.ts` gönderim motorudur ve yalnız iki arayüze konuşur: `PazarlamaDepo` (Supabase uygulaması `lib/pazarlama-depo.ts`) ve `Postaci` (Resend). Böylece motor bellek içi sahte depoyla `node --test` altında sınanır. API rotası ince; istemci seçili alıcıları 10'luk parçalarla sırayla gönderir. Spec'teki `resend.batch.send` yerine kişi başı `emails.send` kullanılır: Resend'in idempotency anahtarı batch'te tüm isteğe bağlı, kişi başı anahtar ancak tek tek gönderimde mümkün (yarıda kalan parça yeniden denenince çift e-posta çıkmasın diye).

**Tech Stack:** Next.js 14 App Router, TypeScript, Supabase (service role), Resend 6.18.1, Node 24 yerleşik tip ayıklama + `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-24-pazarlama-epostalari-design.md`

## Global Constraints

- Alıcı = `claim_requests.status='approved'` ve `role` `[yönetici]` ile başlamayan satır; adres `lower(trim(email))`.
- Tanıtım onayı = `email_aboneleri` `tip='isletme'`, `aktif=true`, ve (`kaynak='booking'` ya da `created_at >= 2026-10-27T00:00:00+03:00`).
- Abonelikten çıkan (`pazarlama_ret`) ve `kaldirma_eposta_ret`'teki adres hiçbir şablonun listesine girmez.
- Deneme profili `DEMO_KLINIK_ID` (`lib/demo.ts`, `'kdeneme1'`) hiçbir listeye girmez.
- Günlük sınır: `PAZARLAMA_GUNLUK_SINIR` env, varsayılan **60**, gün = Europe/Istanbul takvim günü.
- "Ücretsiz" yalnız `halhatir` (bilgi güncelleme yardımı), `ucretsiz` (HekimKart, yorum toplama kartı) ve `pro`'nun `{pro_kalan}` paragrafında geçer. Asistan ücretlidir. "Öne çıkma / sıralama / daha çok hasta" vaadi yazılmaz.
- 360° çekim şablonu yok.
- Yanıt adresi `ADMIN_EMAIL`; gönderen `lib/email.ts` FROM (değişmez).
- Emoji yok; ikonlar inline SVG; en kalın font-weight 600; renkler `app/admin/tema.ts` `C`.
- Yeni dosyalarda `enum`/`namespace`/parametre özelliği yok, tip importları `import type` (Node tip ayıklama).
- Canlı veritabanına yazan ya da gerçek e-posta gönderen hiçbir test yok.
- Commit yok — kullanıcı istemedikçe (CLAUDE.md + oturum kuralı). İş sonunda `lib/yol-haritasi.ts` güncellenir.

## Review Focus

1. **Adı boş, büyük harfli ya da "Dr." ile gelen sahip** → "Merhaba," (ad boşsa) / ad olduğu gibi; asla "Merhaba ," ya da "Merhaba null,". Test: Task 1 `doldur — ad boş`.
2. **Aynı kişi farklı yazımla** (`Ali@X.com ` başvuruda, `ali@x.com` abonede/retde) → tek kişi, onay ve ret doğru eşleşir. Test: Task 2 `adres normalizasyonu`.
3. **Yöneticinin metne bilinmeyen yer tutucu yazması** (`{isim}`) → kampanya açılmaz, "Bilinmeyen alan: {isim}" hatası; `{` tek başına sorun değil. Test: Task 1 `metniDogrula`.
4. **Profil/ad içinde HTML** (`<b>Klinik</b> & Co`) → kaçışlanmış görünür, konu satırında düz metin. Test: Task 1 `kaçışlama`.
5. **"Gönder"e iki kez basmak / iki sekmede aynı kampanya** → her alıcıya en fazla bir e-posta. Test: Task 3 `eşzamanlı iki parça`.

---

## File Structure

| Dosya | Sorumluluk |
|---|---|
| `tests/ts-cozumle.mjs` (yeni) | `node --test` için çözümleme kancası: uzantısız göreli importa `.ts`, `@/` → proje kökü |
| `lib/eposta-kabuk.ts` (yeni) | `mailShell` buraya taşınır (saf); `lib/email.ts` yeniden dışa verir |
| `lib/email.ts` (değişir) | `MailOpts.headers`, `MailOpts.idempotencyKey` |
| `lib/pazarlama-sablonlari.ts` (yeni) | şablonlar, yer tutucular, `doldur`, `metniDogrula`, `epostaOlustur` |
| `lib/pazarlama-alicilar.ts` (yeni) | `HamVeri` → `Alici[]` (uygunluk, varsayılan seçim, neden) |
| `lib/pazarlama.ts` (yeni) | motor: durum, deneme, kampanya aç, parça gönder, abonelikten çık |
| `lib/pazarlama-depo.ts` (yeni) | `PazarlamaDepo`'nun Supabase uygulaması + `resendPostaci` |
| `app/api/admin/pazarlama/route.ts` (yeni) | admin GET/POST |
| `app/api/eposta-iptal/route.ts` (yeni) | GET onay sayfası, POST ret (form + tek tık) |
| `app/admin/PazarlamaTab.tsx` (yeni) | sekme arayüzü |
| `app/admin/page.tsx` (değişir) | `TabKey`'e `'pazarlama'`, kenar çubuğu İçerik grubu, render satırı |
| `supabase/migrations/2026-11-24_pazarlama.sql` (yeni) | üç tablo |
| `lib/yol-haritasi.ts`, `CLAUDE.md` (değişir) | yapılanlar + avukat maddesi; kısa teknik not |
| `package.json` (değişir) | `"test": "node --import ./tests/ts-cozumle.mjs --test tests/"` |

---

### Task 1: Test kancası, e-posta kabuğu ve şablon modülü

**Files:**
- Create: `tests/ts-cozumle.mjs`, `lib/eposta-kabuk.ts`, `lib/pazarlama-sablonlari.ts`, `tests/pazarlama-sablonlari.test.mjs`
- Modify: `lib/email.ts` (mailShell'i taşı + yeniden dışa ver; `MailOpts`'a `headers?: Record<string,string>`, `idempotencyKey?: string`; `resend.emails.send(payload, { idempotencyKey })`), `package.json` (test betiği)

**Interfaces:**
- Produces:
  - `type PazarlamaTur = 'hizmet' | 'tanitim'`
  - `type SablonKod = 'halhatir' | 'asistan' | 'yorumlar' | 'ucretsiz' | 'pro' | 'makale' | 'serbest'`
  - `interface Buton { etiket: string; href: string }`
  - `interface PazarlamaSablonu { kod: SablonKod; ad: string; aciklama: string; tur: PazarlamaTur; konu: string; metin: string; butonlar: Buton[] }`
  - `const PAZARLAMA_SABLONLARI: PazarlamaSablonu[]`, `sablonBul(kod: string): PazarlamaSablonu | null`
  - `interface AliciDegerleri { ad: string | null; profil: string; puan: number | null; eksikler: string[]; yanitsizYorum: number; proKalan: number | null }`
  - `const YER_TUTUCULAR = ['ad','profil','puan','eksikler','yanitsiz_yorum','pro_kalan','pro_fiyat'] as const`
  - `metniDogrula(konu: string, metin: string): string | null` — hata metni ya da null
  - `doldur(metin: string, d: AliciDegerleri): string` — düz metin sonuç
  - `epostaOlustur(o: { sablon: PazarlamaSablonu; konu: string; metin: string; iptalUrl: string }, d: AliciDegerleri): { konu: string; html: string }`
  - `const PAZARLAMA_SINIR = { konuMin: 3, konuMax: 150, metinMin: 20, metinMax: 5000, parca: 10 } as const`
  - `mailShell(baslik: string, govde: string): string` artık `lib/eposta-kabuk.ts`'te; `lib/email.ts` aynı adla yeniden dışa verir (mevcut çağıranlar değişmez).

- [ ] **Step 1: Kancayı ve test betiğini yaz.** `tests/ts-cozumle.mjs` `module.register` ile bir `resolve` kancası kaydeder: `@/x` → `<kök>/x`; uzantısız göreli ya da `@/` belirteci çözülemezse `.ts`, sonra `/index.ts` dener. `package.json`'a `test` betiği.

- [ ] **Step 2: Başarısız testleri yaz** (`tests/pazarlama-sablonlari.test.mjs`, import `../lib/pazarlama-sablonlari.ts`):

```js
const d = { ad: 'Ayşe Kaya', profil: 'Kaya Diş Kliniği', puan: 62, eksikler: ['Çalışma saatleri','Fotoğraflar'], yanitsizYorum: 0, proKalan: null };
test('doldur — ad ve profil', () => { const s = doldur('Merhaba {ad},\n\n{profil} için.', d); assert.equal(s, 'Merhaba Ayşe Kaya,\n\nKaya Diş Kliniği için.'); });
test('doldur — ad boş', () => { assert.equal(doldur('Merhaba {ad},\n\nX', { ...d, ad: null }), 'Merhaba,\n\nX'); assert.equal(doldur('Merhaba {ad},', { ...d, ad: '  ' }), 'Merhaba,'); });
test('doldur — boş değerli paragraf düşer', () => { const s = doldur('A\n\nPuan {puan}. Eksik: {eksikler}.\n\nB', { ...d, puan: null, eksikler: [] }); assert.equal(s, 'A\n\nB'); });
test('doldur — eksikler virgülle, en çok 3', () => { assert.match(doldur('{eksikler}', { ...d, eksikler: ['a','b','c','d'] }), /^a, b, c$/); });
test('doldur — yanitsiz_yorum 0 ise paragraf düşer', () => { assert.equal(doldur('X\n\n{yanitsiz_yorum} yorum bekliyor.', d), 'X'); });
test('doldur — pro_kalan null/0 ise paragraf düşer, pro_fiyat her zaman dolu', () => { assert.equal(doldur('{pro_kalan} yer kaldı.\n\n{pro_fiyat}', d), '290 TL/ay'); });
test('metniDogrula', () => { assert.equal(metniDogrula('Konu', 'Merhaba {isim}, uzun bir metin burada.'), 'Bilinmeyen alan: {isim}'); assert.equal(metniDogrula('Konu', 'Merhaba {ad}, { boşluklu süslü } normaldir.'), null); assert.match(metniDogrula('K', 'x'.repeat(30)), /Konu/); });
test('kaçışlama', () => { const r = epostaOlustur({ sablon: sablonBul('halhatir'), konu: '{profil} notu', metin: 'Merhaba {ad},\n\n{profil}', iptalUrl: 'https://x/i?t=1' }, { ...d, ad: '<b>Ali</b>', profil: 'A & B <i>' }); assert.ok(r.html.includes('&lt;b&gt;Ali&lt;/b&gt;')); assert.ok(!r.html.includes('<b>Ali')); assert.equal(r.konu, 'A & B <i> notu'); });
test('alt not türe göre ve iptal bağlantısı', () => { const t = epostaOlustur({ sablon: sablonBul('asistan'), konu: 'K', metin: 'M {ad} uzun metin', iptalUrl: 'https://x/i?t=9' }, d); assert.ok(t.html.includes('ticari elektronik ileti')); assert.ok(t.html.includes('https://x/i?t=9')); const h = epostaOlustur({ sablon: sablonBul('halhatir'), konu: 'K', metin: 'M {ad} uzun metin', iptalUrl: 'https://x/i?t=9' }, d); assert.ok(!h.html.includes('ticari elektronik ileti')); });
test('şablon kuralları', () => { for (const s of PAZARLAMA_SABLONLARI) { assert.equal(metniDogrula(s.konu, s.metin), null, s.kod); if (['asistan','makale','serbest'].includes(s.kod)) assert.ok(!/ücretsiz/i.test(s.metin), s.kod); assert.ok(!/öne çık|sıralama|daha (çok|fazla) hasta/i.test(s.metin), s.kod); } assert.equal(sablonBul('cekim'), null); assert.deepEqual(PAZARLAMA_SABLONLARI.filter(s => s.tur === 'hizmet').map(s => s.kod).sort(), ['halhatir','ucretsiz','yorumlar']); });
```

- [ ] **Step 3: Çalıştır, başarısız olduğunu gör.** `npm test` → FAIL (modül yok).

- [ ] **Step 4: `lib/eposta-kabuk.ts`'i ve `lib/pazarlama-sablonlari.ts`'i yaz.**
  - Doldurma kuralı: metin boş satırlarla paragraflara bölünür; bir paragraf `{ad}` dışındaki bir yer tutucuyu içeriyor ve değeri boşsa (null, '', [], 0 — `pro_fiyat` hiç boş değil) paragraf atılır. `{ad}` boşsa `"Merhaba {ad},"` → `"Merhaba,"` (yer tutucu ve önündeki boşluk silinir). Paragraf sonra yeniden `\n\n` ile birleşir.
  - `metniDogrula`: `/\{([a-z_]+)\}/g` eşleşmesinden `YER_TUTUCULAR` dışındaki ilk ad → `Bilinmeyen alan: {ad}`; uzunluk sınırları `PAZARLAMA_SINIR` ile, mesaj "Konu 3–150 karakter olmalı." / "Metin 20–5000 karakter olmalı.".
  - `epostaOlustur`: konu = `doldur(konu)` (düz metin, kaçışsız, `\r\n` → boşluk); gövde = paragraflar `esc` + `<p>`, `•` ile başlayan satırlar `<ul><li>`; butonlar (ilki dolu lacivert `#1A335E`, ikincisi çerçeveli) mutlak URL (`https://www.hekimhane.com.tr` + href); sonra türe göre sabit alt not (spec "E-posta görünümü" metni, `{profil}` kaçışlanmış) ve iptal bağlantısı (hizmet: "Bu tür e-postaları almak istemiyorum", tanıtım: "Abonelikten çık"); bütün gövde `mailShell(esc(konu), govde)` içine.
  - Şablon metinleri: `halhatir` ve `asistan` spec "Örnek metinler" bölümünden birebir (`{profil}'ye` yerine ek gerektirmeyen kuruluş: "Size özel bir yapay zekâ asistanı kurabiliriz"). Diğerleri bu kurallarla yazılır ve her iddia yazılmadan önce kaynağında doğrulanır, dosya başına doğrulama notu:
    - `yorumlar` (hizmet): `{yanitsiz_yorum}` yanıt bekleyen yorum; panel → Yorumlar'dan yanıtlama; buton `/panel`. Kaynak: `app/panel/yorumlar`.
    - `ucretsiz` (hizmet): HekimKart dijital kartvizit + yorum toplama posteri ve e-posta daveti, ikisi ücretsiz; butonlar `/hekimkart`, `/panel`. Kaynak: `app/panel/YorumToplaKarti.tsx`, `/hekimkart`, `lib/kaldirma-sablonlari.ts` notu.
    - `pro` (tanıtım): ücretsiz paragraf `{pro_kalan}`'a bağlı ("İlk üyelerimize Pro'yu ücretsiz açıyoruz; bu e-postayı yanıtlamanız yeterli. Ücretsiz açabileceğimiz {pro_kalan} yer kaldı."), ayrı paragrafta ücretli bilgi `{pro_fiyat}`; Pro özellikleri `lib/erken-uye-metin.ts` `ERKEN_UYE_OZELLIKLER` ve `/pro` sayfasından; buton `/pro`.
    - `makale` (tanıtım): `/makale-yayinla` sayfasındaki koşullar (ücretli/ücretsiz durumunu sayfadan oku; doğrulanamayan cümle yazılmaz); buton `/makale-yayinla`.
    - `serbest` (tanıtım): konu "Hekimhane'den bir not", metin "Merhaba {ad},\n\n" + yer tutucu cümle.

- [ ] **Step 5: Çalıştır.** `npm test` → hepsi PASS. `npx tsc --noEmit 2>&1 | grep -E "pazarlama|eposta-kabuk|lib/email"` → çıktı yok.

---

### Task 2: Alıcı listesi kuralları

**Files:**
- Create: `lib/pazarlama-alicilar.ts`, `tests/pazarlama-alicilar.test.mjs`

**Interfaces:**
- Consumes: `SablonKod`, `PazarlamaTur`, `AliciDegerleri`, `sablonBul` (Task 1)
- Produces:
  - `interface HamVeri { claimler: { id: string; email: string; claimant_name: string|null; role: string|null; entity_type: string; entity_id: string; entity_name: string|null; created_at: string }[]; aboneler: { email: string; tip: string; kaynak: string|null; aktif: boolean|null; created_at: string }[]; retler: string[]; profiller: Record<string /* `${type}:${id}` */, { puan: number|null; eksikler: string[]; yanitsizYorum: number; hekimKart: boolean; premium: boolean }>; ozveloBagli: string[] /* `${type}:${id}` */; bookingAdresleri: string[]; oncekiGonderimler: { alici: string; sablon: string; created_at: string }[]; proKalan: number|null }`
  - `interface Alici { claimId: string; email: string; ad: string|null; profil: string; entityType: string; entityId: string; degerler: AliciDegerleri; onay: boolean; secilebilir: boolean; varsayilanSecili: boolean; neden: string|null; oncekiTarih: string|null }`
  - `const ONAY_BASLANGIC = '2026-10-27T00:00:00+03:00'`
  - `epostaNormal(e: unknown): string` (lower + trim)
  - `onayVar(aboneler: HamVeri['aboneler'], email: string): boolean`
  - `aliciListesi(h: HamVeri, kod: SablonKod): Alici[]` — `secilebilir=false` olanlar listede neden etiketiyle kalır; ret, deneme profili ve şablon koşulunu tutmayanlar hiç dönmez.

- [ ] **Step 1: Başarısız testleri yaz** (sabit bir `ham()` kurucusuyla):

```js
test('yönetici satırı ve onaysız claim yok', () => { /* role '[yönetici] ...' olan claim listede yok */ });
test('adres normalizasyonu', () => { /* claim 'Ali@X.com ', abone 'ali@x.com' (booking) → onay true; ret 'ALI@x.com' → kişi hiç yok */ });
test('onay kuralı', () => { assert.equal(onayVar([{ email:'a@x', tip:'isletme', kaynak:'sahiplenme', aktif:true, created_at:'2026-10-26T20:00:00Z' }], 'a@x'), false); assert.equal(onayVar([{ email:'a@x', tip:'isletme', kaynak:'sahiplenme', aktif:true, created_at:'2026-10-26T21:00:00Z' }], 'a@x'), true); assert.equal(onayVar([{ email:'a@x', tip:'isletme', kaynak:'booking', aktif:true, created_at:'2026-10-24T09:00:00Z' }], 'a@x'), true); assert.equal(onayVar([{ email:'a@x', tip:'isletme', kaynak:'giris', aktif:true, created_at:'2026-09-01T00:00:00Z' }], 'a@x'), false); assert.equal(onayVar([{ email:'a@x', tip:'hasta', kaynak:'booking', aktif:true, created_at:'2026-11-01T00:00:00Z' }], 'a@x'), false); assert.equal(onayVar([{ email:'a@x', tip:'isletme', kaynak:'booking', aktif:false, created_at:'2026-11-01T00:00:00Z' }], 'a@x'), false); });
test('tanıtımda onaysız seçilemez, hizmette seçilir', () => { /* aynı kişi: asistan → secilebilir false, neden 'E-posta onayı yok'; halhatir → secilebilir true */ });
test('bir kişiye bir satır, en eksik profil', () => { /* aynı adres iki claim: puan 80 ve 40 → profil puanı 40 olan; eşit puanda en yeni created_at */ });
test('deneme profili hiç yok', () => { /* entity_id 'kdeneme1' → yok */ });
test('şablon koşulları', () => { /* yorumlar: yanitsizYorum 0 → yok; ucretsiz: hekimKart true → yok; pro: premium true → yok; asistan: ozveloBagli ya da bookingAdresleri → yok */ });
test('önceki gönderim işaretsiz gelir', () => { /* oncekiGonderimler aynı sablon+alici → varsayilanSecili false, oncekiTarih dolu, secilebilir true; başka şablon → etkisiz */ });
test('degerler', () => { /* ad = claimant_name trim (boşsa null), profil = entity_name || 'profiliniz', proKalan = h.proKalan */ });
```

- [ ] **Step 2: Çalıştır.** `npm test` → yeni testler FAIL.
- [ ] **Step 3: `lib/pazarlama-alicilar.ts`'i yaz.** Sıralama: seçilebilirler önce, sonra ada göre (`localeCompare('tr')`).
- [ ] **Step 4: Çalıştır.** `npm test` → PASS.

---

### Task 3: Gönderim motoru (sahte depo ile)

**Files:**
- Create: `lib/pazarlama.ts`, `tests/pazarlama.test.mjs` (bellek içi `PazarlamaDepo` + sahte `Postaci` test dosyasının içinde)

**Interfaces:**
- Consumes: Task 1 `sablonBul`, `metniDogrula`, `epostaOlustur`, `PAZARLAMA_SINIR`; Task 2 `aliciListesi`, `HamVeri`, `Alici`
- Produces:
  - `interface Kampanya { id: string; sablon: SablonKod; tur: PazarlamaTur; konu: string; metin: string; created_at: string }`
  - `type SatirDurum = 'gonderiliyor' | 'gonderildi' | 'hata'`
  - `interface GonderimSatiri { id: string; kampanya_id: string; alici: string; claim_id: string; sablon: string; durum: SatirDurum; hata: string|null; iptal_token: string; updated_at: string }`
  - `interface PazarlamaDepo { hamVeri(): Promise<HamVeri>; kampanyaEkle(k: Omit<Kampanya,'id'|'created_at'>): Promise<Kampanya>; kampanya(id: string): Promise<Kampanya|null>; kampanyalar(): Promise<(Kampanya & { gonderildi: number; hata: number; bekleyen: number })[]>; satirAyir(kampanyaId: string, a: { alici: string; claimId: string; sablon: string }[], bayatOnce: Date): Promise<GonderimSatiri[]>; satirSonuc(id: string, s: { durum: 'gonderildi'|'hata'; hata?: string|null; resendId?: string|null }): Promise<void>; gunlukGonderilen(gunBasi: Date): Promise<number>; tokenAlici(token: string): Promise<string|null>; retEkle(alici: string, kaynak: 'baglanti'|'tek_tik'|'yonetici'): Promise<void>; migrationVar(): Promise<boolean> }`
    - `satirAyir` sözleşmesi: her alıcı için yoksa `gonderiliyor` satırı ekler; `hata` ya da `updated_at < bayatOnce` olan `gonderiliyor` satırını `gonderiliyor`'a çekip `updated_at`'i yeniler; `gonderildi` ya da taze `gonderiliyor` olanı döndürmez. Döndürülen = bu çağrının sahip olduğu satırlar.
  - `interface PostaGirdisi { to: string; subject: string; html: string; replyTo: string; headers: Record<string,string>; idempotencyKey: string }`
  - `type Postaci = (p: PostaGirdisi) => Promise<{ ok: true; id: string|null } | { ok: false; hata: string; kota: boolean }>`
  - `istanbulGunBasi(simdi: Date): Date`
  - `pazarlamaDurumu(depo, kod: SablonKod): Promise<{ alicilar: Alici[]; kampanyalar: …; migration: boolean; gunlukKalan: number }>`
  - `denemeGonder(depo, postaci, g: { sablon: string; konu: string; metin: string; claimId: string; adminEmail: string }): Promise<{ ok: true; mesaj: string } | { ok: false; durum: number; mesaj: string }>`
  - `kampanyaAc(depo, g: { sablon: string; konu: string; metin: string }): Promise<{ ok: true; kampanyaId: string } | { ok: false; durum: number; mesaj: string }>`
  - `parcaGonder(depo, postaci, g: { kampanyaId: string; claimIdler: string[]; simdi: Date; sinir: number; adminEmail: string; site: string }): Promise<{ ok: true; gonderildi: number; atlandi: { claimId: string; neden: string }[]; hatalar: { claimId: string; hata: string }[]; durdu: null | 'gunluk_sinir' | 'kota' }  | { ok: false; durum: number; mesaj: string }>`
  - `abonelikIptal(depo, token: string, kaynak: 'baglanti'|'tek_tik'): Promise<{ ok: boolean; alici: string|null }>`
  - Sabitler: `PARCA_BAYAT_DK = 10`, iptal URL'i `${site}/api/eposta-iptal?t=${token}`, başlıklar `List-Unsubscribe: <url>` ve `List-Unsubscribe-Post: List-Unsubscribe=One-Click`, `idempotencyKey = 'pz-' + kampanyaId + '-' + alici`.

- [ ] **Step 1: Başarısız testleri yaz:**

```js
test('parça: sunucu uygunluğu yeniden kontrol eder', async () => { /* claimIdler içinde ret edilmiş, onaysız (tanıtım), bilinmeyen id → atlandi, postacı çağrılmaz */ });
test('parça: alıcı adresi depodan, istemciden değil', async () => { /* postacıya giden to === claim.email normal */ });
test('eşzamanlı iki parça', async () => { const [a,b] = await Promise.all([parcaGonder(d,p,g), parcaGonder(d,p,g)]); assert.equal(p.cagrilar.length, 3); assert.equal(a.gonderildi + b.gonderildi, 3); });
test('tekrar çağrı ikinci e-posta göndermez', async () => { await parcaGonder(d,p,g); await parcaGonder(d,p,g); assert.equal(p.cagrilar.length, 3); });
test('hata satırı yeniden denenir, idempotencyKey sabit', async () => { /* ilk çağrıda postacı 2. kişide kota hatası → durdu 'kota', kalanlar hata/gönderilmedi; ikinci çağrı yalnız gönderilmeyenleri dener; aynı alıcı için idempotencyKey iki denemede aynı */ });
test('bayat gonderiliyor yeniden alınır, taze alınmaz', async () => { /* updated_at 11 dk önce → denenir; 2 dk önce → atlandi */ });
test('günlük sınır İstanbul gününe göre', async () => { /* sinir 2, aynı İstanbul gününde 1 gönderilmiş → bu parçada 1 gönderilir, durdu 'gunluk_sinir'; simdi 2026-11-24T21:30:00Z (İstanbul 25 Kas 00:30) iken 24 Kas'ın gönderimleri sayılmaz */ assert.equal(istanbulGunBasi(new Date('2026-11-24T21:30:00Z')).toISOString(), '2026-11-24T21:00:00.000Z'); });
test('başlıklar ve iptal bağlantısı', async () => { /* headers['List-Unsubscribe'] === `<https://s/api/eposta-iptal?t=${token}>`, html aynı URL'i içerir, replyTo adminEmail */ });
test('kampanya metni kayıttan gelir', async () => { /* parça girdisinde metin yok; kampanyaAc'ta bilinmeyen alan → ok false 400 */ });
test('deneme yalnız admine, kayıtsız', async () => { /* to === adminEmail, subject '[Deneme] ' ile başlar, depoda satır yok */ });
test('abonelik iptali', async () => { /* geçerli token → retEkle çağrılır, sonra o kişi aliciListesi'nde yok; bilinmeyen token → ok false */ });
test('migration yoksa gerçek gönderim kapalı, deneme açık', async () => { /* migrationVar false → kampanyaAc 503; denemeGonder ok */ });
```

- [ ] **Step 2: Çalıştır.** FAIL.
- [ ] **Step 3: `lib/pazarlama.ts`'i yaz.** `parcaGonder` akışı: kampanya oku → `claimIdler.length > PAZARLAMA_SINIR.parca` ise 400 → `hamVeri` + `aliciListesi(kampanya.sablon)` → istenen her id için uygunluk (yok/seçilemez → `atlandi`) → günlük kalan = `sinir - gunlukGonderilen(istanbulGunBasi(simdi))`, fazlası `atlandi` + `durdu='gunluk_sinir'` → `satirAyir(…, simdi - 10 dk)` → her sahip olunan satır için sırayla `epostaOlustur` + `postaci`; çağrılar arası 600 ms bekleme (`bekle` parametresi testte 0) → `satirSonuc`; `kota:true` gelirse kalan sahip olunan satırlar `hata: 'gönderilmedi (kota)'` ve `durdu='kota'`.
  - `parcaGonder`'a test için `bekle?: (ms: number) => Promise<void>` alanı eklenir (varsayılan `setTimeout`).
- [ ] **Step 4: Çalıştır.** `npm test` → PASS.

---

### Task 4: Veritabanı, Supabase deposu ve API rotaları

**Files:**
- Create: `supabase/migrations/2026-11-24_pazarlama.sql`, `lib/pazarlama-depo.ts`, `app/api/admin/pazarlama/route.ts`, `app/api/eposta-iptal/route.ts`

**Interfaces:**
- Consumes: Task 3 `PazarlamaDepo`, `Postaci` ve motor fonksiyonları; `isAdminRequest` + `ADMIN_EMAIL` (`lib/admin-auth.ts`), `sahiplikIstemcisi()` (`lib/sahiplik.ts`), `puanHesapla`/`profilPuaniHesapla` (`lib/profil-puani*.ts`), `kontenjanOku` (`lib/erken-uye-sayac.ts`), `tabloYok` (`lib/entity-sil.ts`), `sendEmail` (`lib/email.ts`), `DEMO_KLINIK_ID`.
- Produces: `supabaseDepo(db: SupabaseClient): PazarlamaDepo`, `resendPostaci: Postaci`; HTTP:
  - `GET /api/admin/pazarlama?sablon=kod` → `pazarlamaDurumu` JSON
  - `POST /api/admin/pazarlama` `{ aksiyon: 'deneme', sablon, konu, metin, claimId }` | `{ aksiyon: 'kampanya', sablon, konu, metin }` | `{ aksiyon: 'gonder', kampanyaId, claimIdler }` | `{ aksiyon: 'ret', email }` (yönetici "e-posta istemiyor" işareti) → hata `{ error }` + durum kodu
  - `GET /api/eposta-iptal?t=` → HTML onay sayfası (form `method=post` aynı URL); `POST /api/eposta-iptal?t=` → HTML teşekkür (gövde `List-Unsubscribe=One-Click` ise kaynak `tek_tik`, değilse `baglanti`); geçersiz token → aynı nötr sayfa ("Bağlantı geçersiz ya da süresi dolmuş").

- [ ] **Step 1: Migration'ı yaz.** Spec "Veritabanı" bölümü; ek olarak `pazarlama_epostalari.updated_at timestamptz not null default now()`, `durum` check (`gonderiliyor|gonderildi|hata`), `unique (kampanya_id, alici)`, `unique (iptal_token)`, indeks `(durum, updated_at)`, `(alici, sablon)`; üç tabloda RLS açık, politika yok; sonda `NOTIFY pgrst, 'reload schema';`. Başlık yorumu kaldırma migration'ı üslubunda (SQL Editor'da elle çalıştırılır, tekrar çalıştırmak güvenli).

- [ ] **Step 2: `supabaseDepo`'yu yaz.**
  - `hamVeri`: onaylı claimler (sayfalı, 1000'lik), `email_aboneleri` `tip='isletme'`, `pazarlama_ret` + `kaldirma_eposta_ret` (tablo yoksa boş), profil verisi her claim profili için: klinik/doktor → `puanHesapla` sonucu (eksikler = `puan < max` kalemlerin `baslik`ı), yanıtsız yorum sayısı `yorumlar` (`hidden` değil, `reply_text` boş), `hekimkartlar` varlığı, entity tablosundan `premium` (`SAHIPLIK_TABLO`); `ozvelo_baglantilari` `durum in ('bekliyor','aktif')` ve `booking_bekleme.email` (tablo yoksa boş); `pazarlama_epostalari` `durum='gonderildi'` (alici, sablon, created_at); `kontenjanOku` → `sonuc ? max(0, kalan) : null`.
  - `satirAyir`: önce `upsert(..., { onConflict: 'kampanya_id,alici', ignoreDuplicates: true }).select()` (dönen = yeni eklenenler), sonra `update({ durum:'gonderiliyor', updated_at: now })` `.eq('kampanya_id').in('alici', kalanlar).or('durum.eq.hata,and(durum.eq.gonderiliyor,updated_at.lt.<bayatOnce>)').select()`; ikisinin birleşimi döner.
  - `retEkle`: `pazarlama_ret` upsert + `email_aboneleri` `tip='isletme'` satırları `aktif=false`.
  - `migrationVar`: `pazarlama_kampanyalari` üzerinde `select id limit 1`, `tabloYok` ise false.
  - `resendPostaci`: `sendEmail({ to, subject, html, replyTo, headers, idempotencyKey })`; `skipped` → `{ ok:false, hata:'RESEND_API_KEY yok', kota:false }`; hata metni `/rate|limit|quota|daily/i` → `kota:true`.

- [ ] **Step 3: Rotaları yaz.** Admin rotası: `isAdminRequest` değilse 403; `export const dynamic = 'force-dynamic'`, `maxDuration = 60`; `sinir = Number(process.env.PAZARLAMA_GUNLUK_SINIR) || 60`; `site = 'https://www.hekimhane.com.tr'`. İptal rotası: herkese açık, yalnız token alır, HTML `mailShell` üslubunda, `noindex` meta.

- [ ] **Step 4: Tip kontrolü.** `npx tsc --noEmit 2>&1 | grep -E "pazarlama|eposta"` → çıktı yok. `npm test` → PASS.

---

### Task 5: Admin sekmesi

**Files:**
- Create: `app/admin/PazarlamaTab.tsx`
- Modify: `app/admin/page.tsx` (`TabKey` birleşimine `'pazarlama'`; `SIDEBAR_GROUPS` İçerik grubunun başına `{ key: 'pazarlama', label: 'Pazarlama', icon: IC.users }` ya da uygun mevcut ikon; render: `{tab === 'pazarlama' && <PazarlamaTab />}`)

**Interfaces:**
- Consumes: Task 1 `PAZARLAMA_SABLONLARI`, `epostaOlustur`, `metniDogrula`, `YER_TUTUCULAR`, `PAZARLAMA_SINIR`; Task 4 HTTP sözleşmesi; `C` (`app/admin/tema.ts`).

- [ ] **Step 1: Bileşeni yaz.** Spec "Akış" 1–8:
  - Şablon kartları (ad, tür rozeti "Hizmet" yeşil / "Tanıtım" amber, seçilebilir alıcı sayısı) — sayılar şablon seçilince GET ile gelir.
  - Konu + metin düzenleme (şablon değişince sıfırlanır), altında yer tutucu ipuçları, `metniDogrula` hatası anlık.
  - Alıcı tablosu: onay kutusu (seçilemezse devre dışı + neden etiketi), ad, profil, puan, etiketler ("12 Kas'ta aldı", "Onay yok"); "Tümünü seç / kaldır"; satıra tıklayınca önizleme kişisi.
  - Önizleme: `iframe srcDoc={epostaOlustur(...).html}` (iptal URL'i önizlemede `#`), üstünde Kime / Konu.
  - "Kendime deneme gönder" → `aksiyon:'deneme'`.
  - "N kişiye gönder" → sayfa içi onay kutusu (şablon, tür, kişi sayısı, konu; günlük kalan N'den azsa "Bugün en fazla X kişiye gider, kalanı yarın Devam et ile" uyarısı) → `aksiyon:'kampanya'` → seçilileri 10'luk parçalarla sırayla `aksiyon:'gonder'`; ilerleme çubuğu + gönderildi/atlandı/hata; `durdu` gelirse durur ve sebebi yazar. Gönderim sürerken sekme kapatma uyarısı (`beforeunload`).
  - Önizlenen kişinin yanında "E-posta istemiyor" düğmesi (onay kutusu ile) → `aksiyon:'ret'`, liste yenilenir.
  - Geçmiş kampanyalar tablosu; `bekleyen > 0` ya da `hata > 0` olanda "Kalanlara devam et": o kampanyanın şablonu için listeyi yeniden çekip bu kampanyada gönderilmemiş seçilebilirleri gönderir.
  - Migration yoksa üstte uyarı: "supabase/migrations/2026-11-24_pazarlama.sql dosyasını Supabase SQL Editor'da çalıştırın. O zamana kadar yalnız Kendime deneme gönder çalışır."
- [ ] **Step 2: Tip kontrolü.** `npx tsc --noEmit 2>&1 | grep -E "PazarlamaTab|admin/page"` → yeni hata yok.

---

### Task 6: Tarayıcıda doğrulama, yol haritası, notlar

**Files:**
- Modify: `lib/yol-haritasi.ts` (YAPILANLAR başına 2026-11-24 kaydı, alan "Admin"; YAPILACAKLAR'a: `siz` — "Pazarlama tablolarını Supabase'de çalıştırın" (öncelikli), `avukat` — "Ticari e-posta onaylarının İYS'ye bildirilmesi ve hekimlerin alıcı türü"), `CLAUDE.md` (Pazarlama bölümü: dosyalar, onay kuralı, günlük sınır env, test komutu)
- Scratchpad: sahte Supabase + sahte Resend sunucusu (repo dışında)

- [ ] **Step 1: Sahte ortam.** Ozvelo'daki `scripts/partner-e2e/sahte-supabase.mjs`'in Hekimhane şemasıyla kullanılıp kullanılamayacağına bak; kullanılamıyorsa scratchpad'de en küçük REST + Auth (`/auth/v1/user` → ADMIN_EMAIL) + Resend (`POST /emails` kaydeden) sahtesi. `.claude/launch.json`'a `hekimhane-pazarlama-3122` girişi (sahte URL'ler, `RESEND_BASE_URL`, `PAZARLAMA_GUNLUK_SINIR=3`). Veri: 5 claim (biri onaylı abone, biri eski onaysız abone, biri ret, biri deneme profili, biri iki profilli).
- [ ] **Step 2: Kontroller.** Admin → Pazarlama açılır; `asistan`'da yalnız onaylı seçilebilir; önizleme ad/profil/puanla doğru; deneme yalnız admine; 4 kişiye gönder → sınır 3'te durur, "Kalanlara devam et" görünür; iptal bağlantısı GET'te değişiklik yapmaz, POST'ta retler ve kişi listeden düşer; konsolda hata yok. Ekran görüntüsü.
- [ ] **Step 3: Son kontrol.** `npm test` PASS; `npx tsc --noEmit` yeni hata yok; `npm run build` başarılı.
- [ ] **Step 4: Yol haritası ve CLAUDE.md** güncellenir. Commit kullanıcı isterse.

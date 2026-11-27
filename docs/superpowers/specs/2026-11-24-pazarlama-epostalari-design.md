# Admin → Pazarlama: profil sahiplerine şablonlu toplu e-posta — tasarım

Tarih: 2026-11-24 · Durum: taslak, kullanıcı onayı bekliyor

## Amaç ve neden

Yönetici (site sahibi), Hekimhane'de profilini sahiplenmiş doktor ve kliniklere adlarıyla
hitap eden e-postalar göndermek istiyor. İki amaç var:

1. **İlişki ve hizmet:** hal hatır sormak, profil bilgilerini güncellemek için ücretsiz yardım
   teklif etmek (yanıtlayıp bilgileri yazmaları ya da ücretsiz görüşme ayarlamaları yeterli).
2. **Satış:** Instagram, Facebook, web sitesi ve telefondan gelen mesajlara anında dönemeyenlere
   kendilerine özel yapay zekâ asistanını (Hekimhane Booking, Ozvelo ortaklığı) tanıtmak.

Bunlara ek olarak Hekimhane'nin var olan özelliklerinden beslenen başka hazır şablonlar.
Yönetici panele girip gönderir; e-postalar **yalnız yönetici onay verdiğinde** gider. Gönderimden
önce her alıcının e-postası olduğu gibi önizlenir.

## Hedefler

- Admin paneline **Pazarlama** sekmesi: şablon seç → alıcı listesi kendiliğinden çıkar →
  işaret kaldırarak kişi çıkar → herhangi bir alıcının gerçek e-postasını önizle →
  kendine deneme gönder → "N kişiye gönder" onayı → ilerleme ve sonuç.
- Kişiselleştirme: ad soyad, profil adı, profil puanı ve eksik kalemler, yanıt bekleyen yorum sayısı.
  Değeri olmayan alanın geçtiği paragraf o kişinin e-postasından kendiliğinden düşer.
- Her e-postada tek tıkla "bu e-postaları almak istemiyorum" bağlantısı ve
  `List-Unsubscribe` / `List-Unsubscribe-Post` başlıkları.
- Aynı şablonun aynı kişiye ikinci kez gitmesini engelleyen gönderim kaydı.

## Hedef dışı

- Otomatik / zamanlanmış gönderim, cron, damla kampanyalar. Her gönderim yöneticinin elinden çıkar.
- Sahiplenilmemiş profillere, hasta listesine ya da işletme tablolarındaki herkese açık
  e-postalara gönderim (soğuk e-posta yok).
- Açılma/tıklama takibi (piksel, yönlendirmeli bağlantı).
- SMS / WhatsApp.
- İYS'ye onay/ret yükleme. Hukuki kontrol avukata bırakılır (Yol Haritası'na madde olarak eklenir).

## Anti-hedefler (çalışsa bile başarısızlık sayılır)

- E-posta onayı vermemiş birine tanıtım e-postası gitmesi.
- Abonelikten çıkmış birine bu bölümden herhangi bir e-posta gitmesi.
- Asistan ya da Pro gibi ücretli bir şeyin "ücretsiz" diye yazılması; kodda olmayan bir özelliğin vaat edilmesi;
  "öne çıkma / sıralama / daha çok hasta" vaadi (Pro sıralamayı etkilemez).
- Yarım kalan bir gönderimin tekrar başlatılınca aynı kişiye ikinci e-posta atması.
- Alıcı adresinin istemciden alınması (sunucu her zaman veritabanından çözer).

## Kısıtlar (koddan)

- **Sahiplik kuralı** (`lib/sahiplik.ts`): sahiplenilmiş = `claim_requests.status='approved'` ve
  `role` alanı `[yönetici]` ile başlamayan satır. Alıcı adı `claimant_name`, adresi `email` (küçük harf),
  profil `entity_type` + `entity_id` + `entity_name`.
- **Onay kaynağı:** `email_aboneleri` satırı, `tip='isletme'`, `aktif=true` **ve** şu ikisinden biri:
  `kaynak='booking'` (bülten kutusu baştan beri zorunlu, 2026-10-24) ya da `created_at >= 2026-10-27`
  (Europe/Istanbul). Neden: eski satırlar onaysız yazıldı — `/giris` 2026-10-10'a kadar her işletme
  girişinde/kaydında `isletme` satırı açıyordu, sahiplenme formu 2026-10-26'ya (d990671) kadar her
  başvuranı kutusuz ekliyordu. 26 Ekim'in kendisi dağıtım saati bilinmediği için dışarıda.
  Onay kişiye bağlıdır: adresin bu kurala uyan herhangi bir aktif `isletme` satırı varsa onay var.
  Sonuç: tanıtım e-postaları ilk üyelerin çoğuna gidemez; bu bilerek kabul edilen bir daralmadır.
- **Profil puanı** yalnız `klinik` ve `doktor` için hesaplanıyor (`lib/profil-puani*.ts`,
  `puanHesapla(admin, tip, id)` → `{ puan, kalemler[] }`, eksik kalem = `puan < max`).
  Hastane/eczane alıcılarında puan paragrafı düşer.
- **Yorumlar:** `yorumlar` (entity_type, entity_id, reply_text, hidden). Yanıt bekleyen =
  yayında olup `reply_text` boş olan.
- **E-posta:** `lib/email.ts` → Resend 6.18 (`resend.batch.send` ve `headers` destekli),
  gönderen `bildirim@hekimhane.com.tr`, `mailShell()` şablonu. `sendEmail` şu an `headers` almıyor;
  genişletilecek. Yanıt adresi `ADMIN_EMAIL` → yanıtlar yöneticiye gelir.
- **Ücretli/ücretsiz dili:** `lib/kaldirma-sablonlari.ts` başındaki metin kuralı geçerli: yalnız kodda
  gerçekten var olan özellik yazılır; Booking ücretli ve başvuruyla kurulur; Pro'daki "ücretsiz"
  yalnız erken üye kontenjanı okunabiliyor ve **sürerken** (kalan > 0) yazılır (`kontenjanOku`).
- **Vercel süre sınırı:** tek istekte yüzlerce e-posta gönderilmez. Gönderim, istemcinin sırayla
  çağırdığı küçük parçalar halinde yapılır.
- **Resend kotası:** plan bilinmiyor (ücretsiz plan günde 100) ve aynı anahtar randevu bildirimleri
  ile hatırlatma cron'u tarafından da kullanılıyor; bu akışlardaki hata sessizce yutuluyor.
  Kullanıcı kararı: pazarlama için **günlük sınır** — `PAZARLAMA_GUNLUK_SINIR` env (varsayılan 60),
  sunucu o günün (Europe/Istanbul) `gonderildi` satırlarını sayıp aşanı göndermez; kalanlar
  "Kalanlara devam et" ile ertesi gün gider. Kota hatasında da gönderim durur.
- **Migration:** yeni tablolar SQL Editor'da elle çalıştırılır. Tablolar yoksa gerçek gönderim kapalı
  (fail-closed), "kendime deneme" çalışır — kaldırma e-postalarıyla aynı davranış.
- **Yol Haritası** (`lib/yol-haritasi.ts`) iş bitince güncellenir (CLAUDE.md kuralı).
- Tasarım: emoji yok, inline SVG ikon, en kalın 600, `app/admin/tema.ts` renkleri.

## Yaklaşımlar

1. **Toplu gönderim, tek onay — SEÇİLDİ.** Liste kendiliğinden çıkar, hepsi işaretli gelir,
   yönetici istemediklerini çıkarır, herhangi birini önizler, kendine deneme gönderir, tek onayla
   hepsine gönderir. Hızlı; tek riskli an onay anı, onu önizleme + deneme + onay penceresindeki sayı korur.
2. **Kişi kişi gönderim.** Her alıcı için ayrı "Gönder" ve kişiye özel metin. En kişisel ama yüzlerce
   alıcıda yorucu. Reddedildi.
3. **Listeyi Resend Broadcasts / Mailchimp'e aktarmak.** Kod az ama kişiye özel puan/eksik/yorum verisi
   ve hizmet–tanıtım onay ayrımı kaybolur, ret listesi iki yerde tutulur. Elendi.

Kullanıcı 1'i seçti (2026-11-24).

## Kullanıcının kararları

- Alıcılar: **sahiplenilmiş profillerin sahipleri.**
- Gönderimi yönetici panelden kendisi yapar; **onay vermeden hiçbir e-posta gitmez.**
- Gönderimden önce e-postanın örneği görülür.
- Gönderim biçimi: **toplu, tek onay.**
- Pro e-postası **ücretsiz açma** teklif eder; yönetici elle açar.
- Resend planı bilinmiyor → pazarlamaya **günlük sınır** (varsayılan 60).
- **360° çekim şablonu çıkarıldı.**
- Tanıtım onayı eski kayıtlar için sayılmaz (Kısıtlar → onay kuralı); kullanıcıya bildirildi.
- Konuşmada gösterilen iki örnek e-posta (bilgi güncelleme yardımı, yapay zekâ asistanı) metin temeli.

## Tasarım

### Şablonlar (`lib/pazarlama-sablonlari.ts`, istemci + sunucu ortak)

Her şablon: `kod`, `ad`, `tur` (`hizmet` | `tanitim`), `konu`, `metin` (düz metin, paragraflar boş
satırla), `butonlar` ({ etiket, href }), isteğe bağlı `kosul` (alıcı listesine girme koşulu).

Yer tutucular: `{ad}`, `{profil}`, `{puan}`, `{eksikler}`, `{yanitsiz_yorum}`, `{profil_link}`.
Bir paragrafta değeri boş olan yer tutucu varsa paragraf o alıcı için tamamen çıkarılır.
Yer tutucu değerleri HTML'e kaçışlanarak (`esc`) konur.

| kod | ad | tür | alıcı koşulu |
|---|---|---|---|
| `halhatir` | Hal hatır + ücretsiz bilgi güncelleme | hizmet | hepsi |
| `asistan` | Yapay zekâ asistanı (Hekimhane Booking) | tanıtım | hepsi (onaylılar) |
| `yorumlar` | Yanıt bekleyen yorumlarınız | hizmet | yanıtsız yorumu > 0 |
| `ucretsiz` | HekimKart ve yorum toplama kartı | hizmet | HekimKart'ı olmayanlar |
| `pro` | Hekimhane-Pro (erken üyelere ücretsiz) | tanıtım | Pro olmayanlar |
| `makale` | Hekimhane'de makale yayınlama | tanıtım | hepsi (onaylılar) |
| `serbest` | Serbest metin | tanıtım | hepsi (onaylılar) |

Hizmet/tanıtım ayrımı **benim kararım**: ücretli bir şey satan ya da yeni bir teklif sunan her şey
tanıtımdır; üyenin zaten sahip olduğu ücretsiz özellikleri ve profil durumunu anlatan e-posta hizmettir.
`serbest` güvenli tarafta kalmak için tanıtım sayılır. Tanıtım şablonlarının alıcı listesine yalnız
onaylılar girer; onaysızlar listede gri ve işaretlenemez görünür ("e-posta onayı yok").

Her şablonun metni yazılırken iddia ettiği her şey kodda/sayfada doğrulanır
(`/booking` KANALLAR, `/hekimkart`, panel yorum toplama kartı, `/pro` + `PRO_FIELDS`,
`/makale-yayinla`, `/ucretsiz-gorusme`). Şablon dosyasının başına kaldırma
şablonlarındaki gibi doğrulama notu yazılır.

**`pro` teklifi (kullanıcı kararı):** "İlk üyelerimize Hekimhane-Pro'yu ücretsiz açıyoruz; bu e-postayı
yanıtlamanız yeterli." Yanıt gelince yönetici Pro'yu Admin → Premium Üyeler'den elle açar (yeni bir
otomatik verme adımı kurulmaz). Bu paragraf `{pro_kalan}` yer tutucusuna bağlıdır: kontenjan
okunamazsa ya da 0 ise paragraf düşer ve e-posta Pro'yu ücretli (`PRO_FIYAT_ETIKET`, /pro) anlatır.
Kontenjan her parçada sunucuda yeniden okunur; yarıda kalıp günler sonra sürdürülen kampanya eski
"ücretsiz" cümlesini taşımaz.

**360° çekim şablonu yok (kullanıcı kararı):** hizmet hazır değil; `/360-fotograf` sayfası doğrulama
kaynağı olarak kullanılamaz.

### Alıcı listesi (sunucu, `lib/pazarlama.ts`)

1. Onaylı ve yönetici olmayan `claim_requests` satırları.
2. Adrese göre tekilleştir: bir kişiye bir e-posta. Kişinin birden çok profili varsa e-posta en eksik
   (puanı en düşük, eşitse en yeni onaylanan) profil üzerinden kişiselleşir. *(Benim kararım.)*
3. Her alıcı için: ad (boşsa "Merhaba," ile başlar), profil adı, profil linki, puan + eksik kalem
   başlıkları (en çok 3), yanıtsız yorum sayısı, HekimKart var mı, Pro mu, onay var mı.
4. Hariç tutma: `pazarlama_ret`'teki adresler, `kaldirma_eposta_ret`'teki adresler, şablon koşulunu
   tutmayanlar, deneme hesabı profili (Admin → Deneme Hesabı, Lilly Diş Kliniği). Tanıtımda onaysızlar.
   `asistan` şablonunda Ozvelo'ya zaten bağlı olan profiller (bkz. `docs/ozvelo-partner-baglantisi.md`)
   ve Booking başvurusu yapmış adresler de hariç. *(Benim kararım.)*
5. Bu şablonu daha önce almış olanlar listede kalır ama **işaretsiz** gelir ve tarihle etiketlenir
   ("12 Kas'ta aldı"); yönetici isterse işaretleyebilir.

Liste verisi yalnız yönetici oturumuyla (`isAdminRequest`) okunur. İstemciye giden alıcı kaydında
e-posta adresi gösterim için vardır; gönderimde sunucu adresi istemciden almaz, claim id'den yeniden çözer.

### Akış (Admin → Pazarlama, `app/admin/PazarlamaTab.tsx`)

1. Sol: şablon kartları (ad, tür rozeti, uygun alıcı sayısı).
2. Orta: konu ve metin düzenlenebilir (yer tutucu listesi ipucu olarak), butonlar şablondan gelir.
3. Sağ / alt: alıcı listesi — onay kutusu, ad, profil, puan, durum etiketleri. "Tümünü seç / kaldır".
4. Listeden kişiye tıklayınca **o kişiye gidecek e-postanın birebir önizlemesi** (aynı HTML üreticisi,
   iframe `srcDoc`).
5. "Kendime deneme gönder": seçili önizleme kişisinin verisiyle yalnız `ADMIN_EMAIL`'e, kayıt yazmadan.
6. "N kişiye gönder" → onay penceresi: şablon adı, tür, kişi sayısı, konu. Onayla.
7. Gönderim: istemci seçili claim id'lerini 25'lik parçalarla sırayla `POST`'lar; ilerleme çubuğu,
   gönderildi / atlandı / hata sayıları. Hata (ör. kota) gelirse durur ve sebebi gösterir.
8. Alt: geçmiş kampanyalar (tarih, şablon, konu, gönderildi/hata sayısı). Yarım kalan kampanyada
   "Kalanlara devam et".

Sekme, kenar çubuğunda **İçerik** grubunda "E-posta Listeleri"nin üstüne eklenir.

### Sunucu

- `app/api/admin/pazarlama/route.ts`
  - `GET ?sablon=kod` → `{ alicilar[], kampanyalar[], migration, kontenjanKalan }`
  - `POST { aksiyon:'deneme', sablon, konu, metin, claimId }`
  - `POST { aksiyon:'kampanya', sablon, konu, metin }` → kampanya kaydı açar, `{ kampanyaId }`
  - `POST { aksiyon:'gonder', kampanyaId, claimIdler[] (≤25) }` → her id için yeniden uygunluk
    kontrolü (sahiplik, ret, onay, aynı kampanyada daha önce gönderildi mi), kişiye özel HTML,
    tek `resend.batch.send` çağrısı, sonuçları kaydeder → `{ gonderildi, atlandi[], hata? }`
- Konu/metin kampanya kaydında saklanır; parçalar kampanyadaki konu/metni kullanır (istemci her
  parçada metni yeniden göndermez → yarıda metin değişemez).
- `lib/email.ts`: `MailOpts.headers` eklenir; `sendBatch(items)` eklenir (KEY yoksa `skipped`).
- Başlıklar: `List-Unsubscribe: <https://www.hekimhane.com.tr/api/eposta-iptal?t=TOKEN>`,
  `List-Unsubscribe-Post: List-Unsubscribe=One-Click`.

### Abonelikten çıkma

- Her gönderim satırına tahmin edilemez bir `iptal_token` (uuid v4) yazılır; bağlantı bunu taşır.
- `GET /api/eposta-iptal?t=` → küçük, markalı bir onay sayfası ("E-postaları durdur" düğmesi).
  GET tek başına hiçbir şey değiştirmez (e-posta tarayıcılarının bağlantı önizlemesi yanlışlıkla
  iptal etmesin diye).
- `POST /api/eposta-iptal` (düğme ya da tek tık başlığı) → adres `pazarlama_ret`'e yazılır ve
  o adresin `email_aboneleri` `tip='isletme'` satırları `aktif=false` yapılır. Teşekkür sayfası.
- Ret, yalnız bu bölümün e-postalarını ve tanıtım onayını kapatır; randevu bildirimi gibi işlem
  e-postalarına dokunmaz.
- Ayrıca yanıtla "istemiyorum" diyenler için admin listesinde elle "e-posta istemiyor" işareti.

### Veritabanı (`supabase/migrations/2026-11-24_pazarlama.sql`)

- `pazarlama_kampanyalari` (id, sablon, tur, konu, metin, created_at)
- `pazarlama_epostalari` (id, kampanya_id, alici, claim_id, entity_type, entity_id, sablon,
  durum `gonderildi|hata`, hata, resend_id, iptal_token uuid unique, created_at);
  unique (kampanya_id, alici) → aynı kampanyada çifte gönderim veritabanı düzeyinde engellenir.
- `pazarlama_ret` (alici pk, kaynak `baglanti|tek_tik|yonetici`, created_at)
- RLS açık, politika yok (yalnız service role).

Çifte gönderim koruması *(benim kararım)*:
- Parça gönderilmeden önce her alıcı için satır `durum='gonderiliyor'` ile eklenir ya da var olan
  `hata` satırı `gonderiliyor`'a çekilir. Satır zaten `gonderildi` ise o alıcı atlanır.
- 10 dakikadan eski `gonderiliyor` satırı (sekme kapanmış / istek kopmuş) yeniden denenebilir sayılır.
- Resend çağrısı `idempotencyKey = kampanyaId + alici` ile yapılır (SDK 6.18 destekliyor; Resend aynı
  anahtarla 24 saat içinde ikinci kez göndermez). Böylece "gitti mi gitmedi mi" belirsiz kalan satır
  yeniden denenince çift e-posta çıkmaz.
- Kota/ağ hatasında satırlar `hata` olur, kampanya "Kalanlara devam et" ile bunları yeniden dener.

### E-posta görünümü

`mailShell` iskeleti; altta tür'e göre sabit, düzenlenemez not:
- hizmet: "Bu e-posta Hekimhane'deki {profil} profiliniz nedeniyle gönderildi." + iptal bağlantısı
- tanıtım: "Bu ticari elektronik ileti, verdiğiniz onaya dayanarak Hekimhane (www.hekimhane.com.tr,
  info@hekimhane.com.tr) tarafından gönderildi." + "Abonelikten çık" bağlantısı.

### Örnek metinler (kullanıcıya gösterilen, temel alınacak)

**`halhatir`** — Konu: `{profil} profiliniz için küçük bir not`

> Merhaba {ad},
>
> Nasılsınız? {profil} profilinizi Hekimhane'de sahiplendiğinizden beri her şey yolunda mı, kısaca sormak istedik.
>
> Hastalar sizi ararken önce profilinize bakıyor. Profilinizin doluluk puanı şu an 100 üzerinden {puan}. Eksik görünenler: {eksikler}.
>
> Bunlarla uğraşacak vaktiniz yoksa biz ücretsiz yardımcı olalım. Bu e-postayı güncel bilgilerle yanıtlamanız ya da kısa bir görüşme ayarlamanız yeterli, profilinizi sizin yerinize düzenleriz.
>
> [Profilimi aç → /panel] [Ücretsiz görüşme ayarla → /ucretsiz-gorusme]
>
> İyi çalışmalar, Hekimhane ekibi

(Puan paragrafı `{puan}`/`{eksikler}` boşsa — hastane, eczane ya da eksiksiz profil — düşer.)

**`asistan`** — Konu: `Telefona ve mesajlara anında dönemediğiniz oluyor mu?`

> Merhaba {ad},
>
> Hasta muayenedeyken çalan telefon, akşam gelen Instagram mesajı, web sitenizden gece yazılan soru… Hepsine anında dönmek kolay değil. Cevap gecikince hasta da çoğu zaman başka bir yere yazıyor.
>
> Bunun için {profil}'ye özel bir yapay zekâ asistanı kurabiliriz. Asistanı sizin çalışma saatleriniz ve hizmetlerinizle biz eğitiyoruz:
> • Telefonlarınızı 7/24 doğal bir sesle yanıtlar, gerektiğinde çağrıyı ekibinize aktarır.
> • Instagram ve Facebook mesajlarını yanıtlar, randevu taleplerini toplar.
> • Web sitenize eklenir, ziyaretçinin sorusunu anında yanıtlar ve uygun saati sunar.
>
> İsterseniz 15 dakikalık bir görüşmede sizin için nasıl çalışacağını gösterelim.
>
> [Asistanı inceleyin → /booking] [Görüşme ayarla → /ucretsiz-gorusme]
>
> İyi çalışmalar, Hekimhane ekibi

Maddeler `/booking` sayfasındaki KANALLAR ile aynı; "ücretsiz" geçmez. `{profil}'ye` gibi Türkçe ek
uyumu builder'a kalır (ek gerektirmeyen cümle kurmak en güvenlisi).

## Test

- Saf fonksiyonlar (yer tutucu doldurma, paragraf düşürme, alıcı uygunluk kuralları, HTML kaçışlama)
  için birim testleri.
- Uçtan uca: yerel sahte Supabase + sahte Resend ile (`.env.local` canlı anahtar içermiyor ama
  yine de canlı veritabanına yazan test yapılmaz). Senaryolar: onaysız kişi tanıtım listesinde
  işaretlenemez; ret edilen hiç görünmez; parça iki kez gönderilirse ikinci kez e-posta çıkmaz;
  kota hatasında durur ve devam et çalışır; iptal bağlantısı GET'te bir şey değiştirmez, POST'ta
  retler; önizleme HTML'i gönderilen HTML ile aynı.
- Tarayıcıda admin sekmesinin ekran görüntüsü.

## Builder'a bırakılanlar

- Bileşen yerleşimi ve tam metinler (yukarıdaki kurallar ve konuşmadaki örnekler çerçevesinde).
- Parça boyutu (25 öneri; Resend batch sınırı 100).
- Eksik kalem başlıklarının kısaltılması.
- Birim test aracı (projede yoksa en hafif seçenek; `node --test` + tsx gibi).

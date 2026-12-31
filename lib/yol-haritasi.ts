/**
 * Yol haritası — admin paneli "Yol Haritası" sekmesinin TEK KAYNAĞI.
 *
 * YALNIZ SUNUCUDA OKUNUR (`/api/admin/yol-haritasi`, admin oturumu şart).
 * İstemci bileşenine import ETME: içinde açık güvenlik notları var; istemciye
 * girerse /admin'in JS paketinden herkes okuyabilir.
 *
 * Bakım kuralı (CLAUDE.md → "Yol Haritası"):
 *  - Her güncellemede YAPILANLAR'ın başına o günün tarihiyle bir kayıt eklenir
 *    (sade dille: siteye ne eklendi / ne düzeldi).
 *  - Biten yapılacak YAPILACAKLAR'dan silinir, YAPILANLAR'a yazılır.
 *  - Grupların ve maddelerin dizideki sırası = yapılma sırası.
 */

export type Kim = 'siz' | 'claude' | 'avukat' | 'ozvelo';
export type YapilacakDurum = 'yapiliyor' | 'sirada' | 'kontrol';
export type Alan =
  | 'Site' | 'Panel' | 'Admin' | 'Blog' | 'SEO' | 'Yasal'
  | 'Güvenlik' | 'Ödeme' | 'Tasarım' | 'Altyapı';

export interface Yapilacak {
  baslik: string;
  aciklama?: string;
  kim: Kim;
  durum: YapilacakDurum;
  oncelikli?: boolean;
}

export interface YapilacakGrup {
  id: string;
  baslik: string;
  aciklama: string;
  maddeler: Yapilacak[];
}

export interface Guncelleme {
  /** YYYY-MM-DD (Türkiye günü) */
  tarih: string;
  alan: Alan;
  baslik: string;
  maddeler: string[];
}

/* ───────────────────────── YAPILACAKLAR ─────────────────────────
   Sıra önemli: üstteki grup önce. */
export const YAPILACAKLAR: YapilacakGrup[] = [
  {
    id: 'yz-asistan',
    baslik: 'Hekimlere yapay zekâ asistanı (Ozvelo bağlantısı)',
    aciklama: 'İki taraf da yazıldı ve yerelde birlikte denendi; canlıya alınması sizde. Sözleşme: docs/ozvelo-partner-baglantisi.md',
    maddeler: [
      {
        baslik: 'Ortak anahtar ve imza sırrını üretin',
        aciklama: 'Biri partner anahtarı, biri en az 32 karakterlik imza sırrı. Aynı iki değer hem Ozvelo\'ya hem Hekimhane\'ye girilecek; kimseyle paylaşmayın.',
        kim: 'siz', durum: 'sirada', oncelikli: true,
      },
      {
        baslik: 'Ozvelo: veritabanı dosyasını çalıştırın, iki ayarı girip yayına alın',
        aciklama: 'Ozvelo projesinde supabase/update-2026-11-hekimhane.sql; Vercel\'de HEKIMHANE_PARTNER_ANAHTARI ve HEKIMHANE_IMZA_SIRRI. Ozvelo klasörü git deposu değil, yayına alma yöntemi oradaki notlarda.',
        kim: 'siz', durum: 'sirada',
      },
      {
        baslik: 'Hekimhane\'yi yayına alın ve dört Ozvelo ayarını girin',
        aciklama: 'Ozvelo canlıda çalışmadan GİRMEYİN: girilirse hekimler asistanı açmaya çalışır ve "Eşitlenemedi" görür. OZVELO_API_URL, OZVELO_PARTNER_ANAHTARI, OZVELO_IMZA_SIRRI, OZVELO_SITE_URL.',
        kim: 'siz', durum: 'sirada',
      },
      {
        baslik: 'Canlıda bir hekim profiliyle uçtan uca deneme',
        aciklama: 'Asistanı aç, sitenize ekleme kodu, Ozvelo\'ya giriş, e-posta/randevu/soru-cevap sayfaları, bir deneme randevusu.',
        kim: 'siz', durum: 'sirada',
      },
      {
        baslik: 'Ücretsiz deneme sınırına karar verin',
        aciklama: 'Ozvelo\'da ücretsiz planda toplam 100 yapay zekâ yanıtı var. Hekimhane sayfalarında "ücretsiz deneyin" denirken bu sınırın nasıl anlatılacağı ve Pro üyelerde ne olacağı belli değil.',
        kim: 'siz', durum: 'sirada',
      },
      {
        baslik: 'Hekimlere yönelik ana sayfa',
        aciklama: 'Önce ayrı ve aramada görünmeyen bir adreste; bağlantı canlıda çalışınca ana sayfaya alınır. Hasta araması en alta iner.',
        kim: 'claude', durum: 'sirada',
      },
    ],
  },
  {
    id: 'eposta-kanali',
    baslik: 'E-posta kanalı: Hekimhane adresini Ozvelo\'ya bağlama',
    aciklama: 'Ozvelo gelen maili okur, yanıt hazırlar ve sizin adınızla gönderir. Şu an kurulum yarıda: Ozvelo\'ya henüz hiç mail ulaşmadı ("waiting for the first forwarded email").',
    maddeler: [
      {
        baslik: 'Hangi adresin bağlanacağına karar verin',
        aciklama: 'info@ adresine KVKK başvuruları, abonelik iptali ve erken üye yanıtları da geliyor. Öneri: Ozvelo\'ya ayrı bir adres (ör. randevu@hekimhane.com.tr) bağlayın, info@ sizde kalsın.',
        kim: 'siz', durum: 'sirada',
      },
      {
        baslik: 'Ozvelo\'da insana aktarma kuralı yazın',
        aciklama: '"Personality and rules" bölümüne: KVKK, kişisel veri, iptal, iade, fatura ve hukuki konularda yanıt verme, insana aktar.',
        kim: 'siz', durum: 'sirada',
      },
      {
        baslik: 'hPanel\'de yönlendirme kurun',
        aciklama: 'Emails → Forwarders → Create forwarder: kaynak bağlanacak adres, hedef Ozvelo\'daki …@mail.ozvelo.com adresi. "This address has no mailbox" anahtarını AÇMAYIN: MX kaydı değişir, Hostinger kutunuz mail almayı bırakır.',
        kim: 'siz', durum: 'sirada',
      },
      {
        baslik: 'Deneme maili gönderin',
        aciklama: 'Gmail gibi başka bir adresten yazın. Ozvelo\'daki "Receiving" adımı yeşile dönmeli.',
        kim: 'siz', durum: 'sirada',
      },
      {
        baslik: 'Yanıtları kendi alan adınızdan gönderin (isteğe bağlı)',
        aciklama: 'Ozvelo\'nun "Show DNS records" kayıtları. Alan adında yalnız BİR SPF kaydı olabilir: ikincisini eklemeyin, mevcut kayda birleştirin. Eklemeden önce kayıtları Claude\'a gösterin, birleştirilmiş SPF birlikte yazılsın.',
        kim: 'siz', durum: 'sirada',
      },
      {
        baslik: 'KVKK ve hasta aydınlatma metnine e-posta işlemesini ekle',
        aciklama: 'Hostinger (e-posta barındırma) hizmet sağlayıcı listesine girer; Ozvelo\'nun e-postaları yapay zekâyla işlemesi /kvkk ve /aydinlatma/hasta metinlerinde açıklanır.',
        kim: 'claude', durum: 'sirada',
      },
      {
        baslik: 'İlk haftalarda yanıtları kontrol ederek gönderin',
        aciklama: 'Ozvelo onaylı gönderim sunuyorsa ilk 1–2 hafta onu kullanın; yanıtlar yerine oturunca otomatiğe geçin.',
        kim: 'siz', durum: 'sirada',
      },
    ],
  },
  {
    id: 'guvenlik',
    baslik: 'Güvenlik: açık kalanlar',
    aciklama: 'Kodda bilinen ve henüz kapatılmamış açıklar. Önce birinci madde.',
    maddeler: [
      {
        baslik: 'Yorumlar tablosu herkese okunabilir',
        aciklama: 'Veritabanı kuralı herkese okuma izni veriyor: herkese açık anahtarla yorumcuların e-postaları ve onay bekleyen yorumlar okunabiliyor. Panelin yorum okumasını sunucu rotasına taşıyıp kuralı kapatmak gerekiyor (SQL gerekecek).',
        kim: 'claude', durum: 'sirada', oncelikli: true,
      },
      {
        baslik: 'Sahiplik bırakılınca Stripe aboneliği sürüyor',
        aciklama: 'İşletme sahibi sahipliği bıraktığında Pro kapanıyor ama Stripe aboneliği iptal edilmiyor; kart çekilmeye devam edebilir.',
        kim: 'claude', durum: 'sirada', oncelikli: true,
      },
      {
        baslik: 'Son sahip ayrılınca yönetici ve asistanların erişimi sürüyor',
        kim: 'claude', durum: 'sirada',
      },
    ],
  },
  {
    id: 'sql',
    baslik: 'Bekleyen SQL dosyaları: Supabase SQL Editor',
    aciklama: 'Hangilerinin çalıştırıldığını buradan göremiyorum. Çalıştırdıklarınızı söyleyin, listeden çıkarayım. Çalışmayan dosyanın özelliği sitede sessizce kapalı kalır.',
    maddeler: [
      { baslik: '2026-11-27_hekim_kurum_bagi.sql', aciklama: 'Hekimleri çalıştıkları hastane/kliniğe kayıt üzerinden bağlar ve kurum taleplerini açar. Çalışınca var olan hekimler bugünkü listeleriyle aynı şekilde bağlanır; sonundaki ikinci liste elle bakılacak hekimleri gösterir. Yoksa hastane sayfaları eskisi gibi ada göre çalışır, "kurumumu bildir" kapalı kalır.', kim: 'siz', durum: 'sirada', oncelikli: true },
      { baslik: 'Koru hastaneleri birleştirme (tek seferlik)', aciklama: 'Yukarıdaki dosyadan SONRA: supabase/tek-seferlik/2026-11-27_koru_mukerrer_birlestir.sql. Osman Alper Arslan "Özel Koru Hastanesi" listesine döner, mükerrer iki kayıt kalkar. Hastanenin adını "Koru Ankara Hastanesi" yapmak isterseniz dosyanın sonundaki iki satır hazır.', kim: 'siz', durum: 'sirada', oncelikli: true },
      { baslik: 'Niğde "Dişhekimi Çetin Bender" çift profilini birleştirme (tek seferlik)', aciklama: 'supabase/tek-seferlik/2026-11-27_cetin_bender_mukerrer_birlestir.sql. İkinci profil (…-bender-2) ilkine katılır, eski adresi ilkine yönlenir, ikinci profile verilen ücretsiz Pro yeri kontenjana döner. Dosyanın sonundaki sorgu, aynı yoldan açılmış başka çift profil varsa listeler; sonucu bana iletin, onları da birleştireyim.', kim: 'siz', durum: 'sirada', oncelikli: true },
      { baslik: 'İlçe adlarındaki bozuk yazımları düzeltme (tek seferlik)', aciklama: 'supabase/tek-seferlik/2026-11-27_ilce_yazim_duzelt.sql. Önce üstteki iki sorgu değişecek satırları listeler (ör. "Pendi̇K" → "Pendik"), sonra alttaki bölüm düzeltir. Site bu dosya olmadan da doğru çalışır (iki yazım tek sayfada toplanıyor); dosya kart ve profillerdeki ilçe yazısını düzeltir. Yayından sonra Search Console\'da site haritasını yeniden gönderin.', kim: 'siz', durum: 'sirada' },
      { baslik: '2026-11-24_pazarlama.sql', aciklama: 'Admin → Pazarlama: gönderim kaydı, abonelikten çıkma bağlantıları ve "e-posta istemiyor" listesi. Yoksa yalnız "Kendime deneme gönder" çalışır, gerçek gönderim kapalı kalır.', kim: 'siz', durum: 'sirada', oncelikli: true },
      { baslik: '2026-11-22_kaldirma_epostalari.sql', aciklama: 'Kaldırma talebi sahiplerine gönderilen e-postaların kaydı ve "e-posta istemiyor" listesi. Yoksa "Mail gönder" penceresinde yalnız "Kendime deneme gönder" çalışır.', kim: 'siz', durum: 'sirada', oncelikli: true },
      { baslik: '2026-10-26_kaldirma_karari.sql', aciklama: 'Profil kaldırma kararı: 48 saat duraklatma, yedekli kaldırma, geri yükleme. Yoksa "Kaldır" düğmesi yedek yazamadığı için silmez.', kim: 'siz', durum: 'kontrol' },
      { baslik: '2026-10-26_yorum_onay.sql', aciklama: 'Yorumcunun e-postası ve belge isteme kayıtları.', kim: 'siz', durum: 'kontrol' },
      { baslik: '2026-10-26_yorum_kurallari.sql', aciklama: 'Yorum kurallarının kabul zamanı ve "geliştirilebilir noktalar".', kim: 'siz', durum: 'kontrol' },
      { baslik: '2026-10-25_erken_uye_pro.sql', aciklama: 'İlk 150 işletmeye ücretsiz Pro, kutlama penceresi ve ana sayfa bandı.', kim: 'siz', durum: 'kontrol' },
      { baslik: '2026-10-25_web_baglantilari.sql', aciklama: 'Pro\'da 2 web bağlantısı. Yoksa Pro üye bu alanları doldurunca profil kaydı reddedilir.', kim: 'siz', durum: 'kontrol' },
      { baslik: '2026-10-25_sahiplik_duzelt.sql', aciklama: 'Doktor sahiplik kolonu ve sahiplik sayılarının yeniden hesabı.', kim: 'siz', durum: 'kontrol' },
      { baslik: 'add_booking_bekleme.sql (yeniden)', aciklama: 'Başvuru formuna "hangi özellik" kolonu eklendi; daha önce çalıştırıldıysa yeniden çalıştırılmalı.', kim: 'siz', durum: 'kontrol' },
      { baslik: 'add_premium_subscriptions.sql (yeniden)', aciklama: 'Eski sürüm abone e-postalarını herkese açan bir kural içeriyordu; yeni sürüm onu kaldırır.', kim: 'siz', durum: 'kontrol' },
      { baslik: 'add_profil_puani.sql + puan hesaplama betiği', aciklama: 'SQL\'den sonra bir kez: node scripts/profil-puani-hesapla.mjs --commit', kim: 'siz', durum: 'kontrol' },
    ],
  },
  {
    id: 'ozvelo-dogrudan',
    baslik: 'Ozvelo: posta kutusunu doğrudan bağlama',
    aciklama: 'Ozvelo projesinde yapılıyor (Hekimhane kodu değişmez). Yönlendirmeden farkı: Ozvelo tüm kutuyu görür, yanıtlar Gönderilmiş klasöründe durur, siz yanıtladığınız maile ikinci yanıt gitmez.',
    maddeler: [
      {
        baslik: 'IMAP/SMTP ile posta kutusu bağlama',
        aciklama: 'Ozvelo oturumunda yazılıyor: şifreli saklama, gelen postayı düzenli çekme, aynı yazışmanın içinde yanıt. Bitince Hekimhane adresi yönlendirme yerine bununla bağlanabilir.',
        kim: 'ozvelo', durum: 'yapiliyor',
      },
      {
        baslik: 'Hostinger ile bağlan',
        aciklama: 'Kullanıcı hPanel\'den API anahtarı yapıştırır; Ozvelo webhook\'u kendisi kurar, mail anında gelir.',
        kim: 'ozvelo', durum: 'sirada',
      },
      { baslik: 'Microsoft 365 / Outlook ile bağlan', kim: 'ozvelo', durum: 'sirada' },
      {
        baslik: 'Gmail ile bağlan',
        aciklama: 'Google, tüm kutuyu okuma izni için ücretli ve uzun bir güvenlik denetimi istiyor; en sona.',
        kim: 'ozvelo', durum: 'sirada',
      },
    ],
  },
  {
    id: 'canli-test',
    baslik: 'Canlıda denenmemiş özellikler',
    aciklama: 'Yerelde sahte veritabanıyla denendi; gerçek veritabanı ve gerçek e-postayla bir kez denenmeli.',
    maddeler: [
      { baslik: 'Panel → Profil Düzenle → Kaydet (yeni form)', kim: 'siz', durum: 'sirada' },
      { baslik: 'Yorum daveti e-postası (Panel → Yorumlar)', kim: 'siz', durum: 'sirada' },
      { baslik: 'Panelden makale gönderme ve admin onayı', kim: 'siz', durum: 'sirada' },
      { baslik: 'Booking / demo başvuru formu ve bildirim e-postası', kim: 'siz', durum: 'sirada' },
      { baslik: 'Asistan ve yönetici daveti (gerçek hesap oluşturma)', kim: 'siz', durum: 'sirada' },
      { baslik: 'Deneme hesabını kurun ve bağlantıyı kendiniz deneyin', aciklama: 'Yayından sonra Admin → Deneme Hesabı → "Deneme hesabını kur". Çıkan giriş bağlantısını gizli pencerede açıp panele girin; sonra panelden çıkış yapın.', kim: 'siz', durum: 'sirada', oncelikli: true },
    ],
  },
  {
    id: 'yasal',
    baslik: 'Yasal ve resmî işler',
    aciklama: 'Kod tarafı hazır; bu maddeler avukat ya da resmî başvuru bekliyor.',
    maddeler: [
      {
        baslik: 'Künye bilgileri',
        aciklama: 'Adres, vergi no, MERSİS, KEP ve telefon boş. Bilgileri verin; sözleşme, KVKK ve footer\'da kendiliğinden görünür.',
        kim: 'siz', durum: 'sirada',
      },
      { baslik: 'İYS kaydı (ticari elektronik ileti)', kim: 'siz', durum: 'sirada' },
      { baslik: 'VERBİS kaydı', kim: 'siz', durum: 'sirada' },
      {
        baslik: 'Aydınlatma metinleri: saklama süreleri ve yurt dışı aktarım',
        aciklama: 'Kaldırılan profil yedeği (30 gün), randevu ve sohbet kayıtlarının saklama süresi, tedarikçi ülkeleri (Supabase bölgesi doğrulanmalı).',
        kim: 'avukat', durum: 'sirada',
      },
      { baslik: 'Yorum Yayınlama Kuralları metni', kim: 'avukat', durum: 'sirada' },
      {
        baslik: 'Kaldırma talebi sahiplerine giden tanıtım içerikli e-posta',
        aciklama: 'Adres kaldırma talebi için alındı; ücretsiz özellik, Pro ve Booking anlatan e-posta (elle gönderilen ve otomatik kaldırma e-postasının alt bölümü) ticari ileti sayılabilir. Ret satırı ve "e-posta istemiyor" işareti var; İYS ve aydınlatma metnine uygunluğu kontrol edilmeli.',
        kim: 'avukat', durum: 'sirada',
      },
      {
        baslik: 'Pazarlama e-postaları: hekimlerin alıcı türü ve İYS',
        aciklama: 'Tanıtım e-postaları yalnız 27 Ekim 2026 sonrası onay verenlere (ve Booking bülten kutusunu işaretleyenlere) gidiyor; her e-postada tek tıkla çıkma ve gönderen bilgisi var. Hekimlerin tacir/esnaf sayılıp sayılmadığı, onay kayıtlarının İYS\'ye yüklenmesi ve hizmet e-postası sayılan şablonların (hal hatır, yorumlar, ücretsiz araçlar) gerçekten ticari ileti dışında kalıp kalmadığı kontrol edilmeli.',
        kim: 'avukat', durum: 'sirada',
      },
      { baslik: 'Pro sözleşme eki, veri kaynağı ve yurt dışı aktarım envanteri', kim: 'avukat', durum: 'sirada' },
    ],
  },
  {
    id: 'kucuk-eksikler',
    baslik: 'Ürün: küçük eksikler',
    aciklama: 'Acil değil; sırası gelince tek tek.',
    maddeler: [
      { baslik: '/katil\'de "bu işletme zaten listede mi?" uyarısı', aciklama: 'Mükerrer profil artık açılmıyor (aynı kişinin tekrarı birleşiyor, onayda benzer kayıt soruluyor). Kalan: başvuran yazarken "bu işletme listede olabilir — sahiplenin" önerisini formda görmesi.', kim: 'claude', durum: 'sirada' },
      { baslik: '/makale-yayinla\'daki aylık ziyaretçi sayısı yer tutucu', aciklama: 'Vercel Analytics\'ten gerçek değeri verin, sayfaya yazılsın.', kim: 'siz', durum: 'sirada' },
      { baslik: '/randevu-modulu\'ndeki "Google İşletme profili" ifadesi', aciklama: 'Google İşletme profiline randevu modülü gömülemiyor; ifade düzeltilmeli.', kim: 'claude', durum: 'sirada' },
      { baslik: 'Hastane kendi hekim listesini denetlesin', aciklama: 'Hastane profili sahiplenildiğinde sahibi "bünyemizdeki hekimler" listesini görüp yanlış eklenen hekimi bildirebilsin; sahipli hastaneye katılmak için onay şartı da düşünülebilir.', kim: 'claude', durum: 'sirada' },
      { baslik: 'Admin giriş sayfası hâlâ koyu tema', aciklama: 'Panelle uyumlu açık temaya alınmalı.', kim: 'claude', durum: 'sirada' },
    ],
  },
];

/* ───────────────────────── YAPILANLAR ─────────────────────────
   En yeni en üstte. Aynı güne birden çok kayıt girebilir. */
export const YAPILANLAR: Guncelleme[] = [
  {
    tarih: '2026-12-31', alan: 'Admin', baslik: 'Yönetim paneli girişi yenilendi',
    maddeler: [
      'Üstteki ikinci logo kalktı; soldaki "Hekimhane Yönetim" sayfanın en üstüne çıktı ve siteye dönüş bağlantısı oldu. Üst menü sola yaklaştı.',
      'Genel Bakış artık önce sizi bekleyen işleri, sonra son 30 günü ve son hareketleri gösteriyor. Booking ve ücretsiz görüşme başvuruları da menüde sayılıyor.',
      'Siteden panele geçince ekranda kalan sohbet balonu artık gizleniyor. Deneme kliniğinin örnek kayıtları son 30 gün ve son hareketlere karışmıyor.',
    ],
  },
  // ── Aralık 2026
  { tarih: '2026-12-03', alan: 'Blog', baslik: 'Blogda duyuru: 28 günde 666 bin gösterim', maddeler: [
    'Blogda yeni bir haber yazısı var: Hekimhane son 28 günde Google aramalarında 666 bin kez görüntülendi, 22,9 bin ziyaret aldı (gösterim yüzde 204, tıklama yüzde 152 arttı). Yazı rakamların ne anlama geldiğini ve bu dönemde sitede neler değiştiğini anlatıyor.',
    'Rakamlar kendi Google kayıtlarımızdan; başka sitelerle kıyaslama verimiz olmadığı için "en hızlı büyüyen" gibi bir iddia yazılmadı.',
  ]},
  // ── Kasım 2026
  { tarih: '2026-11-27', alan: 'SEO', baslik: 'Aynı ilçenin iki ayrı adresi tek sayfada birleşti', maddeler: [
    'Bazı kayıtlarda ilçe adı bozuk yazıldığı için (ör. "Pendi̇K", "Yeni̇Mahalle") Pendik ve Yenimahalle için Google\'da iki ayrı sayfa vardı; ziyaretçi ve Google iki adres arasında bölünüyordu. Artık o ilçedeki tüm klinikler tek sayfada, başlık da düzgün yazımla çıkıyor.',
    'Eski bozuk adresler (pendi-k, yeni-mahalle ve benzerleri; diş tedavisi sayfaları ve klinik profilleri dahil) kalıcı olarak doğru adrese yönleniyor; site haritasında yalnız doğru adres var. Şehir ve ilçe seçilmiş liste adresleri de asıl ilçe sayfasını gösteriyor.',
    'Veritabanındaki bozuk ilçe adlarını düzelten dosya hazır (Supabase\'de bir kez çalıştırılmalı).',
  ]},
  { tarih: '2026-11-27', alan: 'Tasarım', baslik: 'Üst menüdeki logo yalnız sayfa açılırken bir kez hareket ediyor', maddeler: [
    'Logonun açılış hareketi artık sayfa ilk açıldığında bir kez oynuyor; fareyle üzerine gelince baştan tekrar etmiyor. Alt bilgi ve diğer yerlerdeki logo da üzerine gelince yeniden oynamıyor.',
  ]},
  { tarih: '2026-11-27', alan: 'Admin', baslik: 'Aynı işletme için ikinci profil açılması engellendi', maddeler: [
    'Listede olmayan işletme için yapılan başvurular artık kontrol ediliyor: aynı kişi aynı işletme için yeniden başvurursa yeni başvuru açılmıyor, eskisi güncelleniyor; zaten yönettiği işletmeyse "panelden yönetebilirsiniz" deniyor. (Niğde\'de bir diş hekimi iki gün üst üste başvurduğu için iki ayrı profili olmuştu.)',
    'Admin onayında benzer adlı kayıt ya da başka bir başvuru varsa yeni profil açılmadan önce bir pencere çıkıyor: "Bu kayda bağla" (ikinci profil oluşmaz) ya da gerçekten farklı işletmeyse "Yine de yeni kayıt oluştur". Admin\'e gelen başvuru e-postasında da olası mükerrerler yazıyor.',
    'Mevcut çift profil için birleştirme dosyası hazır; eski adres asıl profile yönleniyor.',
  ]},
  { tarih: '2026-11-27', alan: 'Site', baslik: 'Diş klinikleri aramasında hizmetler ve tanıtım yazısı da aranıyor', maddeler: [
    'Diş klinikleri sayfasında "implant bartın" gibi aramalar artık sonuç veriyor: kelime adda geçmese de kliniğin hizmetlerinde, hekimin uzmanlık ve baktığı hastalıklarında ya da tanıtım yazısında geçiyorsa listeleniyor. Şehir ve ilçe adı yazılırsa konum olarak kullanılıyor.',
    'Sıra kelimenin nerede geçtiğine göre: önce adında, sonra hizmetlerinde, sonra tanıtım yazısında (en sonda adresinde) geçenler. Her kartta neden listelendiği küçük bir satırla yazıyor, örneğin "Hizmetler: İmplant Tedavisi" ya da tanıtımdan kısa bir alıntı.',
    'Aynı arama Doktorlar ve Hastaneler sayfalarında da çalışıyor: "kardiyoloji ankara" yazınca uzmanlığında, etiketlerinde, baktığı hastalıklarda ya da tanıtımında kardiyoloji geçen Ankara\'daki hekimler; hastanelerde bölümlerinde ya da tanıtımında geçenler listeleniyor. Ana sayfadaki canlı aramada da klinik, hekim ve hastaneler adından sonra bu eşleşmelerle geliyor.',
  ]},
  { tarih: '2026-11-27', alan: 'Tasarım', baslik: 'Ana sayfa vitrininde sekme geçişi daha belirgin, iki yanda ok düğmeleri', maddeler: [
    'Ana sayfanın en üstündeki koyu vitrinde açık olan sekmenin adı (Web Sitesi, E-posta, Değerlendirmeler…) soldan sağa o sekmenin kendi rengiyle doluyor; doluş bitince sıradaki sekmeye geçiliyor. Böylece hangi bölümde olunduğu ve geçişin ne zaman olacağı görünüyor.',
    'Vitrinin sağında ve solunda önceki / sonraki ok düğmeleri var: geniş ekranda bölümün iki kenarında, telefonda ve dar ekranda sekme şeridinin iki ucunda.',
  ]},
  { tarih: '2026-11-27', alan: 'Panel', baslik: 'Hekimler çalıştıkları hastaneyi artık listeden seçiyor', maddeler: [
    'Panelde "Çalıştığı hastane / klinik" serbest yazı kutusu değil: hekim kayıtlı hastane ve klinikler arasında arayıp seçiyor. Seçtiği kurumun sayfasındaki hekim listesinde görünüyor; adı biraz farklı yazdığı için listeden düşme (Koru Hastanesi vakası) ve başka bir hastanenin adını yazarak onun listesine izinsiz girme artık mümkün değil.',
    'Kurum listede yoksa hekim "Bize bildirin" ile adını, ilini ve web sitesini gönderiyor. Talep admin panelindeki yeni "Kurum Talepleri" sekmesine düşüyor: benzer adlı kayıtlı kurumlar öneri olarak çıkıyor, tek tıkla eşleştiriliyor, gerekirse yeni hastane/klinik kaydı açılıyor ya da talep reddediliyor. Sonuç hekime e-postayla bildiriliyor.',
    'Koru Ankara Hastanesi\'nin aynı adreste iki kaydı olduğu ortaya çıktı (Sincan\'da da aynısı); birleştirme dosyası hazır.',
  ]},
  { tarih: '2026-11-24', alan: 'Admin', baslik: 'Admin panelinde Pazarlama bölümü: profil sahiplerine adlarıyla e-posta', maddeler: [
    'Profilini sahiplenmiş doktor ve kliniklere hazır konularla e-posta: hal hatır ve bilgileri ücretsiz güncelleme yardımı, yapay zekâ asistanı (Booking), yanıt bekleyen yorumlar, HekimKart ve yorum toplama kartı, ilk üyelere ücretsiz Pro, makale yayınlama ve serbest metin. Her e-posta kişinin adı, profil adı, profil puanı ve eksik alanlarıyla kişiselleşiyor.',
    'Liste kendiliğinden çıkıyor; istemediğiniz kişinin işaretini kaldırıyorsunuz, herhangi birinin e-postasını gideceği gibi görüyor, önce kendinize deneme gönderiyorsunuz. Siz "N kişiye gönder" deyip onaylamadan hiçbir e-posta gitmiyor; yanıtlar size geliyor.',
    'Tanıtım e-postaları yalnız ticari e-posta onayı verenlere gidiyor; her e-postada tek tıkla abonelikten çıkma var ve çıkan kişi listede bir daha görünmüyor. Günde en fazla 60 e-posta gidiyor (randevu bildirimlerine kota kalsın diye); kalanlar ertesi gün "Kalanlara devam et" ile gidiyor.',
  ]},
  { tarih: '2026-11-23', alan: 'Site', baslik: 'Hekimlere ücretsiz görüşme sayfası ve üst menüde "Görüşme Talep Edin"', maddeler: [
    'Yeni "Ücretsiz Görüşme" sayfası: hekim ve klinikler muayenehanelerini nasıl büyütebileceklerini konuşmak için ücretsiz, yükümlülüksüz görüşme talep edebiliyor. Sayfa neden görüşmeli, neler konuşulur (görünürlük, randevu ve telefon, yorumlar ve mesajlar), dört adımda süreç, kimler için ve sık sorulan sorulardan oluşuyor.',
    'Formda telefonla ya da online görüşme seçiliyor, konuşulmak istenen konular işaretleniyor. Talep size e-postayla geliyor ve admin panelindeki Booking Başvuruları sekmesinde "Ücretsiz Görüşme" etiketiyle görünüyor; başvurana da onay e-postası gidiyor.',
    'Üst menüye yeşil noktalı "Görüşme Talep Edin" bağlantısı eklendi (dar ekranda "Görüşme"); mobil menüde, Özellikler menüsünün altında ve sayfa altında da var.',
  ]},
  { tarih: '2026-11-22', alan: 'Site', baslik: 'Ana sayfanın başında hekimlere yapay zekâ asistanı vitrini', maddeler: [
    'Ana sayfanın en üstündeki logo ve dönen başlıkların yerine koyu, sekmeli vitrin geldi. Klinik Bul ve Randevu sekmelerinin ardından hekimlere kanal kanal Hekimhane Booking anlatılıyor: Telefon, Instagram ve Facebook, Web Sitesi, E-posta.',
    'Her kanalın kendi canlı çizimi var: asistanın aramayı yanıtlayıp takvimdeki boş saate randevu eklemesi, Instagram mesajına verilen yanıt ve Instagram ile Facebook konuşmalarının tek gelen kutusu, web sitesindeki sohbet balonunda saat seçimi, e-postaya hazırlanan yanıt taslağı.',
    'Yazılar yalnız Booking sayfasında anlatılan ve çalışan özellikleri söylüyor; "ücretsiz" ya da oran yok. Hasta araması vitrinin hemen altında aynen duruyor; sekme değişince sayfa yerinden oynamıyor, telefonda taşma yok.',
  ]},
  { tarih: '2026-11-22', alan: 'Tasarım', baslik: 'Sitenin yazı tipi Doktorio ile aynı oldu', maddeler: [
    'Sitenin tamamı artık cihazın kendi yazı tipini kullanıyor: iPhone ve Mac\'te SF Pro, Windows\'ta Segoe UI, Android\'de Roboto. Doktorio ve sohbet balonu da aynısını kullanıyor; sayfalar ek yazı tipi indirmeden, daha hızlı açılıyor.',
    'Başlıklar ve vurgular bir kademe inceldi, harfler arası daha rahat; Türkçe harfler (ğ, ş, İ, ı) her cihazda düzgün.',
    'Logodaki "hekimhane" yazısı ve e-postalar değişmedi.',
  ]},
  { tarih: '2026-11-22', alan: 'Admin', baslik: 'Kaldırma talebi sahiplerine dostça e-posta', maddeler: [
    'Kaldırma Talepleri sekmesinde her talebin ve her kaldırılan profilin yanında "Mail gönder" düğmesi: hazır şablonlardan biri (dostça son mesaj, ücretsiz özellik hatırlatması, geri dönüş daveti, kaldırmak yerine yönetmek, kendi metniniz) seçilir, konu ve metin düzenlenir, e-posta göründüğü gibi önizlenir.',
    'Şablonlar yalnız sitede gerçekten olanları söyler: randevu taleplerinin doğrudan e-postaya gelmesi, bilgileri düzenleme, yorumlara yanıt, HekimKart. Instagram ve Facebook bağlantıları Pro özelliği olduğu için yalnız ücretsiz Pro kontenjanı sürerken anılır.',
    'E-postalar tek tek ve elle gider; her e-postanın altında "bir kez gönderiyoruz, başka e-posta göndermeyeceğiz" notu var. Gönderilenler tarih ve şablonla kaydedilir; aynı kişiye tekrar yazmadan önce uyarı çıkar. "Kendime deneme gönder" ile önce kendi kutunuzda görebilirsiniz.',
    'Profil kaldırılınca giden otomatik e-posta yenilendi: en üstte "talebiniz yerine getirildi, profil kaldırıldı", ardından teşekkür ve ücretsiz kayıt bağlantısı, en altta kısa Hekimhane Booking (yapay zekâ randevu asistanı) bilgisi.',
    '"Bu tür e-posta istemiyorum" diye yanıtlayanı admin işaretler; o kişiye bir daha elle e-posta gönderilemez, kaldırma e-postasında da tanıtım bölümü çıkmaz.',
  ]},
  { tarih: '2026-11-15', alan: 'Yasal', baslik: 'İşletmesi kaldırılanın HekimKart\'ı da kalkıyor', maddeler: [
    'Bir işletme siteden kaldırıldığında ona bağlı HekimKart da birlikte kalkar. Eskiden kart yayında kalıyor, kişinin adı, fotoğrafı ve telefonu görünmeye devam ediyordu.',
    'Kaldırma talebiyle silinen profillerde kart da yedeğe alınır; profil geri yüklenirse kartı da aynı adresle geri gelir.',
    'İşletmesi artık bulunmayan bir kart açılmak istenirse sayfa gösterilmez; eski silmelerden kalan kart olsa bile görünmez.',
  ]},
  { tarih: '2026-11-06', alan: 'Panel', baslik: 'Diş hekimlerine gösterilecek deneme hesabı', maddeler: [
    'Ankara\'da "Lilly Diş Kliniği" adlı, gerçek olmadığını açıkça yazan bir diş kliniği profili ve ona bağlı panel. Listelerde, aramada ve Google\'da görünmez.',
    'Merak eden hekime yönetim panelinden alınan özel bir bağlantı gönderilir; şifresiz panele girer, randevu, takvim, hasta ve yorum ekranlarını dener.',
    'Deneme hesabında e-posta gönderme, ödeme, ekip daveti ve dosya yükleme kapalı; profilde ad ve iletişim değişmez. Her gece örnek hâline döner.',
  ]},
  { tarih: '2026-11-04', alan: 'Panel', baslik: 'Yapay zekâ asistanının Hekimhane tarafı', maddeler: [
    'Panelde "Yapay Zekâ Asistanı" sekmesi: hekim onay vererek asistanını açar, sitesine ekleyeceği kodu alır, şifresiz Ozvelo\'ya geçer.',
    'Profil her kaydedildiğinde asistan kendiliğinden güncellenir; her gece de baştan kontrol edilir. Son sahip ayrılınca asistan kapanır.',
    'Asistanın aldığı randevu talepleri paneldeki Randevu Talepleri\'ne düşer. Ozvelo tarafı hazır olunca açılacak.',
    'Panelde "Dijital Asistanlar" başlığı: Yapay Zekâ Asistanı, E-posta Asistanı, Randevu Talebi Asistanı ve Soru-Cevap. İçerikler Ozvelo\'dan anlık gelir; her sayfadan Ozvelo\'ya şifresiz giriş.',
    'Profil düzenleme sayfasında "bu bilgiler yapay zekâ asistanınızı doğrudan bilgilendirir" notu.',
    'Çalışanlarınıza sınırlı erişim verdiğiniz "Asistanlar" sekmesinin adı "Ekip" oldu.',
  ]},
  // ── Ekim 2026
  { tarih: '2026-10-31', alan: 'Admin', baslik: 'Yol Haritası sekmesi', maddeler: [
    'Admin panelinde yapılacaklar (gruplu ve sıralı) ve yapılanlar (tarihli) zaman çizelgesi.',
    'Kenar çubuğunda sizden beklenen iş sayısı rozetle görünür.',
  ]},
  { tarih: '2026-10-31', alan: 'Blog', baslik: 'Diş hekimlerine özel "Dijital Hekimlik" dizisi', maddeler: [
    '10 özgün, kaynaklı yazı ve kendi kapakları.',
  ]},
  { tarih: '2026-10-31', alan: 'Site', baslik: 'Hekimler baktığı hastalıklarla bulunur', maddeler: [
    '"lipödem ankara" gibi aramalar, hekimin panelde seçtiği hastalıklardan sonuç getirir.',
    'Ana sayfadaki şehir alanı da canlı aramaya katılır.',
  ]},
  { tarih: '2026-10-30', alan: 'Site', baslik: 'Hekimhane\'ye katılmamış işletmeye randevu talebi kapandı', maddeler: [
    'Sahiplenilmemiş profilde randevu formu açılmaz; işletmenin kendi telefonu gösterilir.',
    'Yan "Online Randevu" kutusu yalnız bilgi notu gösterir. Sunucu da aynı kuralı uygular.',
  ]},
  { tarih: '2026-10-27', alan: 'Site', baslik: 'Çocuklar için "2 Dakika Fırçala" oyunu', maddeler: [
    '4 bölge × 30 saniye diş fırçalama oyunu; başka sitelere gömme kodu.',
    'Ana sayfa erken üye bandına "tanıdığınız hekime gönderin" düğmeleri (WhatsApp, Instagram, bağlantı).',
  ]},
  { tarih: '2026-10-27', alan: 'Panel', baslik: 'Profil Düzenle formu yenilendi', maddeler: [
    'Apple tarzı seçim kutuları, telefonda alttan açılan listeler, gruplu bölümler.',
    'İlk sekmede büyük profil fotoğrafı kartı; seçilen fotoğraf hemen kaydedilir.',
  ]},
  { tarih: '2026-10-27', alan: 'Panel', baslik: 'Yorum toplama, yorum kuralları, Pro makale hakkı', maddeler: [
    'Ofis için A5/A6 değerlendirme posteri (PDF) ve hastalara e-posta daveti.',
    '/yorum-kurallari sayfası; yorum formlarında kurallar onayı ve en az 50 karakter.',
    'Panelden makale gönderimi Pro\'ya haftada 1 ücretsiz.',
  ]},
  { tarih: '2026-10-27', alan: 'Blog', baslik: 'Yazı düzeni ve hastalık seçici', maddeler: [
    'Kapak görseli yazının içinde; kalın, italik ve site içi bağlantılar.',
    'Doktor panelinde "Baktığınız hastalıklar" seçici; profilde ve yazı sonunda hekim kutusu.',
  ]},
  { tarih: '2026-10-26', alan: 'Admin', baslik: 'Hiçbir yorum onaysız yayınlanmaz', maddeler: [
    'Yeni Yorumlar sekmesi: onayla, reddet, yazandan belge iste.',
    'Yorumcunun e-postası kaydedilir; sayfa kaynağına sızmaz.',
  ]},
  { tarih: '2026-10-26', alan: 'Admin', baslik: 'Profil kaldırma yönetici kararına bağlandı', maddeler: [
    'Talep 48 saat sonra profili duraklatır; kaldırma yedekli yapılır, geri yüklenebilir.',
  ]},
  { tarih: '2026-10-26', alan: 'Yasal', baslik: 'Uyum güncellemeleri', maddeler: [
    'Sahiplenilmemiş profilde "sahiplen / düzelt / kaldırılmasını iste" düğmeleri ve formları.',
    'Profesyoneller ve hastalar için aydınlatma metinleri; footer bildirimi.',
    'Pro sıralamadan çıktı; "Önerilen diş hekimleri" kaldırıldı.',
  ]},
  { tarih: '2026-10-26', alan: 'Blog', baslik: '67 hastalık ve 14 fizik tedavi yazısı', maddeler: [
    'Saatli yayın takvimi: günde 1–3 yazı kendiliğinden yayına girer.',
  ]},
  { tarih: '2026-10-26', alan: 'Site', baslik: 'Ücretsiz Pro kontenjan sayacı tek kaynakta', maddeler: [
    'Kayıt gelmeyen her gün bir yer kapanır; ekrandaki "kalan" verilebilecek Pro sayısına eşit.',
  ]},
  { tarih: '2026-10-26', alan: 'SEO', baslik: 'Yorum yapılandırılmış verisi düzeltildi', maddeler: [
    'Search Console\'daki "aggregateRating eksik" hatası giderildi.',
  ]},
  { tarih: '2026-10-25', alan: 'Site', baslik: 'İlk 150 işletmeye ücretsiz Pro', maddeler: [
    'Ana sayfada canlı kontenjan bandı, panelde kutlama penceresi, yeni onay e-postası.',
  ]},
  { tarih: '2026-10-25', alan: 'Güvenlik', baslik: 'Sahiplik tek kaynaktan, panel oturumu doğrulamalı', maddeler: [
    '"Onaylı" rozeti yalnız gerçek sahiplikte; sahipsiz doktorlara "zaten sahiplenilmiş" denmesi düzeltildi.',
    'Panel rotaları oturumu Supabase\'e doğrulatıyor (13 rota); sahte çerezle işlem yapılamaz.',
  ]},
  { tarih: '2026-10-25', alan: 'Site', baslik: 'Pro\'da 2 web bağlantısı, künye ve başlıklar', maddeler: [
    'Doktorda da web sitesi; bağlantılar Kurum Bilgisi kartında.',
    'Footer: "hekimhane.com.tr bir Doktorio.cz kuruluşudur". Sayfa başlıklarında çift "| Hekimhane" kalktı.',
  ]},
  { tarih: '2026-10-24', alan: 'Site', baslik: 'Hekimhane Booking ve özellik sayfaları', maddeler: [
    'Booking sayfası; tüm özellik sayfaları aynı iskelette, ortak başvuru/demo formu.',
    'Ana sayfa vitrini parmakla kaydırılır; üst menü sadeleşti.',
  ]},
  { tarih: '2026-10-24', alan: 'Tasarım', baslik: 'Kayıt ve sahiplenme formları sadeleşti', maddeler: [
    '/katil ve /sahiplen: dolu alanlar belirgin, hatalı alana odaklanma; canlı altın düğmeler.',
  ]},
  { tarih: '2026-10-22', alan: 'SEO', baslik: 'Arama tüm işletmelerde, canonical düzeltmesi', maddeler: [
    'Ana sayfa araması klinik, hekim, hastane ve eczaneyi birlikte getirir; tür renkle ayrılır.',
    'Canonical, İ harfli adresler, sitemap tarihleri düzeldi; eczane listesi hızlandı.',
  ]},
  { tarih: '2026-10-20', alan: 'Site', baslik: 'Eczane listesi ve yeni işletme onayı', maddeler: [
    'Eczane sayıları doğru (1000 satır sınırı aşıldı); il/ilçe sırası ve ilçe filtresi.',
    'Yeni işletme başvurusu onaylanınca liste kaydı otomatik oluşturulur.',
  ]},
  { tarih: '2026-10-20', alan: 'Ödeme', baslik: 'Abonelik hareketlerinde admin bildirimi', maddeler: [
    'Yeni Pro üye, iptal, iptalin geri alınması ve üyeliğin bitmesi e-postayla bildirilir.',
  ]},
  { tarih: '2026-10-19', alan: 'Ödeme', baslik: 'Pro aylık 290 TL', maddeler: [] },
  { tarih: '2026-10-18', alan: 'Güvenlik', baslik: 'Telefon numaraları açıkta yazmaz', maddeler: [
    'Her yerde yalnız "Ara" düğmesi; basınca numara görünür.',
    'Eczanelerdeki 1.871 kişisel cep numarası kaldırıldı.',
  ]},
  { tarih: '2026-10-17', alan: 'Panel', baslik: 'Onaylı hasta yorumu', maddeler: [
    'Tamamlanan randevuya tek kullanımlık değerlendirme bağlantısı; profilde "Onaylı hasta" rozeti.',
  ]},
  { tarih: '2026-10-14', alan: 'Site', baslik: '"Diğer Branşlar" menüsü', maddeler: [
    'Fizyoterapist, fizik tedavi, psikiyatri, psikolog, hastane ve eczane.',
  ]},
  { tarih: '2026-10-12', alan: 'Tasarım', baslik: 'Vitrin dili', maddeler: [
    '"Neden Hekimhane" baştan yazıldı; ana sayfada renkli sekmeli vitrin ve araç kartları.',
  ]},
  { tarih: '2026-10-11', alan: 'Site', baslik: 'Kayıt adımları ve giriş', maddeler: [
    '/katil adımları geri tuşuyla çalışır; giriş türü rozeti; öne çıkanlar profil puanına göre.',
  ]},
  { tarih: '2026-10-10', alan: 'Tasarım', baslik: 'Yeni logo ve ikon seti', maddeler: [
    '"Akışkan H" logosu, 57 ikonluk set, hareketli logo ve ikonlar.',
  ]},
  { tarih: '2026-10-10', alan: 'Yasal', baslik: 'Çerez onayı ve sözleşme sayfaları', maddeler: [
    'Çerez onayı (istatistik yalnız onayla), mesafeli satış, ön bilgilendirme, iptal-iade sayfaları.',
    'E-posta listesine yalnız açık izinle kayıt.',
  ]},
  { tarih: '2026-10-10', alan: 'Site', baslik: 'Gizli profil puanı ve klinik listesi', maddeler: [
    'Profilini dolduran üst sıraya çıkar; puan yalnız sahibine panelde görünür.',
    '/klinikler varsayılan "Hepsi", Özel/Devlet/Üniversite rozeti, yazdıkça daralan arama.',
  ]},
  { tarih: '2026-10-09', alan: 'Site', baslik: 'Ana sayfa konum seçici', maddeler: ['İl ve ilçe için özel açılır liste.'] },
  { tarih: '2026-10-06', alan: 'Tasarım', baslik: 'Tasarım Sistemi v3', maddeler: ['Renk ve yazı tipi tokenları; üst menü, footer, liste ve ana sayfa yenilendi.'] },
  { tarih: '2026-10-05', alan: 'Site', baslik: 'Randevu talebi notu', maddeler: ['Talebin kesinleşmiş randevu olmadığı açıkça yazılır.'] },
  // ── Eylül 2026
  { tarih: '2026-09-29', alan: 'Site', baslik: 'Kamu hastanelerinde randevu talebi kapalı', maddeler: ['Devlet ve üniversite hastaneleri MHRS\'ye yönlendirilir.'] },
  { tarih: '2026-09-27', alan: 'Panel', baslik: 'Yorum şikayet akışı ve Hesabım sayfası', maddeler: ['İşletme yorumu şikayet eder, son kararı admin verir.'] },
  { tarih: '2026-09-23', alan: 'Güvenlik', baslik: 'Admin API yetki doğrulaması', maddeler: ['8 kritik düzeltme; panel telefonda kullanılabilir.'] },
  { tarih: '2026-09-21', alan: 'Tasarım', baslik: 'Açık tema', maddeler: ['Admin paneli, ana sayfa hero ve liste başlıkları açık ve sade.', 'MCP bağlantısı yalnız Pro işletmelere.'] },
  { tarih: '2026-09-16', alan: 'Panel', baslik: 'Asistanlar, HekimKart ve sahiplik atama', maddeler: [
    'İşletme asistanları: yetki bazlı sınırlı erişim.',
    'HekimKart adresi değişince eski bağlantılar yönlendirilir; tam önizleme ve web sitesi rozeti.',
    'Admin işletme listesinden e-postayla sahiplik atar; Pro\'da 2 randevu bildirim adresi.',
  ]},
  { tarih: '2026-09-14', alan: 'Panel', baslik: 'İşletme yöneticileri ve işletmeye özel MCP anahtarı', maddeler: [] },
  { tarih: '2026-09-13', alan: 'Panel', baslik: 'Hekimhane MCP sunucusu', maddeler: [
    'Yapay zekâ asistanından randevu, takvim, yorum ve hasta e-postası yönetimi.',
    'Randevu takvim görünümü; kenar çubuğunda Aktif İşletme seçici.',
  ]},
  // ── Ağustos 2026
  { tarih: '2026-08-31', alan: 'Ödeme', baslik: 'Abonelik iptal yolu', maddeler: ['Hesabım\'da iptal kartı ve /abonelik-iptali formu.'] },
  { tarih: '2026-08-03', alan: 'Site', baslik: 'Makale sistemi ve randevu modülü', maddeler: [
    'İş ortağı makalesi; panelden gönderim, admin onayı.',
    'Randevu modülünü işletmenin kendi sitesine gömme kodu; doktor mesleki bilgileri.',
  ]},
  { tarih: '2026-08-02', alan: 'Panel', baslik: 'Sahiplenme e-postaları ve hesap aktivasyonu', maddeler: [
    'Onayda kullanıcıya aktivasyon bağlantısı; admin paneline coğrafi kısıt; yorum moderasyonu; WhatsApp alanı.',
  ]},
  { tarih: '2026-08-01', alan: 'Ödeme', baslik: 'Randevu talepleri paneli ve Stripe Pro', maddeler: [
    'İşletme sahibine Randevu Talepleri sekmesi; Stripe ile Pro aboneliği; admin Premium sekmesi.',
  ]},
  // ── Temmuz 2026
  { tarih: '2026-07-27', alan: 'SEO', baslik: 'Devlet diş hastaneleri ve SSS şemaları', maddeler: ['Devlet Ağız ve Diş Sağlığı Hastaneleri kategorisi; profillerde SSS.'] },
  { tarih: '2026-07-26', alan: 'SEO', baslik: 'İl + uzmanlık sayfaları ve site haritası', maddeler: ['Kombinasyon sayfaları, ağaç yapılı sitemap, RSS.'] },
  { tarih: '2026-07-24', alan: 'Site', baslik: 'HekimKart', maddeler: ['Her profil için dijital kartvizit ve baskıya hazır A5 poster.'] },
  { tarih: '2026-07-06', alan: 'Site', baslik: 'Karşılaştırma özelliği', maddeler: [] },
  { tarih: '2026-07-05', alan: 'Site', baslik: 'Randevu talebi ve yakınımdaki eczaneler', maddeler: [] },
  // ── Haziran ve öncesi
  { tarih: '2026-06-29', alan: 'SEO', baslik: 'SEO ve "Şikayetinizi Anlatın" bölümü', maddeler: [] },
  { tarih: '2026-06-24', alan: 'Altyapı', baslik: 'Supabase ve Vercel yayını', maddeler: ['Site canlıya hazırlandı.'] },
  { tarih: '2026-04-15', alan: 'Altyapı', baslik: 'Hekimhane\'nin ilk sürümü', maddeler: ['Next.js projesi, hastalık rehberi, klinik/hastane/doktor/eczane listeleri.'] },
];

/** Kenar çubuğu rozeti ve özet: sizden beklenen açık iş sayısı. */
export function yolHaritasiOzet() {
  const tum = YAPILACAKLAR.flatMap(g => g.maddeler);
  return {
    acik: tum.length,
    sizde: tum.filter(m => m.kim === 'siz').length,
    yapiliyor: tum.filter(m => m.durum === 'yapiliyor').length,
    oncelikli: tum.filter(m => m.oncelikli).length,
    sonGuncelleme: YAPILANLAR[0]?.tarih ?? null,
  };
}

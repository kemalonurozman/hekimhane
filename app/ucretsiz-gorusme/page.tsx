import type { Metadata } from 'next';
import type { HkIkonAdi } from '@/components/HkIcon';
import { OzSayfa, OzHero, OzBant, OzIzgara, OzAdimlar, OzKartlar, OzKapanis, OzSss, sssJsonLd } from '@/components/ozellik/Ozellik';
import HizliGorusmeFormu from '@/components/ozellik/HizliGorusmeFormu';

// Ücretsiz görüşme ve danışmanlık talebi — hekim ve kliniklere işletmelerini nasıl
// büyütebileceklerini konuştuğumuz ücretsiz görüşme. Form en üstte, iki alan: HizliGorusmeFormu
// (işletme adı + telefon; kayıt booking_bekleme'ye; admin "Booking Başvuruları" sekmesinde "Ücretsiz Görüşme" rozetiyle).
// Kural: doğrulanamayan sayı/oran ya da sonuç vaadi yazılmaz; görüşmede yalnız Hekimhane'de
// gerçekten var olan araçlar önerilir (bkz. CLAUDE.md "Vitrin Dili").

const URL_ = 'https://www.hekimhane.com.tr/ucretsiz-gorusme';

export const metadata: Metadata = {
  title: 'Ücretsiz Görüşme — Muayenehanenizi Birlikte Büyütelim',
  description:
    'Hekim ve klinikler için ücretsiz görüşme: online görünürlük, randevu, hasta yorumları ve dijital iletişim konusunda muayenehanenize özel öneriler. Telefonunuzu bırakın, sizi arayalım.',
  keywords: ['hekim danışmanlık', 'klinik dijital pazarlama', 'muayenehane büyütme', 'doktor online randevu', 'ücretsiz görüşme', 'hekimhane'],
  alternates: { canonical: URL_ },
  openGraph: {
    title: 'Ücretsiz Görüşme — Muayenehanenizi birlikte büyütelim',
    description: 'Hastalarınızın sizi nasıl bulduğuna, randevu ve iletişim akışınıza birlikte bakalım. Ücretsiz ve yükümlülüksüz.',
    url: URL_,
    type: 'website',
  },
};

// ── Neden görüşmeli? (koyu bant) ──
const FAYDALAR: { baslik: string; metin: string; ikon: HkIkonAdi }[] = [
  { ikon: 'premium', baslik: 'Tamamen ücretsiz', metin: 'Görüşme için hiçbir ücret ödemezsiniz. Sonrasında bir şey satın alıp almamak tamamen sizin kararınız.' },
  { ikon: 'doctor-profile', baslik: 'Size özel', metin: 'Hazır bir sunum yapmıyoruz. Branşınıza, şehrinize ve çalışma düzeninize bakıp ona göre konuşuyoruz.' },
  { ikon: 'search', baslik: 'Dışarıdan bir göz', metin: 'Hastanın gözünden sizi arıyor, profilinize ve iletişim kanallarınıza birlikte bakıyoruz.' },
  { ikon: 'success', baslik: 'Uygulanabilir öneriler', metin: 'Genel tavsiyeler değil; hemen başlayabileceğiniz, önceliği belli adımlar konuşuyoruz.' },
];

// ── Görüşmede neler konuşuyoruz? ──
const KONULAR: { etiket: string; ad: string; ikon: HkIkonAdi; renk: string; maddeler: string[] }[] = [
  {
    etiket: 'Görünürlük', ad: 'Hastalar sizi nasıl buluyor?', ikon: 'search', renk: 'rgba(26,95,208,.45)',
    maddeler: [
      'İnternette adınızla ve branşınızla aratıldığınızda ne çıkıyor',
      'Hekimhane profilinizin eksikleri ve güçlü yanları',
      'Fotoğraf, hakkında yazısı ve hizmet listesi önerileri',
      'Uzmanlığınızı makaleyle anlatma fırsatları',
    ],
  },
  {
    etiket: 'Randevu', ad: 'Randevu ve telefon akışı', ikon: 'appointment', renk: 'rgba(13,124,121,.45)',
    maddeler: [
      'Mesai dışında ve yoğun saatlerde kaçan çağrılar',
      'Hastaların online randevu alabilmesi',
      'Web sitenizden randevu almanın yolları',
      'Sekreterinizin yükünü azaltacak düzenlemeler',
    ],
  },
  {
    etiket: 'İletişim', ad: 'Yorumlar ve mesajlar', ikon: 'review', renk: 'rgba(184,137,47,.5)',
    maddeler: [
      'Memnun hastalardan yorum toplamanın kolay yolları',
      'Yorumlara nasıl ve ne zaman yanıt verilir',
      'Instagram ve Facebook mesajlarının yanıtlanması',
      'Tek bağlantıda dijital kartvizit (HekimKart)',
    ],
  },
];

const ADIMLAR = [
  { baslik: 'Numaranızı bırakın', metin: 'Yalnızca işletme adınız ve telefon numaranız yeterli.' },
  { baslik: 'Sizi arayalım', metin: 'Ekibimiz sizi arar, ayrıntılı bilgiyi telefonda verir.' },
  { baslik: 'Birlikte bakalım', metin: 'Telefonda ya da ekran paylaşarak bugünkü durumunuzu birlikte inceleriz.' },
  { baslik: 'Yol haritanız', metin: 'Size uygun önerileri önem sırasına göre konuşuruz; neyi ne zaman yapacağınız netleşir.' },
];

const KIMLER: { ikon: HkIkonAdi; baslik: string; metin: string }[] = [
  { ikon: 'private-practice', baslik: 'Muayenehaneler', metin: 'Tek başına ya da küçük bir ekiple çalışan uzman hekimler.' },
  { ikon: 'dentistry', baslik: 'Diş klinikleri', metin: 'Birden fazla hekimin çalıştığı ağız ve diş sağlığı klinikleri.' },
  { ikon: 'hospital', baslik: 'Poliklinik ve hastaneler', metin: 'Birden çok branşı ve randevu hattı olan sağlık kuruluşları.' },
  { ikon: 'clinic', baslik: 'Yeni açılanlar', metin: 'Yeni açılan ya da yeni bir şehre taşınan, hasta kitlesini oluşturan hekimler.' },
];

const SSS: { s: string; c: string }[] = [
  { s: 'Görüşme gerçekten ücretsiz mi?', c: 'Evet. Görüşme için hiçbir ücret alınmaz ve görüşme sizi hiçbir şey satın almaya yükümlü kılmaz.' },
  { s: 'Görüşme nasıl yapılıyor?', c: 'Telefonla. İşletme adınızı ve numaranızı bırakın, ekibimiz sizi arasın. İsterseniz sonrasında ekran paylaşarak online da görüşebiliriz.' },
  { s: 'Görüşmede neler konuşuyoruz?', c: 'Hastaların sizi internette nasıl bulduğunu, randevu ve telefon akışınızı, hasta yorumlarını ve sosyal medya mesajlarını konuşuruz. Hangi konu sizin için önemliyse oradan başlarız.' },
  { s: 'Hekimhane’de profilim olması gerekiyor mu?', c: 'Hayır. Profiliniz olmasa da görüşme talep edebilirsiniz. İsterseniz görüşmede profilinizi birlikte de oluşturabiliriz.' },
  { s: 'Tıbbi konularda tavsiye veriyor musunuz?', c: 'Hayır. Görüşme yalnız işletmenizin tanıtım, randevu ve iletişim tarafıyla ilgilidir; tıbbi uygulamalarınıza karışmaz.' },
  { s: 'Bilgilerim ne için kullanılıyor?', c: 'Formdaki bilgileriniz yalnız bu görüşmeyi planlamak ve sizinle iletişime geçmek için kullanılır. Ayrıntılar KVKK Aydınlatma Metni’nde yer alır.' },
];

export default function UcretsizGorusmePage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage', '@id': `${URL_}#sayfa`, url: URL_,
        name: 'Ücretsiz Görüşme — Muayenehanenizi Birlikte Büyütelim',
        isPartOf: { '@id': 'https://www.hekimhane.com.tr/#website' },
      },
      sssJsonLd(SSS),
    ],
  };

  return (
    <OzSayfa jsonLd={jsonLd}>
      <OzHero
        rozet="Ücretsiz"
        urun="Hekimler ve klinikler için"
        baslik={['Muayenehanenizi', 'birlikte büyütelim']}
        govde="İşletme adınızı ve telefon numaranızı yazın, sizi arayalım."
        sahne={<HizliGorusmeFormu />}
      />

      <OzBant
        baslik="Neden bir görüşme?"
        alt="Hekimliğe odaklanırken işletmenin dijital tarafı çoğu zaman ikinci planda kalır. Kısa bir görüşmeyle nereden başlayacağınızı birlikte netleştirelim."
        kartlar={FAYDALAR}
        cta={{ ad: 'Beni arayın', href: '#basvuru' }}
      />

      <OzIzgara
        id="konular"
        ustyazi="Görüşmede neler konuşuyoruz?"
        baslik="Hasta sizi aradığı andan randevuya kadar"
        govde="Sizin için önemli olan konudan başlarız. En sık konuştuğumuz başlıklar:"
        ogeler={KONULAR}
      />

      <OzAdimlar baslik="Dört adımda yol haritanız" ustyazi="Nasıl ilerliyoruz?" adimlar={ADIMLAR} />

      <OzKartlar
        ustyazi="Kimler için?"
        baslik="Her ölçekte sağlık işletmesi"
        govde="Tek hekimli muayenehaneden çok branşlı polikliniğe kadar, hasta kabul eden her sağlık işletmesi için."
        ogeler={KIMLER}
      />

      <OzSss sorular={SSS} />

      <OzKapanis
        baslik="Sizi arayalım"
        metin="İşletme adınız ve telefon numaranız yeterli. Ayrıntılı bilgiyi telefonda verelim."
        birincil={{ ad: 'Numaramı bırakayım', href: '#basvuru' }}
      />
    </OzSayfa>
  );
}

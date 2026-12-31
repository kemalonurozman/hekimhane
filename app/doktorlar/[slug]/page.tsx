import type { Metadata } from 'next';
import { sosyalLink } from '@/lib/sosyal-link';
import { profilYayindaDegil } from '@/lib/uyum';
import { notFound } from 'next/navigation';
import { unstable_noStore as noStore } from 'next/cache';
import { supabase } from '@/lib/supabase';
import { KURUM_TABLO, kurumHref, kurumTipiMi } from '@/lib/kurum';
import type { Doktor, Yorum } from '@/lib/types';
import ProfilSayfasi from '@/components/ProfilSayfasi';
import { maskReviewName } from '@/lib/helpers';
import { yorumJsonLd } from '@/lib/yorum-jsonld';
import { bookedSlots } from '@/lib/randevu-booked';
import { buildDoktorFaq } from '@/lib/faq';
import { openingHoursSpec } from '@/lib/seo';
import { kartSlugCoz } from '@/lib/hekimkart-sunucu';
import { profilMakaleleri } from '@/lib/makale-profil';
import { sahiplenilmisMi } from '@/lib/sahiplik';
import { herkeseAcikYorumlar } from '@/lib/yorum-onay';

export const dynamic = 'force-dynamic';

interface Props { params: { slug: string } }

const tr = (s: string) => (s||'').toLowerCase().replace(/\u0307/g, '')
  .replace(/[şŞ]/g,'s').replace(/[ıİ]/g,'i').replace(/[ğĞ]/g,'g')
  .replace(/[üÜ]/g,'u').replace(/[öÖ]/g,'o').replace(/[çÇ]/g,'c').replace(/\s+/g,'-');

async function getData(slug: string) {
  noStore(); // Supabase sonucu bayat kalmasın (premium/edit anında yansısın)
  const { data: raw } = await supabase.from('doktorlar').select('*').eq('slug', slug).single();
  const d = raw as Doktor | null;
  if (!d) return null;
  const { data: rawYorumlar } = await supabase.from('yorumlar').select('*')
    .eq('entity_type', 'doktor').eq('entity_id', d.id)
    .order('created_at', { ascending: false }).limit(50);
  const yorumlar = herkeseAcikYorumlar<Yorum>(rawYorumlar);
  // Çalıştığı kurumun sayfası: kimlikle bağlıysa o kurum (lib/kurum.ts). Bağsız ad
  // (hekimin talep ettiği, henüz onaylanmamış kurum) düz metin kalır — bağlantı verilmez.
  // kurum_id kolonu yoksa (migration öncesi) eski ad eşleşmesi.
  let clinicHref: string | null = null;
  const dk = d;
  if ('kurum_id' in dk) {
    if (dk.kurum_id && kurumTipiMi(dk.kurum_tipi)) {
      const { data: kr } = await supabase.from(KURUM_TABLO[dk.kurum_tipi])
        .select('il,ilce,slug').eq('id', dk.kurum_id).maybeSingle();
      if (kr) clinicHref = kurumHref(dk.kurum_tipi, kr as { il: string | null; ilce: string | null; slug: string | null });
    }
  } else if (d.clinic_name) {
    const { data: hosp } = await supabase.from('hastaneler')
      .select('il,ilce,slug').eq('name', d.clinic_name).maybeSingle();
    const h = hosp as { il: string | null; ilce: string | null; slug: string | null } | null;
    if (h?.slug) clinicHref = `/hastaneler/${tr(h.il||'turkiye')}/${tr(h.ilce||'merkez')}/${h.slug}`;
    else {
      // Bazı hastaneler klinikler tablosunda kayıtlı (ör. Özel Ömür Hastanesi)
      // Aynı adlı başka ildeki kliniğe yanlış bağlanmasın: il de eşleşmeli.
      // Birden çok eşleşmede maybeSingle null döner → bağlantı verilmez.
      let kq = supabase.from('klinikler').select('il,ilce,slug').eq('name', d.clinic_name);
      if (d.il) kq = kq.eq('il', d.il);
      const { data: kl } = await kq.maybeSingle();
      const k = kl as { il: string | null; ilce: string | null; slug: string | null } | null;
      if (k?.slug) clinicHref = `/klinikler/${tr(k.il||'turkiye')}/${tr(k.ilce||'merkez')}/${k.slug}`;
    }
  }
  return { d, yorumlar, clinicHref };
}

export async function generateStaticParams() {
  const { data } = await supabase.from('doktorlar').select('slug').not('slug','is',null);
  const rows = (data || []) as Pick<Doktor, 'slug'>[];
  return rows.map(d => ({ slug: d.slug||'' }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const res = await getData(params.slug);
  if (!res) return { title: 'Doktor Bulunamadı' };
  const { d } = res;
  const fullN  = `${d.unvan ? d.unvan + ' ' : ''}${d.ad} ${d.soyad}`.trim();
  const title  = `${fullN} — ${d.spec||'Doktor'}, ${d.il||''}`;
  const desc   = `${fullN} ${d.spec||'Doktor'} ${d.il||''} randevu, iletişim ve yorumlar. ${d.bio ? d.bio.slice(0,80) : ''}`.trim();
  const url    = `https://www.hekimhane.com.tr/doktorlar/${d.slug}`;
  return {
    title,
    description: desc.slice(0, 155),
    alternates: { canonical: url },
    openGraph: {
      title: `${title} | Hekimhane`,
      description: desc.slice(0, 155),
      url,
      images: d.photo ? [{ url: d.photo, alt: fullN }] : [],
    },
  };
}

export default async function DoktorProfilPage({ params }: Props) {
  const res = await getData(params.slug);
  if (!res) notFound();
  const { d, yorumlar, clinicHref } = res;
  // Kaldırma talebi alınmış profil anında yayından çekilir (gizli kolonu yoksa undefined → gösterilir)
  if (profilYayindaDegil(d as any)) notFound();   // kaldırma talebi: gizli ya da 48 saat dolup duraklatılmış

  const fullName = `${d.ad} ${d.soyad}`.trim();
  const displayLabel = d.unvan ? `${d.unvan} ${fullName}` : fullName;
  const canonical = `https://www.hekimhane.com.tr/doktorlar/${d.slug}`;
  const sameAs = [sosyalLink('instagram', d.instagram_url), sosyalLink('facebook', d.facebook_url), sosyalLink('linkedin', d.linkedin_url, 'doktor')].filter(Boolean) as string[];

  const physician = {
    '@type': 'Physician',
    '@id': `${canonical}#physician`,
    name: displayLabel,
    ...(d.spec ? { medicalSpecialty: d.spec } : {}),
    address: {
      '@type': 'PostalAddress',
      addressLocality: d.ilce || '',
      addressRegion: d.il || '',
      addressCountry: 'TR',
    },
    telephone: d.tel || undefined,
    url: canonical,
    ...(d.photo ? { image: d.photo } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    ...(d.clinic_name ? { worksFor: { '@type': 'MedicalClinic', name: d.clinic_name } } : {}),
    ...(d.il ? { areaServed: { '@type': 'City', name: d.il } } : {}),
    ...(d.lat && d.lng ? { geo: { '@type': 'GeoCoordinates', latitude: d.lat, longitude: d.lng } } : {}),
    ...(openingHoursSpec((d as any).calisma_saatleri, (d as any).acik_24_saat) ? { openingHoursSpecification: openingHoursSpec((d as any).calisma_saatleri, (d as any).acik_24_saat) } : {}),
    ...yorumJsonLd(yorumlar, maskReviewName),
  };

  const breadcrumb = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Ana Sayfa', item: 'https://www.hekimhane.com.tr' },
      { '@type': 'ListItem', position: 2, name: 'Doktorlar', item: 'https://www.hekimhane.com.tr/doktorlar' },
      ...(d.spec ? [{ '@type': 'ListItem', position: 3, name: d.spec, item: `https://www.hekimhane.com.tr/doktorlar?spec=${encodeURIComponent(d.spec)}` }] : []),
      { '@type': 'ListItem', position: d.spec ? 4 : 3, name: displayLabel, item: canonical },
    ],
  };

  const faq = buildDoktorFaq({
    ad: d.ad, soyad: d.soyad, unvan: d.unvan, spec: d.spec,
    il: d.il, ilce: d.ilce, clinic_name: d.clinic_name, tel: d.tel,
    fee: d.fee, exp: d.exp, rat: d.rat, rev: d.rev, online: d.online,
    calisma_saatleri: d.calisma_saatleri,
  });
  const faqPage = faq.length ? {
    '@type': 'FAQPage',
    '@id': `${canonical}#faq`,
    mainEntity: faq.map(f => ({
      '@type': 'Question',
      name: f.soru,
      acceptedAnswer: { '@type': 'Answer', text: f.cevap },
    })),
  } : null;

  const jsonLd = { '@context': 'https://schema.org', '@graph': [physician, breadcrumb, ...(faqPage ? [faqPage] : [])] };
  const rvBooked = (d as any).randevu_aktif ? [...await bookedSlots(d.id), ...(Array.isArray((d as any).randevu_bloke) ? (d as any).randevu_bloke.map(String) : [])] : [];
  // HekimKart bağlantısı: kayıtlı kart varsa onun adresi (sahip panelden
  // adresi değiştirdiyse site içindeki bağlantı da onunla birlikte değişsin).
  // Sahiplik: onaylı claim_requests ya da claimed önbelleği (lib/sahiplik.ts).
  // verified (içe aktarılan "Onaylı") sahiplik değildir — eskiden hiç geçilmiyordu,
  // her doktor "Sahiplenilmemiş" görünüyordu.
  const [kartSlug, claimed, makaleler] = await Promise.all([kartSlugCoz(d.id, d.slug), sahiplenilmisMi(d.id, d.claimed), profilMakaleleri(d.id)]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ProfilSayfasi
      entityType="doktor"
      id={d.id}
      name={fullName}
      il={d.il} ilce={d.ilce}
      adres={d.clinic_name}
      clinicHref={clinicHref}
      lat={d.lat} lng={d.lng}
      tel={d.tel} whatsapp={d.whatsapp}
      website={(d as any).website} website2={(d as any).website2}
      email={(d as any).email} contactHidden={(d as any).contact_hidden}
      photo={d.photo} photos={d.photos} photo360={d.photo360}
      rat={d.rat} rev={d.rev}
      spec={d.spec}
      specs={d.tags && d.tags.length ? d.tags : undefined}
      fee={d.fee} exp={d.exp}
      online={d.online}
      claimed={claimed} premium={d.premium} verified={d.verified}
      unvan={d.unvan}
      bio={d.bio}
      okul={d.okul}
      uzmanlikKurum={(d as any).uzmanlik_kurum}
      deneyimBaslangic={(d as any).deneyim_baslangic}
      deneyimler={(d as any).deneyimler}
      sertifikalar={(d as any).sertifikalar}
      yabanciDiller={(d as any).yabanci_diller}
      sigorta={d.sigorta}
      conditions={d.conditions}
      tour360url={d.tour360url}
      video_url={d.video_url}
      instagram_url={d.instagram_url}
      facebook_url={d.facebook_url}
      linkedin_url={d.linkedin_url}
      calisma_saatleri={d.calisma_saatleri}
      acik_24_saat={d.acik_24_saat}
      randevuAktif={(d as any).randevu_aktif} randevuSlotDk={(d as any).randevu_slot_dk} bookedSlots={rvBooked}
      faq={faq}
      yorumlar={yorumlar}
      kartSlug={kartSlug}
      makaleler={makaleler}
      listHref="/doktorlar"
      breadcrumb={[
        { label: 'Ana Sayfa', href: '/' },
        { label: 'Doktorlar', href: '/doktorlar' },
        ...(d.spec ? [{ label: d.spec, href: `/doktorlar?spec=${encodeURIComponent(d.spec)}` }] : []),
        { label: displayLabel, href: '#' },
      ]}
    />
    </>
  );
}

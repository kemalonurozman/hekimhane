import { puansiz } from '@/lib/profil-puani';
import { profilYayindaDegil } from '@/lib/uyum';
import type { Metadata } from 'next';
import { sosyalLink, webLink } from '@/lib/sosyal-link';
import { notFound } from 'next/navigation';
import { unstable_noStore as noStore } from 'next/cache';
import { supabase } from '@/lib/supabase';
import { kurumKadrosu } from '@/lib/kurum-sunucu';
import { openingHoursSpec } from '@/lib/seo';
import type { Hastane, Yorum, Doktor } from '@/lib/types';
import ProfilSayfasi from '@/components/ProfilSayfasi';
import { maskReviewName } from '@/lib/helpers';
import { yorumJsonLd } from '@/lib/yorum-jsonld';
import { bookedSlots } from '@/lib/randevu-booked';
import { kartSlugCoz } from '@/lib/hekimkart-sunucu';
import { profilMakaleleri } from '@/lib/makale-profil';
import { sahiplenilmisMi, gercekOnayIsaretle } from '@/lib/sahiplik';
import { herkeseAcikYorumlar } from '@/lib/yorum-onay';

export const dynamic = 'force-dynamic';

interface Props { params: { il: string; ilce: string; slug: string } }

const tr = (s: string) => (s||'').toLowerCase().replace(/\u0307/g, '')
  .replace(/[şŞ]/g,'s').replace(/[ıİ]/g,'i').replace(/[ğĞ]/g,'g')
  .replace(/[üÜ]/g,'u').replace(/[öÖ]/g,'o').replace(/[çÇ]/g,'c').replace(/\s+/g,'-');

async function getData(slug: string) {
  noStore(); // Supabase sonucu bayat kalmasın (premium/edit anında yansısın)
  const { data: raw } = await supabase.from('hastaneler').select('*').eq('slug', slug).single();
  const h = raw as Hastane | null;
  if (!h) return null;
  const { data: rawYorumlar } = await supabase.from('yorumlar').select('*')
    .eq('entity_type', 'hastane').eq('entity_id', h.id)
    .order('created_at', { ascending: false }).limit(50);
  const yorumlar = herkeseAcikYorumlar<Yorum>(rawYorumlar);
  // Bünyedeki hekimler — doktorlar.kurum_tipi/kurum_id ile bu hastaneye bağlananlar
  // (lib/kurum-sunucu.ts; migration öncesi eski ad eşleşmesi). Bölüm bölüm gösterilir.
  const rawDocs = await kurumKadrosu<Doktor>(supabase, 'hastane', h.id, h.name);
  // Kadro kartındaki "✓ Onaylı" = gerçek sahiplik; içe aktarılan `verified` sütunu değil.
  const hospitalDoctors = await gercekOnayIsaretle(rawDocs);
  return { h, yorumlar, hospitalDoctors };
}

export async function generateStaticParams() {
  const { data } = await supabase.from('hastaneler').select('il,ilce,slug').not('slug','is',null);
  const rows = (data || []) as Pick<Hastane, 'il' | 'ilce' | 'slug'>[];
  return rows.map(h => ({ il: tr(h.il||'turkiye'), ilce: tr(h.ilce||'merkez'), slug: h.slug||'' }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const res = await getData(params.slug);
  if (!res) return { title: 'Hastane Bulunamadı' };
  const { h } = res;
  const title = `${h.name} — ${h.ilce||''}, ${h.il||''}`;
  const desc  = `${h.name} ${h.il||''} ${h.ilce||''} adres, iletişim bilgileri ve yorumlar. ${h.type||'Hastane'}.`;
  const url   = `https://www.hekimhane.com.tr/hastaneler/${tr(h.il||'turkiye')}/${tr(h.ilce||'merkez')}/${h.slug}`;
  return {
    title,
    description: desc.slice(0, 155),
    alternates: { canonical: url },
    openGraph: {
      title: `${title} | Hekimhane`,
      description: desc.slice(0, 155),
      url,
      images: (h.cover && !h.cover.startsWith('preset:')) ? [{ url: h.cover, alt: h.name }] : [],
    },
  };
}

export default async function HastaneProfilPage({ params }: Props) {
  const res = await getData(params.slug);
  if (!res) notFound();
  const { h, yorumlar, hospitalDoctors } = res;
  if (profilYayindaDegil(h as any)) notFound();   // kaldırma talebi: gizli ya da 48 saat dolup duraklatılmış   // kaldırma talebi alınmış profil

  const canonical = `https://www.hekimhane.com.tr/hastaneler/${tr(h.il||'turkiye')}/${tr(h.ilce||'merkez')}/${h.slug}`;
  const sameAs = [webLink(h.website), sosyalLink('instagram', h.instagram_url), sosyalLink('facebook', h.facebook_url), sosyalLink('linkedin', h.linkedin_url, 'hastane')].filter(Boolean) as string[];

  const hospital = {
    '@type': 'Hospital',
    '@id': `${canonical}#hospital`,
    name: h.name,
    address: {
      '@type': 'PostalAddress',
      addressLocality: h.ilce || '',
      addressRegion: h.il || '',
      addressCountry: 'TR',
      streetAddress: h.adres || '',
    },
    telephone: h.tel || undefined,
    numberOfBeds: h.beds || undefined,
    url: canonical,
    ...(sameAs.length ? { sameAs } : {}),
    ...((h.cover && !h.cover.startsWith('preset:') ? h.cover : h.logo) ? { image: (h.cover && !h.cover.startsWith('preset:') ? h.cover : h.logo) } : {}),
    ...(h.il ? { areaServed: { '@type': 'City', name: h.il } } : {}),
    ...(h.lat && h.lng ? { geo: { '@type': 'GeoCoordinates', latitude: h.lat, longitude: h.lng } } : {}),
    ...(openingHoursSpec((h as any).calisma_saatleri, (h as any).acik_24_saat) ? { openingHoursSpecification: openingHoursSpec((h as any).calisma_saatleri, (h as any).acik_24_saat) } : {}),
    ...yorumJsonLd(yorumlar, maskReviewName),
  };

  const breadcrumb = {
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Ana Sayfa', item: 'https://www.hekimhane.com.tr' },
      { '@type': 'ListItem', position: 2, name: 'Hastaneler', item: 'https://www.hekimhane.com.tr/hastaneler' },
      ...(h.il   ? [{ '@type': 'ListItem', position: 3, name: h.il,   item: `https://www.hekimhane.com.tr/hastaneler?il=${encodeURIComponent(h.il)}` }] : []),
      ...(h.ilce ? [{ '@type': 'ListItem', position: 4, name: h.ilce, item: `https://www.hekimhane.com.tr/hastaneler?il=${encodeURIComponent(h.il||'')}&ilce=${encodeURIComponent(h.ilce||'')}` }] : []),
      { '@type': 'ListItem', position: (h.ilce ? 5 : h.il ? 4 : 3), name: h.name, item: canonical },
    ],
  };

  const jsonLd = { '@context': 'https://schema.org', '@graph': [hospital, breadcrumb] };
  const rvBooked = (h as any).randevu_aktif ? [...await bookedSlots(h.id), ...(Array.isArray((h as any).randevu_bloke) ? (h as any).randevu_bloke.map(String) : [])] : [];
  // HekimKart bağlantısı: kayıtlı kart varsa onun adresi (sahip panelden
  // adresi değiştirdiyse site içindeki bağlantı da onunla birlikte değişsin).
  // Sahiplik /sahiplen ile aynı kaynaktan (lib/sahiplik.ts) — ikisi çelişmesin.
  const [kartSlug, claimed, makaleler] = await Promise.all([kartSlugCoz(h.id, h.slug), sahiplenilmisMi(h.id, h.claimed), profilMakaleleri(h.id)]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ProfilSayfasi
      entityType="hastane"
      id={h.id} name={h.name}
      il={h.il} ilce={h.ilce} adres={h.adres}
      lat={h.lat} lng={h.lng} maps_url={h.maps_url}
      tel={h.tel} whatsapp={h.whatsapp} website={h.website} website2={(h as any).website2}
      logo={h.logo} photos={h.photos} photo360={h.photo360}
      rat={h.rat} rev={h.rev}
      specs={h.specs} type={h.type}
      claimed={claimed} premium={h.premium}
      docs={h.docs} beds={h.beds} founded={h.founded}
      tour360url={h.tour360url}
      video_url={h.video_url}
      instagram_url={h.instagram_url}
      facebook_url={h.facebook_url}
      linkedin_url={h.linkedin_url}
      calisma_saatleri={h.calisma_saatleri}
      acik_24_saat={h.acik_24_saat}
      randevuAktif={(h as any).randevu_aktif} randevuSlotDk={(h as any).randevu_slot_dk} bookedSlots={rvBooked}
      yorumlar={yorumlar}
      hospitalDoctors={(hospitalDoctors || []).map(puansiz)}
      kartSlug={kartSlug}
      makaleler={makaleler}
      listHref="/hastaneler"
      breadcrumb={[
        { label: 'Ana Sayfa', href: '/' },
        { label: 'Hastaneler', href: '/hastaneler' },
        ...(h.il ? [{ label: h.il, href: `/hastaneler?il=${encodeURIComponent(h.il)}` }] : []),
        ...(h.ilce ? [{ label: h.ilce, href: `/hastaneler?il=${encodeURIComponent(h.il||'')}&ilce=${encodeURIComponent(h.ilce||'')}` }] : []),
        { label: h.name, href: '#' },
      ]}
    />
    </>
  );
}

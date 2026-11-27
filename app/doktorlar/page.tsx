export const dynamic = 'force-dynamic';
import { fetchAllRows } from '@/lib/fetch-all';
import { puansiz } from '@/lib/profil-puani';
import { gercekOnayIsaretle } from '@/lib/sahiplik';
import { puanKolonuVar, profilSirasi } from '@/lib/profil-puani-sunucu';
import HkIconAnim from '@/components/HkIconAnim';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { unstable_cache } from 'next/cache';
import { supabase } from '@/lib/supabase';
import type { Doktor } from '@/lib/types';
import DoktorCard from '@/components/DoktorCard';
import ListingLayout from '@/components/ListingLayout';
import { IL_KONUM } from '@/lib/il-koordinatlari';
import { hastalikEslesenHekimler } from '@/lib/hastalik-arama';
import { icerikAra, sonucSatirlari, DIS_HEKIMI_SPECS } from '@/lib/icerik-arama-sunucu';
import { aramaSorgusu, sorguBos } from '@/lib/icerik-arama';
import { unstable_noStore as noStore } from 'next/cache';

const PAGE_SIZE = 20;

export async function generateMetadata(
  { searchParams }: { searchParams: Record<string, string> }
): Promise<Metadata> {
  const il = searchParams.il || ''; const spec = searchParams.spec || '';
  let title = 'Doktorlar';
  const parts: string[] = [];
  if (spec) parts.push(spec); if (il) parts.push(il);
  if (parts.length) title = parts.join(', ') + ' — Doktorlar';
  const desc = `${parts.join(', ')} bölgesindeki doktorlar, yorumlar ve randevu bilgileri. Hekimhane'de bulun.`;
  // SEO: ?spec= kullanıcı girdisinden türeyebilir → yalnızca sonucu OLAN gerçek uzmanlıklar indekslenir.
  // Arama/dil/online/sayfa varyantları ve boş sonuç → noindex,follow (ince/kopya sayfa = spam sinyali).
  const ilce = searchParams.ilce || '';
  const varyant = !!(searchParams.q || searchParams.dil || searchParams.online || (searchParams.page && searchParams.page !== '1'));
  let bos = false;
  if (spec) {
    try { const u = await getUzmanliklar(il || undefined); bos = !u.some(x => x.value === spec && x.count > 0); } catch { /* sayaç yoksa indeksi bozma */ }
  }
  const qs = new URLSearchParams();
  if (spec) qs.set('spec', spec); if (il) qs.set('il', il); if (ilce) qs.set('ilce', ilce);
  const canonical = `https://www.hekimhane.com.tr/doktorlar${qs.toString() ? `?${qs.toString()}` : ''}`;
  return {
    title, description: desc,
    alternates: { canonical },
    ...((varyant || bos) ? { robots: { index: false, follow: true } } : {}),
    openGraph: { title: `${title} | Hekimhane`, description: desc, url: canonical },
  };
}

// Diş Hekimleri Klinikler bölümünde yer aldığı için Doktorlar'dan hariç tutulur
// (DIS_HEKIMI_SPECS tek kaynak: lib/icerik-arama-sunucu.ts)

// Yabancı dil filtresi seçenekleri (doktorlar.yabanci_diller ile eşleşir)
const DIL_SECENEKLERI = ['Türkçe', 'İngilizce', 'Fransızca', 'Arapça', 'Rusça', 'Ukraynaca', 'Azerice']
  .map(d => ({ value: d, label: d }));

/**
 * ?q= "Baktığı hastalıklar"la da eşleşir ("lipödem ankara" → Ankara'da Lipödem'e bakan hekimler).
 * Eşleşen hekimlerin kimlikleri .or()'a `id.in.(…)` olarak eklenir; il/ilçe filtresi ayrıca uygulanır.
 */
async function hastalikIdleri(filters: Record<string, string | undefined>): Promise<string> {
  if (!filters.q) return '';
  try {
    const es = await hastalikEslesenHekimler(filters.q, { il: filters.il, ilce: filters.ilce });
    const ids = es.map(x => x.hekim.id).filter(id => /^[A-Za-z0-9_-]+$/.test(id)).slice(0, 200);
    return ids.length ? `,id.in.(${ids.join(',')})` : '';
  } catch { return ''; }
}

/**
 * ?q= içerik araması (lib/icerik-arama-sunucu.ts): ad → uzmanlık/etiket/baktığı hastalıklar →
 * tanıtım. İl/ilçe kelimeleri konum olur. Kartta neden listelendiği yazar.
 */
async function getDoktorlarArama(filters: Record<string, string | undefined> & { page?: number }) {
  noStore();
  const sonuclar = await icerikAra({
    q: filters.q || '', kaynaklar: ['hekim'], il: filters.il, ilce: filters.ilce,
    uzmanlik: filters.spec, dil: filters.dil, online: !!filters.online,
  });
  const from = ((filters.page || 1) - 1) * PAGE_SIZE;
  const satirlar = await sonucSatirlari(sonuclar.slice(from, from + PAGE_SIZE));
  const onayli = new Map((await gercekOnayIsaretle(satirlar.map(x => x.data as Doktor))).map(d => [d.id, d]));
  return {
    data: satirlar.map(x => ({ doktor: onayli.get(x.data.id) || (x.data as Doktor), neden: x.neden })),
    count: sonuclar.length,
  };
}

async function getDoktorlar(filters: Record<string, string | undefined> & { page?: number }): Promise<{ data: { doktor: Doktor; neden: string | null }[]; count: number }> {
  if (filters.q && !sorguBos(aramaSorgusu(filters.q))) return getDoktorlarArama(filters);
  const from = ((filters.page || 1) - 1) * PAGE_SIZE;
  // Sıra: Pro → profil puanı → hasta puanı
  let query = profilSirasi(supabase.from('doktorlar').select('*', { count: 'exact' }), await puanKolonuVar(supabase))
    .range(from, from + PAGE_SIZE - 1);
  // Diş hekimlerini hariç tut
  query = (query as any).not('spec', 'in', `(${DIS_HEKIMI_SPECS.map(s => `"${s}"`).join(',')})`).not('tags', 'cs', '{devlet-dis-hastanesi}').not('tags', 'cs', '{universite-dis-hastanesi}').not('tags', 'cs', '{bobath-terapisti}');
  if (filters.il)     query = query.eq('il', filters.il);
  if (filters.ilce)   query = query.eq('ilce', filters.ilce);
  if (filters.spec)   query = query.eq('spec', filters.spec);
  if (filters.online) query = query.eq('online', true);
  if (filters.dil && filters.dil !== 'Türkçe')    query = query.contains('yabanci_diller', JSON.stringify([filters.dil]));   // jsonb @> ["Dil"]
  const { data, count, error } = await query;
  if (error) console.error(error);
  // Karttaki "Onaylı" rozeti = gerçek sahiplik (içe aktarılan `verified` değil)
  return { data: (await gercekOnayIsaretle((data || []) as Doktor[])).map(doktor => ({ doktor, neden: null })), count: count || 0 };
}

// Filtre sayaçları yavaş değişir → 1 saat önbellek (her istekte 100k satır çekilmez).
// Önce GROUP BY RPC denenir (DB'de sayar); RPC yoksa tüm satırları çekip JS'te sayar.
const getIller = unstable_cache(async (spec?: string) => {
  const rpc = await supabase.rpc('doktor_il_counts', { p_spec: spec || null });
  if (!rpc.error && rpc.data) return (rpc.data as { deger: string; adet: number }[]).map(r => ({ value: r.deger, label: r.deger, count: Number(r.adet) }));
  // PostgREST 1000 satırda keser → sayfalayarak tümünü topla (eskiden .limit(100000) sessizce 1000'de kalıyordu)
  const data = await fetchAllRows<{ il: string | null }>(() => {
    let q = (supabase.from('doktorlar').select('il').not('il', 'is', null) as any)
      .not('spec', 'in', `(${DIS_HEKIMI_SPECS.map(s => `"${s}"`).join(',')})`).not('tags', 'cs', '{devlet-dis-hastanesi}').not('tags', 'cs', '{universite-dis-hastanesi}').not('tags', 'cs', '{bobath-terapisti}');
    if (spec) q = q.eq('spec', spec);
    return q;
  });
  const map: Record<string, number> = {};
  data.forEach((r: { il: string | null }) => { if (r.il) map[r.il] = (map[r.il] || 0) + 1; });
  return Object.entries(map)
    .sort((a, b) => a[0].localeCompare(b[0], 'tr'))
    .map(([il, count]) => ({ value: il, label: il, count }));
}, ['dok-iller-v1'], { revalidate: 3600, tags: ['facets'] });

const getUzmanliklar = unstable_cache(async (il?: string) => {
  const rpc = await supabase.rpc('doktor_spec_counts', { p_il: il || null });
  if (!rpc.error && rpc.data) return (rpc.data as { deger: string; adet: number }[]).map(r => ({ value: r.deger, label: r.deger, count: Number(r.adet) }));
  // PostgREST 1000 satırda keser → sayfalayarak tümünü topla (eskiden .limit(100000) sessizce 1000'de kalıyordu)
  const data = await fetchAllRows<{ spec: string | null }>(() => {
    let q = (supabase.from('doktorlar').select('spec').not('spec', 'is', null) as any)
      .not('spec', 'in', `(${DIS_HEKIMI_SPECS.map(s => `"${s}"`).join(',')})`).not('tags', 'cs', '{devlet-dis-hastanesi}').not('tags', 'cs', '{universite-dis-hastanesi}').not('tags', 'cs', '{bobath-terapisti}');
    if (il) q = q.eq('il', il);
    return q;
  });
  const map: Record<string, number> = {};
  data.forEach((r: { spec: string | null }) => { if (r.spec) map[r.spec] = (map[r.spec] || 0) + 1; });
  return Object.entries(map)
    .sort((a, b) => b[1] - a[1])
    .map(([spec, count]) => ({ value: spec, label: spec, count }));
}, ['dok-uzmanliklar-v1'], { revalidate: 3600, tags: ['facets'] });

// Harita marker'ları da yavaş değişir → filtre kombinasyonuna göre 1 saat önbellek.
const getKonumlar = unstable_cache(async (filters: Record<string, string | undefined>) => {
  let query = (supabase.from('doktorlar')
    .select('id,ad,soyad,lat,lng,tel,spec,il,ilce,slug')
    .not('il', 'is', null) as any)
    .not('spec', 'in', `(${DIS_HEKIMI_SPECS.map(s => `"${s}"`).join(',')})`).not('tags', 'cs', '{devlet-dis-hastanesi}').not('tags', 'cs', '{universite-dis-hastanesi}').not('tags', 'cs', '{bobath-terapisti}');
  if (filters.il)   query = query.eq('il', filters.il);
  if (filters.ilce) query = query.eq('ilce', filters.ilce);
  if (filters.spec) query = query.eq('spec', filters.spec);
  if (filters.dil && filters.dil !== 'Türkçe')  query = query.contains('yabanci_diller', JSON.stringify([filters.dil]));
  if (filters.q)    query = query.or(`ad.ilike.%${filters.q}%,soyad.ilike.%${filters.q}%${await hastalikIdleri(filters)}`);
  const { data } = await query.limit(5000);
  return (data || []).map((d: any) => {
    if (d.lat && d.lng && d.lat !== 0 && d.lng !== 0) return d;
    const center = d.il ? IL_KONUM[d.il] : null;
    if (!center) return null;
    return { ...d, lat: center.lat, lng: center.lng };
  }).filter(Boolean);
}, ['dok-konumlar-v1'], { revalidate: 3600, tags: ['facets'] });

export default async function DoktorlarPage(
  { searchParams }: { searchParams: Record<string, string> }
) {
  const filters = {
    il:     searchParams.il     || undefined,
    ilce:   searchParams.ilce   || undefined,
    spec:   searchParams.spec   || undefined,
    online: searchParams.online || undefined,
    dil:    searchParams.dil    || undefined,
    q:      searchParams.q      || undefined,
    page:   searchParams.page   ? parseInt(searchParams.page) : 1,
  };

  // Diş hekimleri bu listede tutulmuyor (klinikler tablosunda yer alıyorlar).
  // Eski bağlantılar boş sayfa göstermesin diye gerçek diş hekimi listesine yönlendir.
  if (filters.spec && DIS_HEKIMI_SPECS.includes(filters.spec)) {
    const qs = new URLSearchParams();
    if (filters.il)   qs.set('il', filters.il);
    if (filters.ilce) qs.set('ilce', filters.ilce);
    const ek = qs.toString();
    redirect(ek ? `/dis-hekimleri?${ek}` : '/dis-hekimleri');
  }

  const [{ data: doktorlar, count }, illerWithCount, uzmanliklarWithCount, konumlar] = await Promise.all([
    getDoktorlar(filters),
    getIller(filters.spec),
    getUzmanliklar(filters.il),
    getKonumlar(filters),
  ]);

  const totalPages = Math.ceil(count / PAGE_SIZE);
  const toplamDoktor = illerWithCount.reduce((s, i) => s + i.count, 0);

  // Not: diş hekimi spec'i yukarıda /klinikler'e yönlendirildiği için burada
  // yalnızca diş dışı branşlar listelenir.
  const title = filters.spec ? `${filters.spec} Doktorları`
    : filters.il ? `${filters.il} Doktorları`
    : 'Diğer Branş Doktorları';

  return (
    <ListingLayout
      basePath="/doktorlar"
      entityLabel="doktor"
      entityLabelPlural="doktor"
      color="#0E7490"
      gradient="linear-gradient(135deg, #155E75 0%, #0E7490 100%)"
      icon={<HkIconAnim name="doctor-profile" size={36} playOnView />}
      iconBg="linear-gradient(135deg,#155E75,#0E7490)"
      title={title}
      count={count}
      cityCount={illerWithCount.length}
      breadcrumb={[
        { label: 'Ana Sayfa', href: '/' },
        { label: 'Doktorlar', href: '/doktorlar' },
        ...(filters.spec ? [{ label: filters.spec, href: `/doktorlar?spec=${encodeURIComponent(filters.spec)}` }] : []),
        ...(filters.il ? [{ label: filters.il, href: `/doktorlar?il=${encodeURIComponent(filters.il)}` }] : []),
      ]}
      filterSections={[
        { key: 'q', label: 'Arama', type: 'search', placeholder: 'Doktor veya uzmanlık ara...' },
        { key: 'spec', label: 'Uzmanlık Alanı', type: 'radio', options: uzmanliklarWithCount },
        { key: 'il',   label: 'Şehir',           type: 'radio', options: illerWithCount },
        { key: 'dil',  label: 'Konuşulan Dil',     type: 'radio', render: 'chips', options: DIL_SECENEKLERI },
      ]}
      activeFilters={{ il: filters.il, ilce: filters.ilce, spec: filters.spec, dil: filters.dil, q: filters.q }}
      hasActiveFilters={!!(filters.il || filters.ilce || filters.spec || filters.dil || filters.q || filters.online)}
      markers={konumlar.map(d => ({
        id: d.id,
        name: `${d.ad} ${d.soyad}`.trim(),
        lat: d.lat, lng: d.lng, tel: d.tel, type: d.spec,
        il: d.il, ilce: d.ilce,
        href: d.slug ? `/doktorlar/${d.slug}` : `/doktorlar/${d.id}`,
      }))}
      totalPages={totalPages}
      currentPage={filters.page || 1}
      searchParams={searchParams}
    >
      {doktorlar.length === 0 ? (
        <EmptyState href="/doktorlar" />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {doktorlar.map(({ doktor: d, neden }) => <DoktorCard key={d.id} doktor={puansiz(d)} neden={neden} />)}
        </div>
      )}
    </ListingLayout>
  );
}

function EmptyState({ href }: { href: string }) {
  return (
    <div style={{ textAlign: 'center', padding: '64px 32px', background: 'white', borderRadius: 20, border: '1px solid var(--border)' }}>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'center' }}>
        <svg width="52" height="52" viewBox="0 0 52 52" fill="none">
          <circle cx="22" cy="22" r="14" stroke="#C7D2E0" strokeWidth="3"/>
          <path d="M32 32 43 43" stroke="#C7D2E0" strokeWidth="3" strokeLinecap="round"/>
        </svg>
      </div>
      <h3 style={{ fontWeight: 600, marginBottom: 8 }}>Sonuç bulunamadı</h3>
      <p style={{ color: 'var(--muted)', fontSize: 14 }}>Filtreleri değiştirerek tekrar deneyin.</p>
      <a href={href} className="btn btn-navy" style={{ marginTop: 16, display: 'inline-flex' }}>Filtreleri Temizle</a>
    </div>
  );
}

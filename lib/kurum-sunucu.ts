/**
 * Hekim ↔ kurum bağı — sunucu tarafı (service-role). Saf kurallar: lib/kurum.ts.
 *
 * - kurumKadrosu: hastane/klinik profilindeki "Bünyedeki Hekimler" (kimlikle;
 *   migration öncesi eski ad eşleşmesine düşer).
 * - kurumAra: panel seçicisi + yönetici eşleştirmesi.
 * - hekimiBagla / kurumOlustur / kurumAdiniEsitle: yazma yolları.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { toSlug } from '@/lib/helpers';
import { DEMO_KLINIK_ID } from '@/lib/demo';
import {
  KURUM_TABLO, aramaKelimeleri, aramaSkoru, ilikeDeseni, kurumAnahtarKelimeleri, kurumBenzerligi, kurumHref, kurumTipiMi,
  type KurumOzet, type KurumTipi,
} from '@/lib/kurum';

/** Service-role istemcisi; GET rotalarında Next Data Cache'e takılmasın diye no-store fetch. */
export function kurumIstemcisi(): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: { autoRefreshToken: false, persistSession: false },
      global: { fetch: (u: RequestInfo | URL, i?: RequestInit) => fetch(u, { ...i, cache: 'no-store' }) },
    },
  );
}

const db = (x: SupabaseClient) => x as any;
const KOLONLAR = 'id,name,type,il,ilce,slug';

let kolonOnbellek: { deger: boolean; zaman: number } | null = null;
/** doktorlar.kurum_id kolonu var mı (migration çalıştı mı)? 60 sn önbellek. */
export async function kurumKolonuVar(admin: SupabaseClient): Promise<boolean> {
  if (kolonOnbellek && Date.now() - kolonOnbellek.zaman < 60_000) return kolonOnbellek.deger;
  const { error } = await db(admin).from('doktorlar').select('kurum_id').limit(1);
  const deger = !error;
  kolonOnbellek = { deger, zaman: Date.now() };
  return deger;
}

function ozet(tip: KurumTipi, r: any): KurumOzet {
  return { tip, id: String(r.id), ad: String(r.name || ''), tur: r.type || null, il: r.il || null, ilce: r.ilce || null, href: kurumHref(tip, r) };
}

/** Tek kurum (yoksa null). */
export async function kurumGetir(admin: SupabaseClient, tip: string, id: string): Promise<KurumOzet | null> {
  if (!kurumTipiMi(tip) || !id) return null;
  const { data } = await db(admin).from(KURUM_TABLO[tip]).select(KOLONLAR).eq('id', id).maybeSingle();
  return data ? ozet(tip, data) : null;
}

/**
 * Kurum arama: her kelime adın bir kelimesinin başında geçmeli (Türkçe harf duyarsız).
 * Hekimin ilindekiler önce. Deneme kliniği hiç çıkmaz.
 */
export async function kurumAra(admin: SupabaseClient, q: string, il?: string | null, limit = 12): Promise<KurumOzet[]> {
  const kelimeler = aramaKelimeleri(q);
  if (!kelimeler.length || kelimeler.join('').length < 2) return [];
  const enUzun = [...kelimeler].sort((a, b) => b.length - a.length)[0];
  const desen = ilikeDeseni(enUzun);
  const [h, k] = await Promise.all([
    db(admin).from('hastaneler').select(KOLONLAR).ilike('name', desen).limit(300),
    db(admin).from('klinikler').select(KOLONLAR).ilike('name', desen).neq('id', DEMO_KLINIK_ID).limit(300),
  ]);
  const adaylar: { o: KurumOzet; skor: number }[] = [];
  for (const [tip, res] of [['hastane', h], ['klinik', k]] as const) {
    for (const r of (res.data || []) as any[]) {
      const skor = aramaSkoru(kelimeler, r.name || '');
      if (skor >= 0) adaylar.push({ o: ozet(tip, r), skor });
    }
  }
  const ayniIl = (o: KurumOzet) => (il && o.il === il ? 1 : 0);
  adaylar.sort((a, b) => ayniIl(b.o) - ayniIl(a.o) || b.skor - a.skor || a.o.ad.localeCompare(b.o.ad, 'tr'));
  return adaylar.slice(0, limit).map(x => x.o);
}

/**
 * Yönetici için olası eşleşmeler: talep edilen adın ayırt edici kelimelerinden en uzun
 * ikisiyle aranır, benzerliğe göre sıralanır (aynı ildekiler öne). "Koru Ankara Hastanesi"
 * → "Özel Koru Hastanesi" bulunur (tam kelime araması bulamazdı).
 */
export async function kurumOnerileri(admin: SupabaseClient, ad: string, il?: string | null, limit = 5): Promise<(KurumOzet & { benzerlik: number })[]> {
  const anahtarlar = kurumAnahtarKelimeleri(ad).filter(k => k.length >= 3).sort((a, b) => b.length - a.length).slice(0, 2);
  if (!anahtarlar.length) return [];
  const sorgular = anahtarlar.flatMap(k => [
    db(admin).from('hastaneler').select(KOLONLAR).ilike('name', ilikeDeseni(k)).limit(100),
    db(admin).from('klinikler').select(KOLONLAR).ilike('name', ilikeDeseni(k)).neq('id', DEMO_KLINIK_ID).limit(100),
  ]);
  const sonuclar = await Promise.all(sorgular);
  const goruldu = new Map<string, KurumOzet & { benzerlik: number }>();
  sonuclar.forEach((res: any, i: number) => {
    const tip: KurumTipi = i % 2 === 0 ? 'hastane' : 'klinik';
    for (const r of (res.data || []) as any[]) {
      const o = ozet(tip, r);
      const anahtarId = `${tip}:${o.id}`;
      if (goruldu.has(anahtarId)) continue;
      const benzerlik = kurumBenzerligi(ad, o.ad);
      if (benzerlik > 0) goruldu.set(anahtarId, { ...o, benzerlik });
    }
  });
  const puan = (o: KurumOzet & { benzerlik: number }) => o.benzerlik + (il && o.il === il ? 0.3 : 0);
  return Array.from(goruldu.values()).sort((a, b) => puan(b) - puan(a)).slice(0, limit);
}

/**
 * Adı birebir tutan TEK kurum (yönetici düzenlemesi için). Ad iki tabloda ya da birden çok
 * kayıtta varsa önce aynı ile bakılır; yine birden çoksa null (belirsiz).
 */
export async function kurumAdlaBul(admin: SupabaseClient, ad: string, il?: string | null): Promise<KurumOzet | null> {
  const temiz = String(ad || '').trim();
  if (!temiz) return null;
  const [h, k] = await Promise.all([
    db(admin).from('hastaneler').select(KOLONLAR).eq('name', temiz).limit(5),
    db(admin).from('klinikler').select(KOLONLAR).eq('name', temiz).neq('id', DEMO_KLINIK_ID).limit(5),
  ]);
  const hepsi = [
    ...((h.data || []) as any[]).map(r => ozet('hastane', r)),
    ...((k.data || []) as any[]).map(r => ozet('klinik', r)),
  ];
  if (hepsi.length === 1) return hepsi[0];
  const ildekiler = il ? hepsi.filter(o => o.il === il) : [];
  return ildekiler.length === 1 ? ildekiler[0] : null;
}

/** Hekimi kuruma bağlar; görünen ad kurumun resmî adı olur. Kurum yoksa null. */
export async function hekimiBagla(admin: SupabaseClient, doktorId: string, tip: string, id: string): Promise<KurumOzet | null> {
  const kurum = await kurumGetir(admin, tip, id);
  if (!kurum) return null;
  const { error } = await db(admin).from('doktorlar')
    .update({ kurum_tipi: kurum.tip, kurum_id: kurum.id, clinic_name: kurum.ad }).eq('id', doktorId);
  if (error) throw new Error(error.message);
  return kurum;
}

/** Kurum yeniden adlandırıldıysa bağlı hekimlerin görünen adını eşitler (best-effort). */
export async function kurumAdiniEsitle(admin: SupabaseClient, tip: string, id: string, ad: string): Promise<void> {
  if (!kurumTipiMi(tip) || !ad) return;
  try {
    await db(admin).from('doktorlar').update({ clinic_name: ad }).eq('kurum_tipi', tip).eq('kurum_id', id);
  } catch { /* kolon yok */ }
}

/**
 * Hastane/klinik profilindeki kadro. Migration varsa YALNIZ kimlikle bağlı hekimler
 * (serbest metinle kadroya girilmez); kolon yoksa eski ad eşleşmesi.
 */
export async function kurumKadrosu<T = any>(client: SupabaseClient, tip: KurumTipi, id: string, ad: string | null): Promise<T[]> {
  const r = await db(client).from('doktorlar').select('*').eq('kurum_tipi', tip).eq('kurum_id', id).limit(500);
  if (!r.error) return (r.data || []) as T[];
  if (!ad) return [];
  const { data } = await db(client).from('doktorlar').select('*').eq('clinic_name', ad).limit(500);
  return (data || []) as T[];
}

async function bosSlug(admin: SupabaseClient, tablo: string, taban: string): Promise<string> {
  const t = taban || 'kurum';
  for (let i = 0; i < 10; i++) {
    const aday = i === 0 ? t : `${t}-${i + 1}`;
    const { data } = await db(admin).from(tablo).select('id').eq('slug', aday).maybeSingle();
    if (!data) return aday;
  }
  return `${t}-${Date.now().toString(36)}`;
}

/**
 * Yönetici onayıyla yeni kurum kaydı (hekimin talebinden). Sahibi yok: claimed=false,
 * telefon boş (hekimin numarası kuruma yazılmaz).
 */
export async function kurumOlustur(
  admin: SupabaseClient,
  g: { tip: KurumTipi; ad: string; il: string | null; ilce: string | null; tur?: string | null; web?: string | null },
): Promise<KurumOzet> {
  const ad = g.ad.replace(/\s+/g, ' ').trim();
  if (ad.length < 3) throw new Error('Kurum adı çok kısa.');
  const tablo = KURUM_TABLO[g.tip];
  const id = (g.tip === 'hastane' ? 'h' : 'k') + Date.now();
  const slug = await bosSlug(admin, tablo, [g.il, g.ilce, ad].filter(Boolean).map(x => toSlug(String(x))).join('-'));
  const satir: Record<string, unknown> = {
    id, slug, name: ad, type: g.tur || (g.tip === 'hastane' ? 'Özel' : 'Klinik'),
    il: g.il, ilce: g.ilce, adres: null, tel: null, specs: [], claimed: false, lat: 0, lng: 0, rat: 0, rev: 0,
  };
  const web = String(g.web || '').trim();
  if (/^https?:\/\/\S+$/i.test(web)) satir.website = web;
  let { error } = await db(admin).from(tablo).insert(satir);
  if (error && /website/.test(error.message)) {
    delete satir.website;
    ({ error } = await db(admin).from(tablo).insert(satir));
  }
  if (error) throw new Error(error.message);
  return ozet(g.tip, satir);
}

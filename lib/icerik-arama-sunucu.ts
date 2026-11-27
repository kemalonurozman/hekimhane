/**
 * İçerik araması — sunucu tarafı indeks (yalnız sunucu).
 *
 * Kaynaklar: özel klinikler (`klinik`), devlet / üniversite diş hekimleri (`devlet`,
 * `universite` — /klinikler), diğer branş hekimleri (`hekim` — /doktorlar; diş hekimi branşları
 * ve devlet/üniversite/bobath etiketlileri hariç, liste sayfasıyla aynı kapsam) ve hastaneler
 * (`hastane`). Aranabilir özet: ad, hizmet/uzmanlık etiketleri (klinik/hastanede `specs`,
 * hekimde `spec` + görünür `tags` + `conditions`), tanıtım (`bio`), adres, il/ilçe ve sıralama alanları. text[] üzerinde
 * PostgREST'te kelime başı ilike olmadığı için eşleşme JS'te yapılır (lib/icerik-arama.ts).
 *
 * Katmanlar (eczane indeksiyle aynı desen):
 *   1) Süreç belleği (60 sn) — ardışık aramalar anında.
 *   2) Next veri önbelleği (10 dk, etiket `facets`) — kaynak başına AYRI giriş, çünkü
 *      girdi başına 2 MB sınırı var; tanıtım 1500 karaktere kısaltılır. Önbelleğe
 *      yazılamazsa (sınır aşıldı vb.) doğrudan veritabanından okunur.
 *   3) Veritabanı (`fetchAllRows`).
 * Deneme kliniği (`DEMO_KLINIK_ID`) ve yayında olmayan profiller indekse girmez.
 */
import { unstable_cache } from 'next/cache';
import { supabase } from '@/lib/supabase';
import { fetchAllRows } from '@/lib/fetch-all';
import { profilYayindaDegil } from '@/lib/uyum';
import { DEMO_KLINIK_ID } from '@/lib/demo';
import { synonymsForSpec } from '@/lib/uzmanlik-data';
import { aramaSorgusu, eslestir, sorguBos, norm, type AramaKaydi, type Eslesme } from '@/lib/icerik-arama';

export type AramaKaynagi = 'klinik' | 'devlet' | 'universite' | 'hekim' | 'hastane';
const KAYNAK_ETIKET: Record<'devlet' | 'universite', string> = {
  devlet: 'devlet-dis-hastanesi',
  universite: 'universite-dis-hastanesi',
};
/** Kartta gösterilmeyen iç etiketler (DoktorCard ile aynı) — aramada da hizmet sayılmaz. */
const IC_ETIKET = new Set(['devlet-dis-hastanesi', 'universite-dis-hastanesi', 'bobath-terapisti']);
/** /doktorlar'da listelenmeyen branşlar (diş hekimleri /klinikler'de) — app/doktorlar/page.tsx ile aynı. */
export const DIS_HEKIMI_SPECS = ['Diş Hekimi', 'Diş Hekimliği', 'Dişçi'];

export interface IndeksKaydi extends AramaKaydi {
  id: string;
  slug: string | null;
  tur: 'klinik' | 'doktor' | 'hastane';
  kaynak: AramaKaynagi;
  puan: number;
  rat: number;
  /** Klinik/hastane: specs · Hekim: spec (uzmanlık filtresi için ham değerler). */
  specs: string[];
  spec: string | null;
  /** Klinik/hastane `type`. */
  tip: string | null;
  diller: string[];
  online: boolean;
}

const kisa = (s: unknown, n: number) => {
  const t = typeof s === 'string' ? s.trim() : '';
  return t ? (t.length > n ? t.slice(0, n) : t) : null;
};
const dizi = (v: unknown): string[] => (Array.isArray(v) ? v.map(String).map(x => x.trim()).filter(Boolean) : []);

function klinikKaydi(r: any): IndeksKaydi {
  const specs = dizi(r.specs);
  return {
    id: String(r.id), slug: r.slug ?? null, tur: 'klinik', kaynak: 'klinik',
    ad: String(r.name || ''),
    hizmetler: specs.length ? [{ etiket: 'Hizmetler', degerler: specs }] : [],
    tanitim: kisa(r.bio, 1500), adres: kisa(r.adres, 200),
    il: r.il ?? null, ilce: r.ilce ?? null,
    puan: Number(r.profil_puani) || 0, rat: Number(r.rat) || 0,
    specs, spec: null, tip: r.type ?? null, diller: dizi(r.yabanci_diller), online: r.online === true,
  };
}

function hastaneKaydi(r: any): IndeksKaydi {
  const specs = dizi(r.specs);
  return {
    id: String(r.id), slug: r.slug ?? null, tur: 'hastane', kaynak: 'hastane',
    ad: String(r.name || ''),
    hizmetler: specs.length ? [{ etiket: 'Bölümler', degerler: specs }] : [],
    tanitim: kisa(r.bio, 1500), adres: kisa(r.adres, 200),
    il: r.il ?? null, ilce: r.ilce ?? null,
    puan: 0, rat: Number(r.rat) || 0,
    specs, spec: null, tip: r.type ?? null, diller: [], online: false,
  };
}

function hekimKaydi(r: any, kaynak: AramaKaynagi): IndeksKaydi {
  const uzmanlik = [r.spec, ...dizi(r.tags)].filter((t): t is string => !!t && !IC_ETIKET.has(t))
    .filter((t, i, a) => a.findIndex(x => norm(x) === norm(t)) === i);
  const hastaliklar = dizi(r.conditions);
  return {
    id: String(r.id), slug: r.slug ?? null, tur: 'doktor', kaynak,
    ad: `${r.ad || ''} ${r.soyad || ''}`.trim(),
    hizmetler: [
      ...(uzmanlik.length ? [{ etiket: 'Uzmanlık', degerler: uzmanlik }] : []),
      ...(hastaliklar.length ? [{ etiket: 'Baktığı hastalıklar', degerler: hastaliklar }] : []),
    ],
    tanitim: kisa(r.bio, 1500), adres: null,
    il: r.il ?? null, ilce: r.ilce ?? null,
    puan: Number(r.profil_puani) || 0, rat: Number(r.rat) || 0,
    specs: [], spec: r.spec ?? null, tip: null, diller: dizi(r.yabanci_diller), online: r.online === true,
  };
}

async function yukle(kaynak: AramaKaynagi): Promise<IndeksKaydi[]> {
  try {
    if (kaynak === 'klinik') {
      const rows = await fetchAllRows<any>(() => supabase.from('klinikler').select('*').neq('id', DEMO_KLINIK_ID), 20000);
      return rows.filter(r => !profilYayindaDegil(r)).map(klinikKaydi);
    }
    if (kaynak === 'hastane') {
      const rows = await fetchAllRows<any>(() => supabase.from('hastaneler').select('*'), 20000);
      return rows.filter(r => !profilYayindaDegil(r)).map(hastaneKaydi);
    }
    if (kaynak === 'hekim') {
      const rows = await fetchAllRows<any>(() => (supabase.from('doktorlar').select('*') as any)
        .not('spec', 'in', `(${DIS_HEKIMI_SPECS.map(x => `"${x}"`).join(',')})`)
        .not('tags', 'cs', '{devlet-dis-hastanesi}').not('tags', 'cs', '{universite-dis-hastanesi}')
        .not('tags', 'cs', '{bobath-terapisti}'), 50000);
      return rows.filter(r => !profilYayindaDegil(r)).map(r => hekimKaydi(r, 'hekim'));
    }
    const rows = await fetchAllRows<any>(() =>
      supabase.from('doktorlar').select('*').contains('tags', [KAYNAK_ETIKET[kaynak]]), 20000);
    return rows.filter(r => !profilYayindaDegil(r)).map(r => hekimKaydi(r, kaynak));
  } catch {
    return [];   // arama boş döner, sayfa yine açılır
  }
}

const onbellekli = unstable_cache(async (kaynak: AramaKaynagi) => yukle(kaynak),
  ['icerik-arama-indeksi-v3'], { revalidate: 600, tags: ['facets', 'icerik-arama'] });

const BELLEK_MS = 60_000;
const bellek = new Map<AramaKaynagi, { t: number; veri: IndeksKaydi[] }>();
const yukleniyor = new Map<AramaKaynagi, Promise<IndeksKaydi[]>>();

async function indeks(kaynak: AramaKaynagi): Promise<IndeksKaydi[]> {
  const b = bellek.get(kaynak);
  if (b && Date.now() - b.t < BELLEK_MS) return b.veri;
  let p = yukleniyor.get(kaynak);
  if (!p) {
    p = onbellekli(kaynak)
      .catch(() => yukle(kaynak))   // önbelleğe yazılamadı (ör. 2 MB) → doğrudan
      .then(veri => { if (veri.length) bellek.set(kaynak, { t: Date.now(), veri }); return veri; })
      .finally(() => { yukleniyor.delete(kaynak); });
    yukleniyor.set(kaynak, p);
  }
  return p;
}

export interface IcerikAramaFiltresi {
  q: string;
  kaynaklar: AramaKaynagi[];
  il?: string;
  ilce?: string;
  uzmanlik?: string;
  /** Klinik/hastane `type` birebir (hekimler bu filtrede düşer). */
  tip?: string;
  /** Yabancı dil (klinik + hekim). */
  dil?: string;
  minRat?: number;
  /** Yalnız online randevu alanlar. */
  online?: boolean;
}

export interface IcerikSonucu { kayit: IndeksKaydi; eslesme: Eslesme }

/**
 * Sıralı sonuçlar: katman (ad → hizmet → tanıtım → adres) → adı yazılanla başlayan →
 * profil puanı → özel klinik önce → hasta puanı. Pro sıralamayı etkilemez.
 */
export async function icerikAra(f: IcerikAramaFiltresi): Promise<IcerikSonucu[]> {
  const s = aramaSorgusu(f.q);
  if (sorguBos(s)) return [];
  const listeler = await Promise.all(f.kaynaklar.map(indeks));
  const il = f.il ? norm(f.il) : '', ilce = f.ilce ? norm(f.ilce) : '';
  const uzmanlikKlinik = f.uzmanlik ? new Set(synonymsForSpec(f.uzmanlik)) : null;
  const out: IcerikSonucu[] = [];
  for (const liste of listeler) for (const k of liste) {
    if (il && norm(k.il || '') !== il) continue;
    if (ilce && norm(k.ilce || '') !== ilce) continue;
    if (f.uzmanlik) {
      if (k.tur === 'doktor' ? k.spec !== f.uzmanlik : !k.specs.some(x => uzmanlikKlinik!.has(x))) continue;
    }
    if (f.tip && (k.tur === 'doktor' || k.tip !== f.tip)) continue;
    if (f.online && !k.online) continue;
    if (f.dil && f.dil !== 'Türkçe' && !k.diller.includes(f.dil)) continue;
    if (f.minRat && k.rat < f.minRat) continue;
    const e = eslestir(k, s);
    if (e) out.push({ kayit: k, eslesme: e });
  }
  return out.sort((a, b) => {
    if (a.eslesme.katman !== b.eslesme.katman) return a.eslesme.katman - b.eslesme.katman;
    if (a.eslesme.adBaslar !== b.eslesme.adBaslar) return a.eslesme.adBaslar ? -1 : 1;
    if (a.kayit.puan !== b.kayit.puan) return b.kayit.puan - a.kayit.puan;
    if (a.kayit.tur !== b.kayit.tur) return a.kayit.tur === 'klinik' ? -1 : 1;
    return b.kayit.rat - a.kayit.rat;
  });
}

const TABLO = { klinik: 'klinikler', doktor: 'doktorlar', hastane: 'hastaneler' } as const;

/** Sayfadaki sonuçların tam satırları (sırası korunur; bulunamayan atlanır). */
export async function sonucSatirlari(sonuclar: IcerikSonucu[]): Promise<{ kind: IndeksKaydi['tur']; data: any; neden: string | null }[]> {
  const turler = (Object.keys(TABLO) as IndeksKaydi['tur'][]).filter(t => sonuclar.some(x => x.kayit.tur === t));
  const okunan = await Promise.all(turler.map(t =>
    supabase.from(TABLO[t]).select('*').in('id', sonuclar.filter(x => x.kayit.tur === t).map(x => x.kayit.id))));
  const map = new Map<string, any>();
  turler.forEach((t, i) => ((okunan[i].data || []) as any[]).forEach(r => map.set(`${t}:${r.id}`, r)));
  const out: { kind: IndeksKaydi['tur']; data: any; neden: string | null }[] = [];
  for (const x of sonuclar) {
    const row = map.get(`${x.kayit.tur}:${x.kayit.id}`);
    if (row) out.push({ kind: x.kayit.tur, data: row, neden: x.eslesme.neden });
  }
  return out;
}

// ─────────────────────────────────────────────────────────────────
//  Admin → Pazarlama: PazarlamaDepo'nun Supabase uygulaması + Resend postacısı. YALNIZ SUNUCUDA.
//  Sözleşme lib/pazarlama.ts'te; kurallar lib/pazarlama-alicilar.ts'te (saf). Bu dosya yalnız okur/yazar.
//  Migration: supabase/migrations/2026-11-24_pazarlama.sql. Bir tablo YALNIZ gerçekten yoksa boş sayılır
//  (tabloGercektenYok); başka her okuma hatası fırlatır → parça gönderilmez (ret listesi boş okunup
//  e-posta istemeyene gidilmesin). Her liste sayfalı okunur: PostgREST 1000 satırda keser, .limit() aşamaz.
// ─────────────────────────────────────────────────────────────────
import type { SupabaseClient } from '@supabase/supabase-js';
import { sendEmail } from '@/lib/email';
import { kontenjanOku } from '@/lib/erken-uye-sayac';
import { SAHIPLIK_TABLO } from '@/lib/sahiplik';
import { profilPuaniHesapla } from '@/lib/profil-puani';
import { puanTipi } from '@/lib/profil-puani-sunucu';
import type { HamAbone, HamClaim, HamGonderim, HamProfil, HamVeri } from '@/lib/pazarlama-alicilar';
import { epostaNormal } from '@/lib/pazarlama-alicilar';
import type { GonderimSatiri, Kampanya, PazarlamaDepo, Postaci, SatirDurum } from '@/lib/pazarlama';
import { tabloGercektenYok } from '@/lib/pazarlama';

const K = 'pazarlama_kampanyalari', E = 'pazarlama_epostalari', R = 'pazarlama_ret';
const SATIR = 'id,kampanya_id,alici,claim_id,sablon,durum,hata,iptal_token,updated_at';
const SAYFA = 1000, PARCA_IN = 150;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Yanit = PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>;

/** Hata fırlatır; `bosIse` verilmişse YALNIZ tablo gerçekten yoksa onu döner. */
async function oku<T>(q: Yanit, bosIse?: T[]): Promise<T[]> {
  const { data, error } = await q;
  if (error) {
    if (bosIse && tabloGercektenYok(error)) return bosIse;
    throw new Error(error.message);
  }
  return (data || []) as T[];
}

async function hepsi<T>(sorgu: (from: number, to: number) => Yanit, bosIse?: T[]): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += SAYFA) {
    const sayfa = await oku<T>(sorgu(from, from + SAYFA - 1), bosIse);
    out.push(...sayfa);
    if (sayfa.length < SAYFA) return out;
  }
}

function parcala<T>(a: T[], n: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n));
  return out;
}

const gorunenAd = (r: Record<string, any>): string =>
  String(r.name || [r.ad, r.soyad].filter(Boolean).join(' ') || '').trim();

export function supabaseDepo(db: SupabaseClient): PazarlamaDepo {
  const d = db as any;

  async function profilVerisi(claimler: HamClaim[]): Promise<Record<string, HamProfil>> {
    const out: Record<string, HamProfil> = {};
    const turler = new Map<string, Set<string>>();
    for (const c of claimler) {
      if (!SAHIPLIK_TABLO[c.entity_type]) continue;
      const s = turler.get(c.entity_type) || new Set<string>();
      s.add(String(c.entity_id));
      turler.set(c.entity_type, s);
    }
    for (const [tur, idSet] of Array.from(turler)) {
      const tablo = SAHIPLIK_TABLO[tur], tip = puanTipi(tur);
      for (const ids of parcala(Array.from(idSet), PARCA_IN)) {
        const [satirlar, yorumlar, kartlar] = await Promise.all([
          oku<Record<string, any>>(d.from(tablo).select('*').in('id', ids)),
          hepsi<{ entity_id: string; reply_text: string | null; hidden: boolean | null }>((a, b) =>
            d.from('yorumlar').select('id,entity_id,reply_text,hidden').eq('entity_type', tur).in('entity_id', ids).order('id').range(a, b), []),
          hepsi<{ entity_id: string }>((a, b) => d.from('hekimkartlar').select('id,entity_id').in('entity_id', ids).order('id').range(a, b), []),
        ]);
        const kartli = new Set(kartlar.map(k => String(k.entity_id)));
        const yorumMap = new Map<string, { toplam: number; yanitli: number }>();
        for (const y of yorumlar) {
          if (y.hidden) continue;
          const m = yorumMap.get(String(y.entity_id)) || { toplam: 0, yanitli: 0 };
          m.toplam++;
          if (y.reply_text && String(y.reply_text).trim()) m.yanitli++;
          yorumMap.set(String(y.entity_id), m);
        }
        for (const r of satirlar) {
          const id = String(r.id), y = yorumMap.get(id) || { toplam: 0, yanitli: 0 };
          let puan: number | null = null;
          let eksikKalemler: HamProfil['eksikKalemler'] = [];
          if (tip) {
            const p = profilPuaniHesapla(tip, r, { yorumToplam: y.toplam, yorumYanitli: y.yanitli, hekimKart: kartli.has(id) });
            puan = p.puan;
            // Hangi kalemlerin e-postaya gireceği ve sırası lib/pazarlama-alicilar.ts'te (ücretsiz düzeltilebilenler)
            eksikKalemler = p.kalemler.filter(k => k.puan < k.max).map(k => ({ anahtar: k.anahtar, baslik: k.baslik, kayip: k.max - k.puan }));
          }
          out[`${tur}:${id}`] = { puan, eksikKalemler, yanitsizYorum: y.toplam - y.yanitli, hekimKart: kartli.has(id), premium: r.premium === true };
          // Başvuruda profil adı yoksa işletme tablosundaki adı kullan
          for (const c of claimler) if (c.entity_type === tur && String(c.entity_id) === id && !String(c.entity_name || '').trim()) c.entity_name = gorunenAd(r) || null;
        }
      }
    }
    return out;
  }

  return {
    async migrationVar() {
      const r = await Promise.all([K, E, R].map(t => d.from(t).select(t === R ? 'alici' : 'id').limit(1)));
      const hatalar = r.map((x: { error: { message: string; code?: string } | null }) => x.error).filter(Boolean);
      if (hatalar.some(e => tabloGercektenYok(e))) return false;
      if (hatalar.length) throw new Error(hatalar[0]!.message);
      return true;
    },

    async hamVeri(): Promise<HamVeri> {
      // Pazarlama tabloları yalnız gerçekten yoksa (migration çalışmamış → gönderim zaten kapalı) boş sayılır
      const [claimler, aboneler, pRet, kRet, ozv, booking, satirlar, kTarih, kont] = await Promise.all([
        hepsi<HamClaim>((a, b) => d.from('claim_requests').select('id,email,claimant_name,role,entity_type,entity_id,entity_name,created_at').eq('status', 'approved').order('created_at').order('id').range(a, b)),
        hepsi<HamAbone>((a, b) => d.from('email_aboneleri').select('email,tip,kaynak,aktif,created_at').eq('tip', 'isletme').order('created_at').order('id').range(a, b)),
        hepsi<{ alici: string }>((a, b) => d.from(R).select('alici').order('alici').range(a, b), []),
        hepsi<{ alici: string }>((a, b) => d.from('kaldirma_eposta_ret').select('alici').order('alici').range(a, b), []),
        hepsi<{ entity_type: string; entity_id: string }>((a, b) => d.from('ozvelo_baglantilari').select('entity_type,entity_id').in('durum', ['bekliyor', 'aktif']).order('id').range(a, b), []),
        hepsi<{ email: string }>((a, b) => d.from('booking_bekleme').select('email').order('id').range(a, b), []),
        hepsi<Omit<HamGonderim, 'kampanya_tarihi'>>((a, b) => d.from(E).select('alici,sablon,kampanya_id,durum,updated_at').order('id').range(a, b), []),
        hepsi<{ id: string; created_at: string }>((a, b) => d.from(K).select('id,created_at').order('id').range(a, b), []),
        kontenjanOku(db).catch(() => ({ hata: 'okunamadı', sonuc: null })),
      ]);
      const acilis = new Map(kTarih.map(k => [k.id, k.created_at] as const));
      return {
        claimler, aboneler,
        retler: [...pRet, ...kRet].map(r => r.alici),
        profiller: await profilVerisi(claimler),
        ozveloBagli: ozv.map(o => `${o.entity_type}:${o.entity_id}`),
        bookingAdresleri: booking.map(b => b.email),
        gonderimler: satirlar.map(s => ({ ...s, kampanya_tarihi: acilis.get(s.kampanya_id) || s.updated_at })),
        proKalan: kont.sonuc ? Math.max(0, kont.sonuc.kalan) : null,
      };
    },

    async kampanyaEkle(k) {
      const [x] = await oku<Kampanya>(d.from(K).insert(k).select('id,sablon,tur,konu,metin,created_at'));
      if (!x) throw new Error('Kampanya kaydedilemedi.');
      return x;
    },

    async kampanya(id) {
      if (!UUID_RE.test(id)) return null;
      const [x] = await oku<Kampanya>(d.from(K).select('id,sablon,tur,konu,metin,created_at').eq('id', id).limit(1));
      return x || null;
    },

    async kampanyalar() {
      return oku<Kampanya>(d.from(K).select('id,sablon,tur,konu,metin,created_at').order('created_at', { ascending: false }).limit(50));
    },

    async kampanyaSatirlari(kampanyaId) {
      if (!UUID_RE.test(kampanyaId)) return [];
      return hepsi<{ claim_id: string | null; alici: string; durum: SatirDurum }>((a, b) => d.from(E).select('claim_id,alici,durum').eq('kampanya_id', kampanyaId).order('id').range(a, b));
    },

    async satirlariKapat(kampanyaId, alicilar, neden) {
      for (const p of parcala(alicilar.map(epostaNormal), PARCA_IN)) {
        const { error } = await d.from(E).update({ durum: 'atlandi', hata: neden, updated_at: new Date().toISOString() })
          .eq('kampanya_id', kampanyaId).in('alici', p).in('durum', ['bekliyor', 'hata']);
        if (error) throw new Error(error.message);
      }
    },

    async satirlariHazirla(kampanyaId, alicilar) {
      for (const p of parcala(alicilar, 500)) {
        const { error } = await d.from(E).upsert(
          p.map(a => ({ kampanya_id: kampanyaId, alici: epostaNormal(a.alici), claim_id: UUID_RE.test(a.claimId) ? a.claimId : null, sablon: a.sablon, durum: 'bekliyor' })),
          { onConflict: 'kampanya_id,alici', ignoreDuplicates: true });
        if (error) throw new Error(error.message);
      }
    },

    async kalanClaimler(kampanyaId) {
      if (!UUID_RE.test(kampanyaId)) return [];
      const r = await hepsi<{ claim_id: string | null }>((a, b) => d.from(E).select('claim_id').eq('kampanya_id', kampanyaId).not('durum', 'in', '(gonderildi,atlandi)').order('created_at').order('id').range(a, b));
      return r.map(x => x.claim_id).filter((x): x is string => !!x);
    },

    async satirAyir(kampanyaId, alicilar, bayatOnce) {
      if (!alicilar.length) return [];
      // 1) Yeni satırlar: çakışan (zaten var olan) eklenmez ve dönmez
      const yeni = await oku<GonderimSatiri>(d.from(E)
        .upsert(alicilar.map(a => ({ kampanya_id: kampanyaId, alici: epostaNormal(a.alici), claim_id: UUID_RE.test(a.claimId) ? a.claimId : null, sablon: a.sablon, durum: 'gonderiliyor' })),
          { onConflict: 'kampanya_id,alici', ignoreDuplicates: true })
        .select(SATIR));
      const alinan = new Set(yeni.map(s => s.alici));
      const kalan = alicilar.map(a => epostaNormal(a.alici)).filter(a => !alinan.has(a));
      if (!kalan.length) return yeni;
      // 2) Var olan bekliyor / hata satırları, sonra bayat 'gonderiliyor' satırları. UPDATE'in WHERE'i kilitli
      //    satırda yeniden denetlenir: aynı anda gelen ikinci istek aynı satırı alamaz.
      const simdi = new Date().toISOString();
      const eski = await oku<GonderimSatiri>(d.from(E)
        .update({ durum: 'gonderiliyor', updated_at: simdi })
        .eq('kampanya_id', kampanyaId).in('alici', kalan).in('durum', ['bekliyor', 'hata'])
        .select(SATIR));
      const alinan2 = new Set(eski.map(s => s.alici));
      const kalan2 = kalan.filter(a => !alinan2.has(a));
      const bayat = kalan2.length ? await oku<GonderimSatiri>(d.from(E)
        .update({ durum: 'gonderiliyor', updated_at: simdi })
        .eq('kampanya_id', kampanyaId).in('alici', kalan2).eq('durum', 'gonderiliyor').lt('updated_at', bayatOnce.toISOString())
        .select(SATIR)) : [];
      return [...yeni, ...eski, ...bayat];
    },

    async satirSonuc(id, s) {
      const { error } = await d.from(E).update({ durum: s.durum, hata: s.hata ?? null, resend_id: s.resendId ?? null, updated_at: new Date().toISOString() }).eq('id', id);
      if (error) throw new Error(error.message);
    },

    async gunlukGonderilen(gunBasi) {
      const { count, error } = await d.from(E).select('id', { count: 'exact', head: true }).eq('durum', 'gonderildi').gte('updated_at', gunBasi.toISOString());
      if (error) throw new Error(error.message);
      return count || 0;
    },

    async tokenAlici(token) {
      if (!UUID_RE.test(token)) return null;
      const [x] = await oku<{ alici: string }>(d.from(E).select('alici').eq('iptal_token', token).limit(1), []);
      return x?.alici || null;
    },

    async retEkle(alici, kaynak) {
      const e = epostaNormal(alici);
      const { error } = await d.from(R).upsert({ alici: e, kaynak }, { onConflict: 'alici', ignoreDuplicates: true });
      if (error) throw new Error(error.message);
      // Tanıtım onayı da kapanır (Admin → E-posta Listeleri'nde "Pasif" görünür)
      const { error: e2 } = await d.from('email_aboneleri').update({ aktif: false }).eq('tip', 'isletme').eq('email', e);
      if (e2) console.error('pazarlama retEkle email_aboneleri:', e2.message);
    },
  };
}

const KOTA_KODLARI = new Set(['rate_limit_exceeded', 'daily_quota_exceeded', 'monthly_quota_exceeded']);

/** Resend üzerinden tek e-posta. Kota/hız hatası `kota:true`; aynı anahtarla farklı içerik = zaten gönderilmiş. */
export const resendPostaci: Postaci = async p => {
  const r = await sendEmail({ to: p.to, subject: p.subject, html: p.html, replyTo: p.replyTo, headers: p.headers, idempotencyKey: p.idempotencyKey });
  if (r.ok) return { ok: true, id: r.id || null };
  if (r.skipped) return { ok: false, hata: 'E-posta servisi yapılandırılmamış (RESEND_API_KEY yok).', kota: true };
  const kod = r.kod || '';
  return {
    ok: false,
    hata: r.error || kod || 'Gönderilemedi',
    kota: KOTA_KODLARI.has(kod) || /quota|rate limit/i.test(r.error || ''),
    zatenGonderildi: kod === 'invalid_idempotent_request',
  };
};

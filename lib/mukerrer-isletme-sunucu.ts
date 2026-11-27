/**
 * Mükerrer işletme araması — sunucu (service-role). Saf kurallar: lib/mukerrer-isletme.ts.
 *
 * Kullananlar:
 *  - /api/claim (yeni işletme başvurusu): aynı e-postanın tekrarını birleştirir,
 *    zaten yönettiği işletmeyse 409, diğer adayları admin bildirimine yazar.
 *  - /api/admin/claim-action (onay): aday varsa yeni kayıt AÇMADAN 409 döner,
 *    yönetici "mevcut kayda bağla" ya da "yine de yeni kayıt" der.
 *
 * Arama hatası akışı durdurmaz: o kaynak boş sayılır (başvuru yine alınır, admin yine görür).
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { DEMO_KLINIK_ID } from '@/lib/demo';
import { ilikeDeseni, kurumHref } from '@/lib/kurum';
import { basvuruBilgisi } from '@/lib/yeni-isletme';
import { disHekimiBransi } from '@/lib/doktor-branslari';
import { epostaNormal } from '@/lib/sahiplik';
import {
  adaylariSirala, ayniIlMi, isletmeAnahtarlari, isletmeBenzerligi, MUKERRER_ESIK, type MukerrerAday,
} from '@/lib/mukerrer-isletme';

const db = (x: SupabaseClient) => x as any;

export const MUKERRER_TABLO: Record<string, string> = { klinik: 'klinikler', hastane: 'hastaneler', doktor: 'doktorlar', eczane: 'eczaneler' };

/** Başvuru türüne göre bakılacak türler. Diş hekimi "doktor" başvurusu klinikler'e açıldığından ikisine de bakılır. */
function bakilacakTurler(tur: string, brans: string | null): string[] {
  if (tur === 'doktor') return disHekimiBransi(brans) ? ['klinik', 'doktor'] : ['doktor', 'klinik'];
  if (tur === 'klinik') return ['klinik', 'doktor'];
  return MUKERRER_TABLO[tur] ? [tur] : [];
}

function satirAdi(tur: string, r: any): string {
  return tur === 'doktor' ? [r.unvan, r.ad, r.soyad].filter(Boolean).join(' ').trim() : String(r.name || '');
}

function satirHref(tur: string, r: any): string | null {
  if (!r.slug) return null;
  if (tur === 'klinik' || tur === 'hastane') return kurumHref(tur, r);
  return tur === 'doktor' ? `/doktorlar/${r.slug}` : `/eczaneler/${r.slug}`;
}

export interface MukerrerSorgu {
  tur: string;                 // başvurunun entity_type'ı
  ad: string;                  // başvurudaki işletme adı
  il?: string | null;
  brans?: string | null;
  email?: string | null;       // başvuran (kendi işletmesi / kendi tekrarı için)
  haricClaimId?: string | null; // kararı verilen başvurunun kendisi
}

/** Listedeki kayıtlar + kaydı henüz açılmamış başvurular + başvuranın kendi işletmeleri. */
export async function olasiMukerrerler(admin: SupabaseClient, q: MukerrerSorgu): Promise<MukerrerAday[]> {
  const ad = String(q.ad || '').trim();
  const anahtarlar = isletmeAnahtarlari(ad);
  if (!anahtarlar.length) return [];
  const eposta = epostaNormal(q.email);
  // Ön süzgeç: en uzun (en ayırt edici) iki kelime; kesin karar JS'te benzerlikle.
  const sorguKelimeleri = [...anahtarlar].filter(k => k.length >= 3).sort((a, b) => b.length - a.length).slice(0, 2);
  const turler = bakilacakTurler(q.tur, q.brans ?? null);
  const adaylar: MukerrerAday[] = [];

  // 1) Listede kayıtlı işletmeler (aynı il)
  const kayitIstekleri = turler.flatMap(tur => sorguKelimeleri.map(async k => {
    const desen = ilikeDeseni(k);
    let s = db(admin).from(MUKERRER_TABLO[tur]).select('*');
    s = tur === 'doktor' ? s.or(`ad.ilike.${desen},soyad.ilike.${desen}`) : s.ilike('name', desen);
    if (tur === 'klinik') s = s.neq('id', DEMO_KLINIK_ID);
    const { data, error } = await s.limit(60);
    if (error) return;
    for (const r of (data || []) as any[]) {
      const radi = satirAdi(tur, r);
      const benzerlik = isletmeBenzerligi(ad, radi);
      if (benzerlik < MUKERRER_ESIK || !ayniIlMi(q.il, r.il)) continue;
      adaylar.push({
        kaynak: 'kayit', benzerlik, id: String(r.id), tur, ad: radi, il: r.il ?? null, ilce: r.ilce ?? null,
        href: satirHref(tur, r), sahipli: r.claimed === true,
      });
    }
  }));

  // 2) Başvurular: kaydı açılmamış "yeni işletme" başvuruları + başvuranın onaylı erişimleri
  const basvuruIstegi = (async () => {
    const { data, error } = await db(admin).from('claim_requests')
      .select('id,entity_id,entity_type,entity_name,email,role,status,created_at')
      .eq('entity_id', 'new').in('status', ['pending', 'dispute', 'approved'])
      .order('created_at', { ascending: false }).limit(300);
    if (error) return;
    for (const c of (data || []) as any[]) {
      if (q.haricClaimId && String(c.id) === String(q.haricClaimId)) continue;
      const benzerlik = isletmeBenzerligi(ad, c.entity_name);
      if (benzerlik < MUKERRER_ESIK || !ayniIlMi(q.il, basvuruBilgisi(c.role).il)) continue;
      adaylar.push({
        kaynak: 'basvuru', benzerlik, id: String(c.id), tur: c.entity_type, ad: c.entity_name || '',
        il: basvuruBilgisi(c.role).il, email: epostaNormal(c.email) || null, durum: c.status, tarih: c.created_at,
      });
    }
  })();

  const kendiIstegi = (async () => {
    if (!eposta) return;
    const { data, error } = await db(admin).from('claim_requests')
      .select('entity_id,entity_type,entity_name').eq('email', eposta).eq('status', 'approved')
      .neq('entity_id', 'new').limit(50);
    if (error) return;
    for (const c of (data || []) as any[]) {
      const benzerlik = isletmeBenzerligi(ad, c.entity_name);
      if (benzerlik < MUKERRER_ESIK || !MUKERRER_TABLO[c.entity_type]) continue;
      adaylar.push({ kaynak: 'kendi', benzerlik, id: String(c.entity_id), tur: c.entity_type, ad: c.entity_name || '' });
    }
  })();

  await Promise.all([...kayitIstekleri, basvuruIstegi, kendiIstegi]);

  // "kendi" adayına kayıttaki konum/bağlantıyı ekle; aynı işletme "kayit" olarak da geldiyse tekini tut
  const kayitlar = new Map(adaylar.filter(a => a.kaynak === 'kayit').map(a => [a.id, a]));
  const kendiIdler = new Set(adaylar.filter(a => a.kaynak === 'kendi').map(a => a.id));
  const birlesik = adaylar
    .map(a => (a.kaynak === 'kendi' && kayitlar.has(a.id) ? { ...kayitlar.get(a.id)!, kaynak: 'kendi' as const } : a))
    .filter(a => !(a.kaynak === 'kayit' && kendiIdler.has(a.id)));
  return adaylariSirala(birlesik).slice(0, 12);
}

/** Admin e-postası için kısa satırlar (kişisel e-posta yazılmaz). */
export function mukerrerOzetSatirlari(adaylar: MukerrerAday[]): string[] {
  return adaylar.map(a => {
    const konum = [a.ilce, a.il].filter(Boolean).join(', ');
    if (a.kaynak === 'basvuru') return `Başka bir başvuru: ${a.ad}${konum ? ` (${konum})` : ''} — ${a.durum === 'approved' ? 'onaylı, kaydı açılmamış' : 'bekliyor'}`;
    const etiket = a.kaynak === 'kendi' ? 'Başvuranın zaten yönettiği' : 'Listede kayıtlı';
    return `${etiket}: ${a.ad}${konum ? ` (${konum})` : ''} · ${a.id}${a.sahipli ? ' · sahipli' : ''}`;
  });
}

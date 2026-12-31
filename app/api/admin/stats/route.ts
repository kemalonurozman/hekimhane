import { NextResponse, type NextRequest } from 'next/server';
import { isAdminRequest } from '@/lib/admin-auth';
import { createClient } from '@supabase/supabase-js';
import { DEMO_KLINIK_ID } from '@/lib/demo';
import { BOOKING_URUNLER, etiketBul } from '@/lib/booking';

// Her istekte taze sayımlar — istatistikler cache'lenmesin
export const dynamic = 'force-dynamic';
export const revalidate = 0;

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}

type Hareket = { id: string; tur: 'claims' | 'cekim' | 'yorumlar' | 'booking'; baslik: string; alt: string; tarih: string };

const GUN = 86_400_000;

/** Sayım; tablo/kolon yoksa ya da sorgu düşerse null ("0" ile karışmasın). */
async function say(sorgu: PromiseLike<{ count: number | null; error: unknown }>): Promise<number | null> {
  try {
    const { count, error } = await sorgu;
    return error ? null : count ?? 0;
  } catch { return null; }
}

/** Son 30 günün sayıları (önceki 30 günle) ve son hareketler. Deneme işletmesi hariç: örnek
 *  kayıtları her gece yeniden yazıldığı için listeyi hep "yeni" gösterirdi. */
async function hareketler(db: any) {
  const simdi = Date.now();
  const son = new Date(simdi - 30 * GUN).toISOString();
  const once = new Date(simdi - 60 * GUN).toISOString();
  const kaynaklar = [
    { tur: 'cekim',    tablo: 'randevu_talepleri', demosuz: true },
    { tur: 'claims',   tablo: 'claim_requests',    demosuz: false },
    { tur: 'yorumlar', tablo: 'yorumlar',          demosuz: true },
    { tur: 'booking',  tablo: 'booking_bekleme',   demosuz: false },
  ] as const;
  const sec = (k: typeof kaynaklar[number], ...a: any[]) => {
    const q = db.from(k.tablo).select(...a);
    return k.demosuz ? q.neq('entity_id', DEMO_KLINIK_ID) : q;
  };

  const sonuc = await Promise.all(kaynaklar.map(async k => {
    const [simdiki, onceki, liste] = await Promise.all([
      say(sec(k, '*', { count: 'exact', head: true }).gte('created_at', son)),
      say(sec(k, '*', { count: 'exact', head: true }).gte('created_at', once).lt('created_at', son)),
      sec(k, '*').order('created_at', { ascending: false }).limit(8),
    ]);
    if (liste.error) console.error(`admin/stats ${k.tablo}:`, liste.error.message);
    const satirlar: Hareket[] = (liste.data || []).map((r: any) => ({
      id: `${k.tur}-${r.id}`, tur: k.tur, tarih: r.created_at,
      // Hasta adı burada gösterilmez; ayrıntı ilgili sekmede.
      ...(k.tur === 'cekim' ? { baslik: r.entity_name || 'İşletme', alt: 'Randevu talebi' }
        : k.tur === 'claims' ? { baslik: r.entity_name || 'Yeni işletme', alt: `Sahiplenme başvurusu${r.ad_soyad || r.claimant_name ? ` · ${r.ad_soyad || r.claimant_name}` : ''}` }
        : k.tur === 'yorumlar' ? { baslik: r.author || 'Ziyaretçi', alt: `Yorum${r.rating ? ` · ${r.rating} yıldız` : ''}` }
        : { baslik: r.kurum_adi || [r.ad, r.soyad].filter(Boolean).join(' ') || 'Başvuru', alt: `${etiketBul(BOOKING_URUNLER, r.urun || 'booking')} başvurusu` }),
    }));
    return { tur: k.tur, simdiki, onceki, satirlar };
  }));

  return {
    son30: Object.fromEntries(sonuc.map(x => [x.tur, { simdiki: x.simdiki, onceki: x.onceki }])),
    sonHareketler: sonuc.flatMap(x => x.satirlar).filter(x => x.tarih)
      .sort((a, b) => new Date(b.tarih).getTime() - new Date(a.tarih).getTime()).slice(0, 8),
  };
}

export async function GET(request: NextRequest) {
  try {
    if (!(await isAdminRequest(request))) {
      return NextResponse.json({ error: 'Yetkisiz erişim' }, { status: 403 });
    }

    const admin = adminClient();

    const [
      { count: klinikCount },
      { count: hastaneCount },
      { count: doktorCount },
      { count: eczaneCount },
      { count: klinikClaimed },
      { count: hastaneClaimed },
      { count: pendingCount },
      { count: approvedCount },
      { count: rejectedCount },
    ] = await Promise.all([
      admin.from('klinikler').select('*', { count: 'exact', head: true }),
      admin.from('hastaneler').select('*', { count: 'exact', head: true }),
      admin.from('doktorlar').select('*', { count: 'exact', head: true }),
      admin.from('eczaneler').select('*', { count: 'exact', head: true }),
      admin.from('klinikler').select('*', { count: 'exact', head: true }).eq('claimed', true),
      admin.from('hastaneler').select('*', { count: 'exact', head: true }).eq('claimed', true),
      // Bekleyen = yeni başvuru + itiraz (dispute eskiden hiçbir sayaca girmiyordu)
      admin.from('claim_requests').select('*', { count: 'exact', head: true }).in('status', ['pending', 'dispute']),
      admin.from('claim_requests').select('*', { count: 'exact', head: true }).eq('status', 'approved'),
      admin.from('claim_requests').select('*', { count: 'exact', head: true }).eq('status', 'rejected'),
    ]);

    const [randevuPending, bookingPending, hareket] = await Promise.all([
      say(admin.from('randevu_talepleri').select('*', { count: 'exact', head: true }).eq('status', 'yeni')),
      say(admin.from('booking_bekleme').select('*', { count: 'exact', head: true }).eq('durum', 'yeni')),
      hareketler(admin),
    ]);

    return NextResponse.json({
      entities: {
        klinik:  klinikCount  ?? 0,
        hastane: hastaneCount ?? 0,
        doktor:  doktorCount  ?? 0,
        eczane:  eczaneCount  ?? 0,
        klinikClaimed:  klinikClaimed  ?? 0,
        hastaneClaimed: hastaneClaimed ?? 0,
      },
      claims: {
        pending:  pendingCount  ?? 0,
        approved: approvedCount ?? 0,
        rejected: rejectedCount ?? 0,
        total: (pendingCount ?? 0) + (approvedCount ?? 0) + (rejectedCount ?? 0),
      },
      randevuPending: randevuPending ?? 0,
      bookingPending: bookingPending ?? 0,
      ...hareket,
    });
  } catch (err) {
    console.error('admin/stats error:', err);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}

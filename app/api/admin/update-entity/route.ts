import { NextResponse, type NextRequest } from 'next/server';
import { revalidateTag } from 'next/cache';
import { isAdminRequest } from '@/lib/admin-auth';
import { normalizeSpecList } from '@/lib/uzmanlik-data';
import { createClient } from '@supabase/supabase-js';
import { kurumAdiniEsitle, kurumAdlaBul, kurumGetir, kurumKolonuVar } from '@/lib/kurum-sunucu';

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}


const TABLE_MAP: Record<string, string> = {
  klinik:  'klinikler',
  hastane: 'hastaneler',
  doktor:  'doktorlar',
  eczane:  'eczaneler',
};

// claimed burada YOK: sahiplik claim_requests'ten türetilir (lib/sahiplik.ts) ve
// "Sahip" düğmesiyle yönetilir. Düzenleme penceresi eski bir anlık görüntüden
// her kayıtta claimed yazıyor, araya giren onayı geri alabiliyordu.
const ALLOWED_FIELDS: Record<string, string[]> = {
  klinik:  ['name','type','il','ilce','adres','tel','website','maps_url','specs','online','acil','logo','cover','photos','photo360','tour360url','premium'],
  hastane: ['name','type','il','ilce','adres','tel','website','maps_url','docs','beds','founded','logo','cover','photos','photo360','tour360url','premium'],
  doktor:  ['ad','soyad','spec','il','ilce','clinic_name','kurum_id','tel','fee','bio','okul','sigorta','tags','unvan','online','photo','photos','photo360','tour360url','verified','premium'],
  eczane:  ['name','pharmacist','il','ilce','address','tel','nobetci','chamber','cover','photos','photo360','tour360url','premium'],
};

export async function POST(request: NextRequest) {
  try {
    if (!(await isAdminRequest(request))) {
      return NextResponse.json({ error: 'Yetkisiz erişim' }, { status: 403 });
    }

    const { entityType, entityId, fields } = await request.json();
    if (!entityType || !entityId || !fields) {
      return NextResponse.json({ error: 'Eksik parametre' }, { status: 400 });
    }

    const table   = TABLE_MAP[entityType];
    const allowed = ALLOWED_FIELDS[entityType] || [];
    if (!table) return NextResponse.json({ error: 'Geçersiz tür' }, { status: 400 });

    const safeFields: Record<string, unknown> = {};
    for (const key of allowed) {
      if (key in fields) safeFields[key] = fields[key];
    }
    if ('specs' in safeFields) safeFields.specs = normalizeSpecList(safeFields.specs);
    safeFields['updated_at'] = new Date().toISOString();

    if (Object.keys(safeFields).length <= 1) {
      return NextResponse.json({ error: 'Güncellenecek alan yok' }, { status: 400 });
    }

    const admin = adminClient();

    // Hekimin kurumu (lib/kurum.ts): "Kurum kimliği" (h7 / k1270) verilmişse o kurum;
    // yoksa yazılan ad tek bir kuruma birebir tutuyorsa (gerekirse aynı ilde) ona bağlanır,
    // tutmuyorsa ad düz metin kalır ve hiçbir kadroya girmez. Migration öncesi eski davranış.
    let kurumUyari: string | null = null;
    if (entityType === 'doktor' && ('clinic_name' in safeFields || 'kurum_id' in safeFields) && await kurumKolonuVar(admin)) {
      const kid = String(safeFields.kurum_id ?? '').trim();
      const ad = String(safeFields.clinic_name ?? '').trim();
      delete safeFields.kurum_id;
      if (kid) {
        const kurum = await kurumGetir(admin, kid.startsWith('h') ? 'hastane' : 'klinik', kid);
        if (!kurum) return NextResponse.json({ error: `"${kid}" kimlikli hastane/klinik bulunamadı.` }, { status: 400 });
        Object.assign(safeFields, { clinic_name: kurum.ad, kurum_tipi: kurum.tip, kurum_id: kurum.id });
      } else if (ad) {
        const kurum = await kurumAdlaBul(admin, ad, String(safeFields.il ?? '') || null);
        if (kurum) Object.assign(safeFields, { clinic_name: kurum.ad, kurum_tipi: kurum.tip, kurum_id: kurum.id });
        else {
          Object.assign(safeFields, { clinic_name: ad, kurum_tipi: null, kurum_id: null });
          kurumUyari = 'Kurum adı tek bir kayıtlı kurumla eşleşmedi; hekim hiçbir kadroda görünmez. Kurum kimliğini (h… / k…) yazarak bağlayabilirsiniz.';
        }
      } else Object.assign(safeFields, { clinic_name: null, kurum_tipi: null, kurum_id: null });
    } else delete safeFields.kurum_id;

    let { error } = await admin.from(table).update(safeFields).eq('id', entityId);
    // Tabloda updated_at kolonu yoksa (ör. eczaneler) o alan olmadan tekrar dene —
    // yoksa o türün hiçbir kaydı düzenlenemiyordu.
    if (error && /updated_at/.test(error.message)) {
      delete safeFields['updated_at'];
      ({ error } = await admin.from(table).update(safeFields).eq('id', entityId));
    }
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Kurum yeniden adlandırıldıysa bağlı hekimlerin görünen adı da değişir
    if ((entityType === 'hastane' || entityType === 'klinik') && typeof safeFields.name === 'string') {
      await kurumAdiniEsitle(admin, entityType, String(entityId), String(safeFields.name).trim());
    }

    // Ad / il / ilçe değişmiş olabilir → liste sayaçları ve eczane indeksi tazelensin
    try { revalidateTag('facets'); } catch { /* build dışı */ }
    return NextResponse.json({ success: true, ...(kurumUyari ? { uyari: kurumUyari } : {}) });
  } catch (err) {
    console.error('admin/update-entity error:', err);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}

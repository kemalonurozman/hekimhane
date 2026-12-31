import { puanGuncelle } from '@/lib/profil-puani-sunucu';
import { demoMu } from '@/lib/demo';
import { profilDegisti as ozveloProfilDegisti } from '@/lib/ozvelo/senkron';
import { createServerClient } from '@supabase/ssr';
import { panelOturum } from '@/lib/panel-oturum';
import { yasakIfade } from '@/lib/uyum';
import { sosyalAlanlariDuzelt } from '@/lib/sosyal-link';
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { revalidatePath, revalidateTag } from 'next/cache';
import { epostaListesi, epostaListesiYaz, RANDEVU_EMAIL_MAX_PRO } from '@/lib/randevu-email';
import { yetkiliEntityIdleri } from '@/lib/erisim';
import { normalizeSpecList } from '@/lib/uzmanlik-data';
import { kurumAlaniKarari } from '@/lib/kurum';
import { kurumGetir, kurumKolonuVar } from '@/lib/kurum-sunucu';

// Deneme profilinde panelden değişebilen alanlar (bkz. lib/demo.ts)
const DEMO_DUZENLENEBILIR = new Set(['specs','yabanci_diller','bio','okul','uzmanlik_kurum','deneyim_baslangic','deneyimler','sertifikalar','online','acil','calisma_saatleri','acik_24_saat','randevu_aktif','randevu_slot_dk','randevu_bloke']);

// Service role client — RLS'yi bypass eder, sadece server-side
function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

// Cookie-tabanlı session client — kullanıcıyı doğrular
function sessionClient(request: NextRequest) {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) { return request.cookies.get(name)?.value; },
        set() {},
        remove() {},
      },
    }
  );
}

export async function POST(request: NextRequest) {
  try {
    // 1. Kullanıcı oturumunu doğrula
    const session = await panelOturum(request);
    if (!session) {
      return NextResponse.json({ error: 'Giriş yapılmamış' }, { status: 401 });
    }

    const body = await request.json();
    const { entityType, entityId, fields } = body;

    if (!entityType || !entityId || !fields) {
      return NextResponse.json({ error: 'Eksik parametre' }, { status: 400 });
    }

    // 2. Kullanıcının bu işletme için onaylı claim'i olduğunu doğrula
    const admin = adminClient();
    const { data: claim } = await admin
      .from('claim_requests')
      .select('id')
      .eq('email', session.user.email!)
      .eq('entity_id', entityId)
      .eq('entity_type', entityType)
      .eq('status', 'approved')
      .single();

    // Asistan: yalnız 'randevu_ekle' yetkisiyle ve yalnız takvim kapalı saatlerini
    // (randevu_bloke) yazabilir — profil, fiyat, iletişim vb. asla.
    // Not: yukarıdaki .single() aynı işletmeye iki onaylı satırı olan (ör. admin
    // atamasıyla ikinci kayıt) sahipte null döner; önce tam erişim ayrıca aranır
    // ki gerçek sahip yanlışlıkla asistan kısıtına düşmesin.
    let asistanAlanlari: string[] | null = null;
    if (!claim) {
      const tam = await yetkiliEntityIdleri(admin, session.user.email!);
      if (!tam.includes(String(entityId))) {
        const asistan = await yetkiliEntityIdleri(admin, session.user.email!, ['randevu_ekle']);
        if (!asistan.includes(String(entityId))) {
          return NextResponse.json({ error: 'Bu işletmeyi düzenleme yetkiniz yok' }, { status: 403 });
        }
        asistanAlanlari = ['randevu_bloke'];
      }
    }

    // 3. İzin verilen alanları filtrele (güvenlik için whitelist)
    const TABLE_MAP: Record<string, string> = {
      klinik:  'klinikler',
      hastane: 'hastaneler',
      doktor:  'doktorlar',
      eczane:  'eczaneler',
    };

    const ALLOWED_FIELDS: Record<string, string[]> = {
      klinik:  ['name','sorumlu_hekim','type','il','ilce','adres','tel','whatsapp','website','website2','maps_url','specs','yabanci_diller','bio','okul','uzmanlik_kurum','deneyim_baslangic','deneyimler','sertifikalar','online','acil','logo','cover','photos','photo360','tour360url','video_url','instagram_url','facebook_url','linkedin_url','calisma_saatleri','acik_24_saat','randevu_email','randevu_aktif','randevu_slot_dk','randevu_bloke','lat','lng'],
      hastane: ['name','sorumlu_hekim','type','il','ilce','adres','tel','whatsapp','website','website2','maps_url','specs','yabanci_diller','docs','beds','founded','logo','cover','photos','photo360','tour360url','video_url','instagram_url','facebook_url','linkedin_url','calisma_saatleri','acik_24_saat','randevu_email','randevu_aktif','randevu_slot_dk','randevu_bloke','lat','lng'],
      doktor:  ['ad','soyad','spec','il','ilce','clinic_name','kurum_tipi','kurum_id','tel','email','contact_hidden','whatsapp','website','website2','bio','okul','uzmanlik_kurum','deneyim_baslangic','deneyimler','sertifikalar','yabanci_diller','sigorta','tags','conditions','unvan','online','photo','photos','photo360','tour360url','video_url','instagram_url','facebook_url','linkedin_url','calisma_saatleri','acik_24_saat','randevu_email','randevu_aktif','randevu_slot_dk','randevu_bloke','lat','lng'],
      eczane:  ['name','pharmacist','il','ilce','address','tel','whatsapp','chamber','yabanci_diller','logo','photos','photo360','tour360url','video_url','instagram_url','facebook_url','linkedin_url','calisma_saatleri','acik_24_saat','randevu_email','randevu_aktif','randevu_slot_dk','randevu_bloke','lat','lng'],
    };

    const table   = TABLE_MAP[entityType];
    const allowed = ALLOWED_FIELDS[entityType] || [];

    if (!table) {
      return NextResponse.json({ error: 'Geçersiz işletme türü' }, { status: 400 });
    }

    // Sadece izin verilen alanları al (asistan için liste ayrıca daraltılır)
    const safeFields: Record<string, unknown> = {};
    for (const key of allowed) {
      if (asistanAlanlari && !asistanAlanlari.includes(key)) continue;
      if (key in fields) safeFields[key] = fields[key];
    }
    // Deneme profili (lib/demo.ts): ad, iletişim, bağlantılar ve görsel adresleri
    // değiştirilemez — profil gerçek bir hekim/klinik gibi gösterilmesin, dış
    // bağlantı/görsel eklenemesin. Gerisi serbest; her gece sıfırlanır.
    if (demoMu(entityId)) {
      for (const k of Object.keys(safeFields)) if (!DEMO_DUZENLENEBILIR.has(k)) delete safeFields[k];
    }
    // Tanıtım Yönetmeliği: serbest metinlerde ücret/indirim/kampanya/"en iyi"/garanti/önce-sonra
    // ifadeleri yayınlanamaz (uyum belgesi md.16). Eşleşme varsa kayıt reddedilir; hangi ifade
    // olduğu söylenir. Bu alanlar panelden ayrıca editör kontrolüne de düşer (cekim_talepleri).
    // Çalıştığı kurum (lib/kurum.ts): hekim kurumu LİSTEDEN seçer → sunucu kurumu doğrular,
    // görünen adı kurumun resmî adından yazar. Serbest metin bu yoldan değişmez (listede
    // olmayan kurum /api/panel/kurum-talebi ile yöneticiye gider). Migration öncesi eski davranış.
    let serbestKurumAdi = false;
    if (entityType === 'doktor') {
      const karar = kurumAlaniKarari(safeFields, await kurumKolonuVar(admin));
      delete safeFields.clinic_name; delete safeFields.kurum_tipi; delete safeFields.kurum_id;
      if (karar.tur === 'eski') { safeFields.clinic_name = karar.clinic_name; serbestKurumAdi = true; }
      else if (karar.tur === 'temizle') Object.assign(safeFields, { clinic_name: null, kurum_tipi: null, kurum_id: null });
      else if (karar.tur === 'bagla') {
        const kurum = await kurumGetir(admin, karar.tip, karar.id);
        if (!kurum) return NextResponse.json({ error: 'Seçtiğiniz kurum bulunamadı. Çalıştığınız kurumu listeden yeniden seçin.' }, { status: 400 });
        Object.assign(safeFields, { clinic_name: kurum.ad, kurum_tipi: kurum.tip, kurum_id: kurum.id });
      }
    }
    for (const alan of (serbestKurumAdi ? ['bio', 'name', 'clinic_name'] : ['bio', 'name']) as ('bio' | 'name' | 'clinic_name')[]) {
      const sorun = alan in safeFields ? yasakIfade(safeFields[alan]) : null;
      if (sorun) {
        return NextResponse.json({ error: `Profil metninde ${sorun} ifadesi yayınlanamaz (Sağlık Hizmetlerinde Tanıtım ve Bilgilendirme Yönetmeliği). Lütfen bu ifadeyi kaldırıp tekrar kaydedin.` }, { status: 400 });
      }
    }
    // Uzmanlık etiketleri kanonik yazımla saklanır (serbest yazım varyantları → hazır liste)
    if ('specs' in safeFields) safeFields.specs = normalizeSpecList(safeFields.specs);
    // text[] kolonları: panel "Kabul Edilen Sigortalar" kutusu düz metin ("SGK, Özel Sigorta")
    // gönderiyor → PostgREST "malformed array literal" verip AYNI kayıttaki telefon/klinik
    // değişikliğini de düşürüyordu. Metin gelirse virgülle bölünür; boş → [] (null değil:
    // tags null olursa /doktorlar'daki not-cs filtreleri satırı listeden düşürür).
    for (const k of ['sigorta', 'conditions', 'tags']) {
      if (!(k in safeFields)) continue;
      const v = safeFields[k];
      if (typeof v === 'string') safeFields[k] = v.split(/[,;\n]/).map(x => x.trim()).filter(Boolean);
      else if (v == null) safeFields[k] = [];
    }

    // "Baktığınız hastalıklar": temiz metin, tekrarsız, en fazla 30 konu (anahtar kelime doldurmayı önler)
    if (Array.isArray(safeFields.conditions)) {
      const goruldu = new Set<string>();
      safeFields.conditions = (safeFields.conditions as unknown[])
        .map(x => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, 80))
        .filter(x => { const k = x.toLocaleLowerCase('tr-TR'); if (!x || goruldu.has(k)) return false; goruldu.add(k); return true; })
        .slice(0, 30);
    }

    // Pro'ya kilitli alanlar — panel bunları zaten devre dışı gösterir ama
    // API doğrudan çağrılırsa da yazılamamalı. Premium değilse sessizce
    // düşürülür (form tüm formData'yı gönderdiği için hata dönmek her
    // kaydı bozar); mevcut değerler DB'de olduğu gibi kalır.
    const PRO_FIELDS = ['website', 'website2', 'instagram_url', 'facebook_url', 'linkedin_url',
      'randevu_aktif', 'randevu_slot_dk', 'randevu_bloke'];
    if (PRO_FIELDS.some(k => k in safeFields)) {
      const { data: entRow } = await (admin as any).from(table).select('premium').eq('id', entityId).maybeSingle();
      if (entRow?.premium !== true) {
        for (const k of PRO_FIELDS) delete safeFields[k];
      }
    }
    // Sosyal medya: "@hesap" ya da "instagram.com/hesap" → tam adres (lib/sosyal-link.ts)
    const linkHatasi = sosyalAlanlariDuzelt(safeFields, entityType);
    if (linkHatasi) return NextResponse.json({ error: linkHatasi }, { status: 400 });
    // Randevu bildirim adresleri: Pro'da en fazla 2, ücretsizde 1 (virgülle saklanır).
    // Hata DÖNÜLMEZ, sessizce normalize edilir: profil formu her kayıtta mevcut
    // değeri de gönderiyor; Pro'su biten işletmenin iki adresi yüzünden her
    // profil kaydı bozulmasın. Panel kendi doğrulamasını ayrıca yapar.
    if ('randevu_email' in safeFields) {
      const { data: pr } = await (admin as any).from(table).select('premium').eq('id', entityId).maybeSingle();
      const sinir = pr?.premium === true ? RANDEVU_EMAIL_MAX_PRO : 1;
      safeFields.randevu_email = epostaListesiYaz(epostaListesi(safeFields.randevu_email).slice(0, sinir));
    }

    // eczaneler tablosunda updated_at kolonu yok
    if (entityType !== 'eczane') safeFields['updated_at'] = new Date().toISOString();

    if (Object.keys(safeFields).length <= 1) {
      return NextResponse.json({ error: 'Güncellenecek alan bulunamadı' }, { status: 400 });
    }

    // 4. Güncelle
    const { error } = await (admin as any).from(table).update(safeFields).eq('id', entityId);
    if (error) {
      // Kolon yoksa daha anlaşılır hata mesajı döndür
      const missingCol = error.message?.match(/column "([^"]+)"/)?.[1];
      const msg = missingCol
        ? `"${missingCol}" kolonu veritabanında yok. Admin → Sistem & DB → SQL migration'ı çalıştırın.`
        : error.message;
      return NextResponse.json({ error: msg }, { status: 500 });
    }

    // 4b. Profil puanını yeniden hesapla (liste sırası buna bakar). Best-effort.
    await puanGuncelle(admin, entityType, String(entityId));

    // 4c. Yapay zekâ asistanı etkinse değişiklikleri Ozvelo'ya gönder. Best-effort, en çok ~4 sn;
    //     başarısız gönderim kuyruğa düşer, cron ve panel yeniden dener.
    await ozveloProfilDegisti(admin, entityType, String(entityId));

    // 5. Next.js cache temizle — liste ve profil sayfaları güncel veri göstersin
    const pathMap: Record<string, string> = {
      klinik:  '/klinikler',
      hastane: '/hastaneler',
      doktor:  '/doktorlar',
      eczane:  '/eczaneler',
    };
    const basePath = pathMap[entityType];
    if (basePath) {
      revalidatePath(basePath, 'layout');  // liste sayfası
      revalidatePath('/', 'layout');       // ana sayfa stats
    }
    revalidateTag('facets');   // filtre sayaçları (1s önbellek) düzenlemeden sonra tazelensin

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('update-entity error:', err);
    return NextResponse.json({ error: 'Sunucu hatası' }, { status: 500 });
  }
}

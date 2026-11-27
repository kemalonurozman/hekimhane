// ─────────────────────────────────────────────────────────────────
//  Admin → Pazarlama: gönderim motoru. Yalnız iki arayüze konuşur — PazarlamaDepo (Supabase uygulaması
//  lib/pazarlama-depo.ts) ve Postaci (Resend) — böylece `node --test` bellek içi sahte depoyla sınar.
//  Sunucu importu KOYMA (sahte depo testleri bu dosyayı doğrudan yükler).
//
//  Güvenceler:
//    · Alıcı adresi hiçbir zaman istemciden alınmaz: claim id'den, her parçada yeniden çözülür ve
//      uygunluk (sahiplik, ret, onay, şablon koşulu) yeniden kontrol edilir.
//    · Kampanya konu/metni kayıttan okunur; parçalar metin taşımaz (gönderim yarıda değişemez).
//    · Çifte gönderim: satirAyir aynı kampanyada aynı alıcıyı yalnız bir çağrıya verir; Resend'e
//      kişi başı idempotency anahtarı gider (pz-<kampanya>-<alıcı>). Kampanyalar arası: bu şablon için
//      başka gönderimde sırada olan kişi yeni kampanyaya girmez; yarışta önce açılan kampanya kazanır
//      (baskaKampanyaEngeli). Bilerek yeniden gönderim (eski gönderimden SONRA açılan kampanya) serbest.
//    · Kalıcı atlanan (e-posta istemiyor, onay yok, başka kampanyada) satır 'atlandi' olur: devam listesinden düşer.
//    · Günlük sınır İstanbul gününe göre; kota hatasında parça durur, kalanlar 'hata' olur ve yeniden denenir.
//    · Migration yoksa (tablolar kurulmamış) gerçek gönderim kapalı, deneme açık.
// ─────────────────────────────────────────────────────────────────
import type { PazarlamaTur, SablonKod } from './pazarlama-sablonlari';
import { sablonBul, metniDogrula, epostaOlustur, PAZARLAMA_SINIR } from './pazarlama-sablonlari';
import type { Alici, HamVeri } from './pazarlama-alicilar';
import { aliciListesi, epostaNormal } from './pazarlama-alicilar';

export interface Kampanya { id: string; sablon: SablonKod; tur: PazarlamaTur; konu: string; metin: string; created_at: string }
export interface KampanyaOzeti extends Kampanya { gonderildi: number; hata: number; bekleyen: number; atlandi: number }
/**
 * bekliyor = kampanya açılırken seçildi, henüz denenmedi (sekme kapansa da "Kalanlara devam et" bulur);
 * atlandi = kalıcı olarak gönderilmeyecek (e-posta istemiyor, onay yok, başka kampanyada) — devam listesinde yok.
 */
export type SatirDurum = 'bekliyor' | 'gonderiliyor' | 'gonderildi' | 'hata' | 'atlandi';
export interface GonderimSatiri {
  id: string; kampanya_id: string; alici: string; claim_id: string; sablon: string;
  durum: SatirDurum; hata: string | null; iptal_token: string; updated_at: string;
}
export type RetKaynak = 'baglanti' | 'tek_tik' | 'yonetici';

export interface PazarlamaDepo {
  hamVeri(): Promise<HamVeri>;
  kampanyaEkle(k: Omit<Kampanya, 'id' | 'created_at'>): Promise<Kampanya>;
  kampanya(id: string): Promise<Kampanya | null>;
  /** Son kampanyalar, yeniden eskiye (sayımlar motorda hamVeri().gonderimler'den yapılır) */
  kampanyalar(): Promise<Kampanya[]>;
  /** Seçilen her alıcı için 'bekliyor' satırı ekler (varsa dokunmaz). */
  satirlariHazirla(kampanyaId: string, alicilar: { alici: string; claimId: string; sablon: string }[]): Promise<void>;
  /** Kampanyanın tüm satırları (claim id → alıcı adresi çözümü için) */
  kampanyaSatirlari(kampanyaId: string): Promise<{ claim_id: string | null; alici: string; durum: SatirDurum }[]>;
  /** 'bekliyor' / 'hata' satırlarını kalıcı olarak 'atlandi' yapar */
  satirlariKapat(kampanyaId: string, alicilar: string[], neden: string): Promise<void>;
  /** Kampanyada henüz 'gonderildi' ya da 'atlandi' olmayan satırların claim id'leri */
  kalanClaimler(kampanyaId: string): Promise<string[]>;
  /**
   * Her alıcı için: satır yoksa 'gonderiliyor' ekler; 'bekliyor', 'hata' ya da `updated_at < bayatOnce` olan
   * 'gonderiliyor' satırını yeniden 'gonderiliyor' yapar. 'gonderildi' ya da taze 'gonderiliyor' olanı
   * DÖNDÜRMEZ. Dönen = bu çağrının sahip olduğu satırlar.
   */
  satirAyir(kampanyaId: string, alicilar: { alici: string; claimId: string; sablon: string }[], bayatOnce: Date): Promise<GonderimSatiri[]>;
  satirSonuc(id: string, s: { durum: 'gonderildi' | 'hata'; hata?: string | null; resendId?: string | null }): Promise<void>;
  /** gunBasi'ndan bu yana 'gonderildi' olan pazarlama e-postası sayısı (tüm kampanyalar) */
  gunlukGonderilen(gunBasi: Date): Promise<number>;
  tokenAlici(token: string): Promise<string | null>;
  retEkle(alici: string, kaynak: RetKaynak): Promise<void>;
  migrationVar(): Promise<boolean>;
}

export interface PostaGirdisi {
  to: string; subject: string; html: string; replyTo: string;
  headers: Record<string, string>; idempotencyKey?: string;
}
export type PostaSonucu =
  | { ok: true; id: string | null }
  | { ok: false; hata: string; kota: boolean; zatenGonderildi?: boolean };
export type Postaci = (p: PostaGirdisi) => Promise<PostaSonucu>;

type Hata = { ok: false; durum: number; mesaj: string };

export const PARCA_BAYAT_DK = 10;
/** Resend varsayılan hız sınırı saniyede 2 istek ve randevu bildirimleriyle ortak: pazarlama yarısından azını kullanır */
export const ARALIK_MS = 1200;
const ISTANBUL_MS = 3 * 3_600_000;   // Türkiye 2016'dan beri sabit UTC+3
const GUN_MS = 86_400_000;
const MIGRATION_MESAJI = 'Pazarlama tabloları yok: supabase/migrations/2026-11-24_pazarlama.sql dosyasını Supabase SQL Editor\'da çalıştırın. O zamana kadar yalnız "Kendime deneme gönder" çalışır.';

/** İstanbul takvim gününün başlangıcı (UTC olarak). */
export function istanbulGunBasi(simdi: Date): Date {
  return new Date(Math.floor((simdi.getTime() + ISTANBUL_MS) / GUN_MS) * GUN_MS - ISTANBUL_MS);
}

export const iptalAdresi = (site: string, token: string) => `${site}/api/eposta-iptal?t=${encodeURIComponent(token)}`;

/**
 * İsteğe bağlı tabloda yalnız "tablo gerçekten yok" hatası boş sayılır. Şema önbelleği yenilenirken (PGRST002),
 * kolon hatası ya da ağ hatası boş SAYILMAZ: ret listesi boş okunup e-posta istemeyene gönderim yapılmasın.
 */
export function tabloGercektenYok(e: { code?: string; message?: string } | null | undefined): boolean {
  if (!e) return false;
  if (e.code === '42P01' || e.code === 'PGRST205') return true;
  return !e.code && /relation "[^"]+" does not exist|Could not find the table/i.test(e.message || '');
}

const ms = (s: string) => Date.parse(s) || 0;

/**
 * Bu kişi bu şablon için başka bir kampanyada mı? Önce açılmış bir kampanyada sırada (bekliyor/gönderiliyor/hata)
 * ya da bu kampanya açıldıktan SONRA başka kampanyadan gönderilmişse → engel. Bu kampanyadan önce gönderilmiş
 * olması engel değildir (yönetici bilerek yeniden seçmiş).
 */
function baskaKampanyaEngeli(h: HamVeri, k: Kampanya, alici: string): boolean {
  const acilis = ms(k.created_at);
  return h.gonderimler.some(r => r.sablon === k.sablon && r.kampanya_id !== k.id && epostaNormal(r.alici) === alici && (
    (r.durum === 'gonderildi' && ms(r.updated_at) >= acilis) ||
    ((r.durum === 'bekliyor' || r.durum === 'gonderiliyor' || r.durum === 'hata') && ms(r.kampanya_tarihi) < acilis)));
}

export async function pazarlamaDurumu(depo: PazarlamaDepo, kod: SablonKod, g: { simdi: Date; sinir: number }) {
  const migration = await depo.migrationVar();
  const h = await depo.hamVeri();
  const alicilar = aliciListesi(h, kod);
  const kampanyalar: KampanyaOzeti[] = migration ? (await depo.kampanyalar()).map(k => {
    const s = h.gonderimler.filter(x => x.kampanya_id === k.id);
    const say = (...d: string[]) => s.filter(x => d.includes(x.durum)).length;
    return { ...k, gonderildi: say('gonderildi'), hata: say('hata'), bekleyen: say('bekliyor', 'gonderiliyor'), atlandi: say('atlandi') };
  }) : [];
  const gunlukKalan = migration ? Math.max(0, g.sinir - await depo.gunlukGonderilen(istanbulGunBasi(g.simdi))) : g.sinir;
  return { alicilar, kampanyalar, migration, gunlukKalan };
}

function girdiKontrol(sablonKod: string, konu: string, metin: string): Hata | { ok: true; sablon: NonNullable<ReturnType<typeof sablonBul>> } {
  const sablon = sablonBul(sablonKod);
  if (!sablon) return { ok: false, durum: 400, mesaj: 'Geçersiz şablon.' };
  const h = metniDogrula(konu, metin);
  if (h) return { ok: false, durum: 400, mesaj: h };
  return { ok: true, sablon };
}

export async function denemeGonder(
  depo: PazarlamaDepo, postaci: Postaci,
  g: { sablon: string; konu: string; metin: string; claimId: string; adminEmail: string; site: string },
): Promise<{ ok: true; mesaj: string } | Hata> {
  const k = girdiKontrol(g.sablon, g.konu, g.metin);
  if (!k.ok) return k;
  const a = aliciListesi(await depo.hamVeri(), k.sablon.kod).find(x => x.claimId === g.claimId);
  if (!a) return { ok: false, durum: 404, mesaj: 'Önizlenen kişi bu şablonun listesinde yok.' };
  const e = epostaOlustur({ sablon: k.sablon, konu: g.konu, metin: g.metin, iptalUrl: iptalAdresi(g.site, 'deneme') }, a.degerler);
  const not = `<div style="max-width:520px;margin:16px auto 0;padding:10px 12px;background:#FFF7E6;border:1px solid #F5D48A;border-radius:8px;font-family:sans-serif;font-size:12.5px;color:#7A4B00;line-height:1.5;">DENEME — bu e-posta yalnız size gönderildi. Gerçek alıcı: <strong>${a.email.replace(/[<>&"]/g, '')}</strong>. Alttaki iptal bağlantısı denemede çalışmaz.</div>`;
  const r = await postaci({
    to: g.adminEmail, subject: `[Deneme] ${e.konu}`, replyTo: g.adminEmail, headers: {},
    html: e.html.replace(/<body([^>]*)>/, `<body$1>${not}`),
  });
  if (!r.ok) return { ok: false, durum: 502, mesaj: `Deneme e-postası gönderilemedi: ${r.hata}` };
  return { ok: true, mesaj: `Deneme e-postası ${g.adminEmail} adresine gönderildi.` };
}

/**
 * Onaydan sonra: kampanyayı ve seçilen (hâlâ uygun) her alıcı için 'bekliyor' satırını kaydeder.
 * İstemci dönen claimIdler'i parça parça gönderir; yarıda kalırsa kampanyaKalanlari kalanları verir.
 */
export async function kampanyaAc(
  depo: PazarlamaDepo, g: { sablon: string; konu: string; metin: string; claimIdler: string[] },
): Promise<{ ok: true; kampanyaId: string; claimIdler: string[]; atlandi: { claimId: string; neden: string }[] } | Hata> {
  if (!await depo.migrationVar()) return { ok: false, durum: 503, mesaj: MIGRATION_MESAJI };
  const k = girdiKontrol(g.sablon, g.konu, g.metin);
  if (!k.ok) return k;
  const harita = new Map(aliciListesi(await depo.hamVeri(), k.sablon.kod).map(a => [a.claimId, a] as const));
  const uygun: Alici[] = [], atlandi: { claimId: string; neden: string }[] = [];
  for (const id of Array.from(new Set((g.claimIdler || []).map(String)))) {
    const a = harita.get(id);
    if (a?.secilebilir && a.bekleyenGonderim) atlandi.push({ claimId: id, neden: 'Bu konuda başka bir gönderimde sırada bekliyor; o gönderimi "Kalanlara devam et" ile sürdürün.' });
    else if (a?.secilebilir) uygun.push(a);
    else atlandi.push({ claimId: id, neden: a?.neden || 'Artık listede değil.' });
  }
  if (!uygun.length) return { ok: false, durum: 400, mesaj: 'Seçilenler arasında bu e-postayı alabilecek kimse yok.' };
  const x = await depo.kampanyaEkle({
    sablon: k.sablon.kod, tur: k.sablon.tur,
    konu: String(g.konu).replace(/\s+/g, ' ').trim(),
    metin: String(g.metin).replace(/\r\n?/g, '\n').trim(),
  });
  await depo.satirlariHazirla(x.id, uygun.map(a => ({ alici: a.email, claimId: a.claimId, sablon: k.sablon.kod })));
  return { ok: true, kampanyaId: x.id, claimIdler: uygun.map(a => a.claimId), atlandi };
}

/** "Kalanlara devam et": kampanyada henüz gönderilmemiş alıcılar. */
export async function kampanyaKalanlari(depo: PazarlamaDepo, kampanyaId: string): Promise<{ ok: true; claimIdler: string[] } | Hata> {
  if (!await depo.migrationVar()) return { ok: false, durum: 503, mesaj: MIGRATION_MESAJI };
  if (!await depo.kampanya(String(kampanyaId))) return { ok: false, durum: 404, mesaj: 'Kampanya bulunamadı.' };
  return { ok: true, claimIdler: Array.from(new Set((await depo.kalanClaimler(String(kampanyaId))).filter(Boolean))) };
}

export interface ParcaSonucu {
  ok: true;
  gonderildi: number;
  atlandi: { claimId: string; neden: string }[];
  hatalar: { claimId: string; hata: string }[];
  durdu: null | 'gunluk_sinir' | 'kota';
}

export async function parcaGonder(
  depo: PazarlamaDepo, postaci: Postaci,
  g: { kampanyaId: string; claimIdler: string[]; simdi: Date; sinir: number; adminEmail: string; site: string; bekle?: (ms: number) => Promise<void> },
): Promise<ParcaSonucu | Hata> {
  if (!await depo.migrationVar()) return { ok: false, durum: 503, mesaj: MIGRATION_MESAJI };
  const idler = Array.from(new Set((g.claimIdler || []).map(String)));
  if (idler.length > PAZARLAMA_SINIR.parca) return { ok: false, durum: 400, mesaj: `Bir parçada en fazla ${PAZARLAMA_SINIR.parca} kişi olabilir.` };
  const k = await depo.kampanya(String(g.kampanyaId));
  if (!k) return { ok: false, durum: 404, mesaj: 'Kampanya bulunamadı.' };
  const sablon = sablonBul(k.sablon);
  if (!sablon) return { ok: false, durum: 400, mesaj: 'Kampanyanın şablonu artık yok.' };
  const bekle = g.bekle || ((ms: number) => new Promise<void>(r => setTimeout(r, ms)));

  const sonuc: ParcaSonucu = { ok: true, gonderildi: 0, atlandi: [], hatalar: [], durdu: null };
  const h = await depo.hamVeri();
  const liste = aliciListesi(h, k.sablon);
  const claimden = new Map(liste.map(a => [a.claimId, a] as const));
  const adresten = new Map(liste.map(a => [a.email, a] as const));
  // Kampanya satırındaki adres önce: kişinin "en eksik profili" sonradan değişse de aynı kişi bulunur
  const satirAdresi = new Map((await depo.kampanyaSatirlari(k.id)).filter(r => r.claim_id).map(r => [String(r.claim_id), epostaNormal(r.alici)] as const));
  const kapat: { alici: string; neden: string }[] = [];
  let uygun: Alici[] = [];
  for (const id of idler) {
    const adres = satirAdresi.get(id);
    const a = (adres && adresten.get(adres)) || claimden.get(id);
    const atla = (neden: string, kalici: boolean) => {
      sonuc.atlandi.push({ claimId: id, neden });
      const al = a?.email || adres;
      if (kalici && al) kapat.push({ alici: al, neden });
    };
    if (!a) atla('Artık listede değil (sahiplik, e-posta tercihi ya da şablon koşulu değişti).', true);
    else if (!a.secilebilir) atla(a.neden || 'Seçilemez.', true);
    else if (baskaKampanyaEngeli(h, k, a.email)) atla('Bu kişi bu konuda başka bir gönderimde; iki kez gitmesin diye atlandı.', true);
    else uygun.push(a);
  }
  for (const n of Array.from(new Set(kapat.map(x => x.neden)))) {
    await depo.satirlariKapat(k.id, kapat.filter(x => x.neden === n).map(x => x.alici), n);
  }

  // Günlük sınır (İstanbul günü)
  const kalan = g.sinir - await depo.gunlukGonderilen(istanbulGunBasi(g.simdi));
  if (uygun.length > Math.max(0, kalan)) {
    for (const a of uygun.slice(Math.max(0, kalan))) sonuc.atlandi.push({ claimId: a.claimId, neden: 'Günlük gönderim sınırı doldu; yarın "Kalanlara devam et" ile gider.' });
    uygun = uygun.slice(0, Math.max(0, kalan));
    sonuc.durdu = 'gunluk_sinir';
  }
  if (!uygun.length) return sonuc;

  const sahip = await depo.satirAyir(k.id, uygun.map(a => ({ alici: a.email, claimId: a.claimId, sablon: k.sablon })), new Date(g.simdi.getTime() - PARCA_BAYAT_DK * 60_000));
  const satirlar = new Map(sahip.map(s => [epostaNormal(s.alici), s] as const));
  const gidecek = uygun.filter(a => satirlar.has(a.email));
  for (const a of uygun) if (!satirlar.has(a.email)) sonuc.atlandi.push({ claimId: a.claimId, neden: 'Bu kampanyada zaten gönderildi ya da şu an gönderiliyor.' });

  for (let i = 0; i < gidecek.length; i++) {
    const a = gidecek[i], s = satirlar.get(a.email)!;
    const iptalUrl = iptalAdresi(g.site, s.iptal_token);
    const e = epostaOlustur({ sablon, konu: k.konu, metin: k.metin, iptalUrl }, a.degerler);
    const r = await postaci({
      to: a.email, subject: e.konu, html: e.html, replyTo: g.adminEmail,
      headers: { 'List-Unsubscribe': `<${iptalUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      idempotencyKey: `pz-${k.id}-${a.email}`,
    });
    if (r.ok || r.zatenGonderildi) {
      await depo.satirSonuc(s.id, { durum: 'gonderildi', resendId: r.ok ? r.id : null, hata: r.ok ? null : 'Resend: bu anahtarla daha önce kabul edilmişti' });
      sonuc.gonderildi++;
    } else {
      await depo.satirSonuc(s.id, { durum: 'hata', hata: r.hata });
      sonuc.hatalar.push({ claimId: a.claimId, hata: r.hata });
      if (r.kota) {
        for (const b of gidecek.slice(i + 1)) await depo.satirSonuc(satirlar.get(b.email)!.id, { durum: 'hata', hata: 'Gönderilmedi (kota doldu).' });
        sonuc.durdu = 'kota';
        break;
      }
    }
    if (i < gidecek.length - 1) await bekle(ARALIK_MS);
  }
  return sonuc;
}

const TOKEN_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Abonelikten çıkma: token → alıcı → pazarlama_ret (+ işletme abone satırları pasif). */
export async function abonelikIptal(depo: PazarlamaDepo, token: string, kaynak: 'baglanti' | 'tek_tik'): Promise<{ ok: boolean; alici: string | null }> {
  if (!TOKEN_RE.test(String(token || ''))) return { ok: false, alici: null };
  const alici = await depo.tokenAlici(String(token));
  if (!alici) return { ok: false, alici: null };
  await depo.retEkle(epostaNormal(alici), kaynak);
  return { ok: true, alici: epostaNormal(alici) };
}

/** Yönetici işareti: bu adres bu bölümden e-posta istemiyor (yanıtla ret bildirenler için). */
export async function retIsaretle(depo: PazarlamaDepo, email: string): Promise<{ ok: true; mesaj: string } | Hata> {
  const e = epostaNormal(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return { ok: false, durum: 400, mesaj: 'Geçerli bir e-posta adresi gerekli.' };
  await depo.retEkle(e, 'yonetici');
  return { ok: true, mesaj: `İşaretlendi: ${e} bu bölümden e-posta almayacak.` };
}

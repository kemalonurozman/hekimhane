import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  parcaGonder, kampanyaAc, kampanyaKalanlari, denemeGonder, abonelikIptal, pazarlamaDurumu, retIsaretle, istanbulGunBasi,
  tabloGercektenYok, ARALIK_MS,
} from '../lib/pazarlama.ts';
import { aliciListesi } from '../lib/pazarlama-alicilar.ts';

const SIMDI = new Date('2026-11-24T10:00:00Z');
const ADMIN = 'admin@ornek.com';
const SITE = 'https://s';

const claim = (i, o = {}) => ({
  id: `c${i}`, email: `kisi${i}@ornek.com`, claimant_name: `Kişi ${i}`, role: 'Hekim', entity_type: 'klinik',
  entity_id: `k${i}`, entity_name: `Klinik ${i}`, created_at: '2026-11-01T10:00:00Z', ...o,
});
const onayli = (email) => ({ email, tip: 'isletme', kaynak: 'sahiplenme', aktif: true, created_at: '2026-11-02T10:00:00Z' });

function ham() {
  const c = [1, 2, 3, 4, 5].map(i => claim(i));
  return {
    claimler: c,
    aboneler: [onayli(c[0].email), onayli(c[1].email), onayli(c[2].email)],   // c4 onaysız
    retler: [c[4].email],                                                     // c5 ret
    profiller: {}, ozveloBagli: [], bookingAdresleri: [], gonderimler: [], proKalan: 5,
  };
}

// Artan zaman damgası: kampanya ve satır sırası gerçek veritabanındaki gibi karşılaştırılabilsin
let saat = Date.now();
const zaman = () => new Date(++saat).toISOString();

function sahteDepo(h, o = {}) {
  const kampanyalar = new Map(), satirlar = [], retler = [];
  let n = 0;
  return {
    satirlar, retler, migration: o.migration ?? true, gunluk: o.gunluk ?? 0, sonGunBasi: null,
    async migrationVar() { return this.migration; },
    async hamVeri() {
      return {
        ...h, retler: [...h.retler, ...retler.map(r => r.alici)],
        gonderimler: satirlar.map(s => ({ alici: s.alici, sablon: s.sablon, kampanya_id: s.kampanya_id, durum: s.durum, updated_at: s.updated_at, kampanya_tarihi: kampanyalar.get(s.kampanya_id).created_at })),
      };
    },
    async kampanyaEkle(k) { const x = { ...k, id: randomUUID(), created_at: zaman() }; kampanyalar.set(x.id, x); return x; },
    async kampanya(id) { return kampanyalar.get(id) || null; },
    async kampanyalar() { return [...kampanyalar.values()].reverse(); },
    async kampanyaSatirlari(kid) { return satirlar.filter(x => x.kampanya_id === kid).map(x => ({ claim_id: x.claim_id, alici: x.alici, durum: x.durum })); },
    async satirlariKapat(kid, alicilar, neden) {
      for (const x of satirlar) if (x.kampanya_id === kid && alicilar.includes(x.alici) && (x.durum === 'bekliyor' || x.durum === 'hata')) Object.assign(x, { durum: 'atlandi', hata: neden, updated_at: zaman() });
    },
    async satirlariHazirla(kid, liste) {
      for (const a of liste) if (!satirlar.some(x => x.kampanya_id === kid && x.alici === a.alici))
        satirlar.push({ id: `s${++n}`, kampanya_id: kid, alici: a.alici, claim_id: a.claimId, sablon: a.sablon, durum: 'bekliyor', hata: null, iptal_token: randomUUID(), updated_at: zaman() });
    },
    async kalanClaimler(kid) { return satirlar.filter(x => x.kampanya_id === kid && x.durum !== 'gonderildi' && x.durum !== 'atlandi').map(x => x.claim_id); },
    async satirAyir(kid, liste, bayatOnce) {
      await Promise.resolve();
      const sahip = [], simdi = zaman();
      for (const a of liste) {
        const s = satirlar.find(x => x.kampanya_id === kid && x.alici === a.alici);
        if (!s) {
          const y = { id: `s${++n}`, kampanya_id: kid, alici: a.alici, claim_id: a.claimId, sablon: a.sablon, durum: 'gonderiliyor', hata: null, iptal_token: randomUUID(), updated_at: simdi };
          satirlar.push(y); sahip.push({ ...y });
        } else if (s.durum === 'bekliyor' || s.durum === 'hata' || (s.durum === 'gonderiliyor' && Date.parse(s.updated_at) < bayatOnce.getTime())) {
          s.durum = 'gonderiliyor'; s.updated_at = simdi; sahip.push({ ...s });
        }
      }
      return sahip;
    },
    async satirSonuc(id, r) { Object.assign(satirlar.find(x => x.id === id), { durum: r.durum, hata: r.hata ?? null, updated_at: zaman() }); },
    async gunlukGonderilen(gunBasi) { this.sonGunBasi = gunBasi; return this.gunluk + satirlar.filter(x => x.durum === 'gonderildi').length; },
    async tokenAlici(t) { return satirlar.find(x => x.iptal_token === t)?.alici ?? null; },
    async retEkle(alici, kaynak) { retler.push({ alici, kaynak }); },
  };
}

function sahtePostaci(davranis = () => ({ ok: true, id: 'r1' })) {
  const cagrilar = [];
  const f = async (p) => { cagrilar.push(p); return davranis(p, cagrilar.length); };
  f.cagrilar = cagrilar;
  return f;
}

const hizli = { simdi: SIMDI, sinir: 60, adminEmail: ADMIN, site: SITE, bekle: async () => {} };

async function kampanya(d, sablon = 'asistan', claimIdler = ['c1', 'c2', 'c3', 'c4', 'c5']) {
  const r = await kampanyaAc(d, { sablon, konu: 'Konu {ad}', metin: 'Merhaba {ad},\n\n{profil} için uzun bir metin.', claimIdler });
  assert.equal(r.ok, true, r.mesaj);
  return r.kampanyaId;
}

test('parça: sunucu uygunluğu yeniden kontrol eder', async () => {
  const d = sahteDepo(ham()), p = sahtePostaci();
  const id = await kampanya(d);
  const r = await parcaGonder(d, p, { ...hizli, kampanyaId: id, claimIdler: ['c1', 'c4', 'c5', 'yok'] });
  assert.equal(r.ok, true);
  assert.equal(r.gonderildi, 1);
  assert.deepEqual(r.atlandi.map(a => a.claimId).sort(), ['c4', 'c5', 'yok']);
  assert.equal(p.cagrilar.length, 1);
  assert.equal(r.durdu, null);
});

test('parça: alıcı adresi depodan, istemciden değil', async () => {
  const h = ham();
  h.claimler[0].email = ' Kisi1@Ornek.com ';
  const d = sahteDepo(h), p = sahtePostaci();
  await parcaGonder(d, p, { ...hizli, kampanyaId: await kampanya(d), claimIdler: ['c1'] });
  assert.equal(p.cagrilar[0].to, 'kisi1@ornek.com');
  assert.equal(p.cagrilar[0].subject, 'Konu Kişi 1');
});

test('eşzamanlı iki parça', async () => {
  const d = sahteDepo(ham()), p = sahtePostaci();
  const g = { ...hizli, kampanyaId: await kampanya(d), claimIdler: ['c1', 'c2', 'c3'] };
  const [a, b] = await Promise.all([parcaGonder(d, p, g), parcaGonder(d, p, g)]);
  assert.equal(p.cagrilar.length, 3);
  assert.equal(a.gonderildi + b.gonderildi, 3);
});

test('tekrar çağrı ikinci e-posta göndermez', async () => {
  const d = sahteDepo(ham()), p = sahtePostaci();
  const g = { ...hizli, kampanyaId: await kampanya(d), claimIdler: ['c1', 'c2', 'c3'] };
  await parcaGonder(d, p, g);
  const r = await parcaGonder(d, p, g);
  assert.equal(p.cagrilar.length, 3);
  assert.equal(r.gonderildi, 0);
  assert.equal(r.atlandi.length, 3);
});

test('kota hatası durdurur, kalanlar hata olur ve sonra yeniden denenir', async () => {
  const d = sahteDepo(ham());
  const p = sahtePostaci((_, i) => i === 2 ? { ok: false, hata: 'daily quota exceeded', kota: true } : { ok: true, id: `r${i}` });
  const g = { ...hizli, kampanyaId: await kampanya(d), claimIdler: ['c1', 'c2', 'c3'] };
  const r = await parcaGonder(d, p, g);
  assert.equal(r.durdu, 'kota');
  assert.equal(r.gonderildi, 1);
  assert.equal(p.cagrilar.length, 2);
  assert.deepEqual(d.satirlar.map(s => s.durum), ['gonderildi', 'hata', 'hata']);
  const p2 = sahtePostaci();
  const r2 = await parcaGonder(d, p2, g);
  assert.equal(r2.gonderildi, 2);
  assert.deepEqual(p2.cagrilar.map(c => c.to), ['kisi2@ornek.com', 'kisi3@ornek.com']);
  assert.equal(p2.cagrilar[0].idempotencyKey, p.cagrilar[1].idempotencyKey);
  assert.equal(p2.cagrilar[0].idempotencyKey, `pz-${g.kampanyaId}-kisi2@ornek.com`);
});

test('idempotency çakışması zaten gönderilmiş sayılır', async () => {
  const d = sahteDepo(ham()), p = sahtePostaci(() => ({ ok: false, hata: 'idempotency conflict', kota: false, zatenGonderildi: true }));
  const r = await parcaGonder(d, p, { ...hizli, kampanyaId: await kampanya(d), claimIdler: ['c1'] });
  assert.equal(r.gonderildi, 1);
  assert.equal(d.satirlar[0].durum, 'gonderildi');
});

test('bayat gonderiliyor yeniden alınır, taze alınmaz', async () => {
  const d = sahteDepo(ham()), p = sahtePostaci();
  const g = { ...hizli, kampanyaId: await kampanya(d), claimIdler: ['c1', 'c2'] };
  Object.assign(d.satirlar.find(x => x.claim_id === 'c1'), { durum: 'gonderiliyor', updated_at: new Date(Date.now() - 11 * 60000).toISOString() });
  Object.assign(d.satirlar.find(x => x.claim_id === 'c2'), { durum: 'gonderiliyor', updated_at: new Date(Date.now() - 2 * 60000).toISOString() });
  const r = await parcaGonder(d, p, { ...g, simdi: new Date() });
  assert.deepEqual(p.cagrilar.map(c => c.to), ['kisi1@ornek.com']);
  assert.deepEqual(r.atlandi.map(a => a.claimId), ['c2']);
});

test('günlük sınır İstanbul gününe göre', async () => {
  assert.equal(istanbulGunBasi(new Date('2026-11-24T21:30:00Z')).toISOString(), '2026-11-24T21:00:00.000Z');
  assert.equal(istanbulGunBasi(new Date('2026-11-24T20:59:00Z')).toISOString(), '2026-11-23T21:00:00.000Z');
  const d = sahteDepo(ham(), { gunluk: 1 }), p = sahtePostaci();
  const r = await parcaGonder(d, p, { ...hizli, sinir: 2, kampanyaId: await kampanya(d), claimIdler: ['c1', 'c2', 'c3'] });
  assert.equal(r.gonderildi, 1);
  assert.equal(r.durdu, 'gunluk_sinir');
  assert.deepEqual(r.atlandi.map(a => a.claimId), ['c2', 'c3']);
  assert.equal(d.sonGunBasi.toISOString(), '2026-11-23T21:00:00.000Z');
  assert.deepEqual(d.satirlar.map(x => x.durum), ['gonderildi', 'bekliyor', 'bekliyor']);
});

test('başlıklar ve iptal bağlantısı', async () => {
  const d = sahteDepo(ham()), p = sahtePostaci();
  await parcaGonder(d, p, { ...hizli, kampanyaId: await kampanya(d), claimIdler: ['c1'] });
  const t = d.satirlar.find(x => x.claim_id === 'c1').iptal_token, url = `${SITE}/api/eposta-iptal?t=${t}`;
  assert.equal(p.cagrilar[0].headers['List-Unsubscribe'], `<${url}>`);
  assert.equal(p.cagrilar[0].headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click');
  assert.ok(p.cagrilar[0].html.includes(url));
  assert.equal(p.cagrilar[0].replyTo, ADMIN);
});

test('kampanya metni kayıttan gelir; bilinmeyen alan kampanyayı açmaz', async () => {
  const d = sahteDepo(ham()), p = sahtePostaci();
  const id = await kampanya(d);
  await parcaGonder(d, p, { ...hizli, kampanyaId: id, claimIdler: ['c1'], metin: 'SALDIRI {ad}' });
  assert.ok(p.cagrilar[0].html.includes('Klinik 1 için uzun bir metin.'));
  assert.ok(!p.cagrilar[0].html.includes('SALDIRI'));
  const k = await kampanyaAc(d, { sablon: 'asistan', konu: 'Konu', metin: 'Merhaba {isim}, uzun metin.', claimIdler: ['c1'] });
  assert.equal(k.ok, false);
  assert.equal(k.durum, 400);
  assert.equal(k.mesaj, 'Bilinmeyen alan: {isim}');
  const y = await kampanyaAc(d, { sablon: 'cekim', konu: 'Konu', metin: 'Merhaba {ad}, uzun metin.', claimIdler: ['c1'] });
  assert.equal(y.durum, 400);
  const z = await parcaGonder(d, p, { ...hizli, kampanyaId: 'yok', claimIdler: ['c1'] });
  assert.equal(z.durum, 404);
  const fazla = await parcaGonder(d, p, { ...hizli, kampanyaId: id, claimIdler: Array.from({ length: 11 }, (_, i) => `c${i}`) });
  assert.equal(fazla.durum, 400);
});

test('deneme yalnız admine, kayıtsız', async () => {
  const d = sahteDepo(ham()), p = sahtePostaci();
  const r = await denemeGonder(d, p, { sablon: 'asistan', konu: 'Konu {ad}', metin: 'Merhaba {ad}, uzun bir metin.', claimId: 'c4', adminEmail: ADMIN, site: SITE });
  assert.equal(r.ok, true);
  assert.equal(p.cagrilar.length, 1);
  assert.equal(p.cagrilar[0].to, ADMIN);
  assert.equal(p.cagrilar[0].subject, '[Deneme] Konu Kişi 4');
  assert.ok(p.cagrilar[0].html.includes('kisi4@ornek.com'));
  assert.equal(d.satirlar.length, 0);
  const yok = await denemeGonder(d, p, { sablon: 'asistan', konu: 'Konu', metin: 'Merhaba {ad}, uzun bir metin.', claimId: 'c5', adminEmail: ADMIN, site: SITE });
  assert.equal(yok.durum, 404);
});

test('abonelik iptali', async () => {
  const d = sahteDepo(ham()), p = sahtePostaci();
  await parcaGonder(d, p, { ...hizli, kampanyaId: await kampanya(d, 'halhatir', ['c1']), claimIdler: ['c1'] });
  const t = d.satirlar[0].iptal_token;
  assert.deepEqual(await abonelikIptal(d, t, 'tek_tik'), { ok: true, alici: 'kisi1@ornek.com' });
  assert.deepEqual(d.retler, [{ alici: 'kisi1@ornek.com', kaynak: 'tek_tik' }]);
  assert.equal(aliciListesi(await d.hamVeri(), 'halhatir').some(a => a.claimId === 'c1'), false);
  assert.deepEqual(await abonelikIptal(d, randomUUID(), 'baglanti'), { ok: false, alici: null });
  assert.deepEqual(await abonelikIptal(d, "x' or 1=1", 'baglanti'), { ok: false, alici: null });
});

test('yönetici "e-posta istemiyor" işareti', async () => {
  const d = sahteDepo(ham());
  assert.equal((await retIsaretle(d, ' Kisi2@ornek.com')).ok, true);
  assert.deepEqual(d.retler, [{ alici: 'kisi2@ornek.com', kaynak: 'yonetici' }]);
  assert.equal((await retIsaretle(d, 'adres')).ok, false);
});

test('migration yoksa gerçek gönderim kapalı, deneme açık', async () => {
  const d = sahteDepo(ham(), { migration: false }), p = sahtePostaci();
  const k = await kampanyaAc(d, { sablon: 'asistan', konu: 'Konu', metin: 'Merhaba {ad}, uzun metin.', claimIdler: ['c1'] });
  assert.equal(k.durum, 503);
  const r = await denemeGonder(d, p, { sablon: 'asistan', konu: 'Konu', metin: 'Merhaba {ad}, uzun metin.', claimId: 'c1', adminEmail: ADMIN, site: SITE });
  assert.equal(r.ok, true);
  const s = await pazarlamaDurumu(d, 'asistan', { simdi: SIMDI, sinir: 60 });
  assert.equal(s.migration, false);
  assert.deepEqual(s.kampanyalar, []);
});

test('durum: günlük kalan ve liste', async () => {
  const d = sahteDepo(ham(), { gunluk: 58 });
  const s = await pazarlamaDurumu(d, 'asistan', { simdi: SIMDI, sinir: 60 });
  assert.equal(s.gunlukKalan, 2);
  assert.deepEqual(s.alicilar.map(a => a.claimId), ['c1', 'c2', 'c3', 'c4']);
  assert.equal(s.migration, true);
});

test('kampanya seçilenleri baştan kaydeder, kalanlar döner', async () => {
  const d = sahteDepo(ham()), p = sahtePostaci();
  const r = await kampanyaAc(d, { sablon: 'asistan', konu: 'Konu {ad}', metin: 'Merhaba {ad}, uzun bir metin.', claimIdler: ['c1', 'c2', 'c3', 'c4', 'c5', 'yok'] });
  assert.equal(r.ok, true);
  assert.deepEqual(r.claimIdler, ['c1', 'c2', 'c3']);
  assert.deepEqual(r.atlandi.map(a => a.claimId).sort(), ['c4', 'c5', 'yok']);
  assert.deepEqual(d.satirlar.map(x => [x.claim_id, x.durum]), [['c1', 'bekliyor'], ['c2', 'bekliyor'], ['c3', 'bekliyor']]);
  await parcaGonder(d, p, { ...hizli, kampanyaId: r.kampanyaId, claimIdler: ['c1'] });
  assert.deepEqual(await kampanyaKalanlari(d, r.kampanyaId), { ok: true, claimIdler: ['c2', 'c3'] });
  const ozet = (await pazarlamaDurumu(d, 'asistan', { simdi: SIMDI, sinir: 60 })).kampanyalar[0];
  assert.deepEqual([ozet.gonderildi, ozet.hata, ozet.bekleyen], [1, 0, 2]);
  const bos = await kampanyaAc(d, { sablon: 'asistan', konu: 'Konu', metin: 'Merhaba {ad}, uzun metin.', claimIdler: ['c4'] });
  assert.equal(bos.ok, false);
  assert.equal(bos.durum, 400);
  assert.equal((await kampanyaKalanlari(d, 'yok')).durum, 404);
});

test('ikinci kampanya ilkinde bekleyenleri almaz', async () => {
  const d = sahteDepo(ham());
  await kampanya(d, 'halhatir', ['c1', 'c2']);
  const b = await kampanyaAc(d, { sablon: 'halhatir', konu: 'Konu {ad}', metin: 'Merhaba {ad}, uzun bir metin.', claimIdler: ['c1', 'c2'] });
  assert.equal(b.ok, false);
  assert.equal(b.durum, 400);
  const c = await kampanyaAc(d, { sablon: 'halhatir', konu: 'Konu {ad}', metin: 'Merhaba {ad}, uzun bir metin.', claimIdler: ['c1', 'c3'] });
  assert.deepEqual(c.claimIdler, ['c3']);
  assert.match(c.atlandi[0].neden, /başka bir gönderimde/i);
  const s = await pazarlamaDurumu(d, 'halhatir', { simdi: SIMDI, sinir: 60 });
  assert.deepEqual(s.alicilar.filter(a => a.varsayilanSecili).map(a => a.claimId), ['c4']);
});

test('yarış: önce açılan kampanya kazanır, sonrakinin satırı kapanır', async () => {
  const d = sahteDepo(ham()), p = sahtePostaci();
  const a = await kampanya(d, 'halhatir', ['c1']);
  const b = await d.kampanyaEkle({ sablon: 'halhatir', tur: 'hizmet', konu: 'Konu', metin: 'Merhaba {ad}, uzun bir metin.' });
  await d.satirlariHazirla(b.id, [{ alici: 'kisi1@ornek.com', claimId: 'c1', sablon: 'halhatir' }]);
  const rb = await parcaGonder(d, p, { ...hizli, kampanyaId: b.id, claimIdler: ['c1'] });
  assert.equal(rb.gonderildi, 0);
  assert.deepEqual(rb.atlandi.map(x => x.claimId), ['c1']);
  assert.equal(p.cagrilar.length, 0);
  assert.equal(d.satirlar.find(x => x.kampanya_id === b.id).durum, 'atlandi');
  assert.deepEqual(await kampanyaKalanlari(d, b.id), { ok: true, claimIdler: [] });
  const ra = await parcaGonder(d, p, { ...hizli, kampanyaId: a, claimIdler: ['c1'] });
  assert.equal(ra.gonderildi, 1);
});

test('önce gönderen kampanya varsa sonraki göndermez', async () => {
  const d = sahteDepo(ham()), p = sahtePostaci();
  const a = await kampanya(d, 'halhatir', ['c1']);
  const b = await d.kampanyaEkle({ sablon: 'halhatir', tur: 'hizmet', konu: 'Konu', metin: 'Merhaba {ad}, uzun bir metin.' });
  await d.satirlariHazirla(b.id, [{ alici: 'kisi1@ornek.com', claimId: 'c1', sablon: 'halhatir' }]);
  await parcaGonder(d, p, { ...hizli, kampanyaId: a, claimIdler: ['c1'] });
  const rb = await parcaGonder(d, p, { ...hizli, kampanyaId: b.id, claimIdler: ['c1'] });
  assert.equal(rb.gonderildi, 0);
  assert.equal(p.cagrilar.length, 1);
});

test('bilerek yeniden gönderim: eski gönderimden sonra açılan kampanya gönderir', async () => {
  const d = sahteDepo(ham()), p = sahtePostaci();
  const a = await kampanya(d, 'halhatir', ['c1']);
  await parcaGonder(d, p, { ...hizli, kampanyaId: a, claimIdler: ['c1'] });
  const b = await kampanyaAc(d, { sablon: 'halhatir', konu: 'Konu {ad}', metin: 'Merhaba {ad}, uzun bir metin.', claimIdler: ['c1'] });
  assert.equal(b.ok, true);
  const rb = await parcaGonder(d, p, { ...hizli, kampanyaId: b.kampanyaId, claimIdler: ['c1'] });
  assert.equal(rb.gonderildi, 1);
  assert.equal(p.cagrilar.length, 2);
});

test('sonradan e-posta istemeyen kişinin bekleyen satırı kapanır', async () => {
  const d = sahteDepo(ham()), p = sahtePostaci();
  const a = await kampanya(d, 'halhatir', ['c1', 'c2']);
  await d.retEkle('kisi2@ornek.com', 'baglanti');
  const r = await parcaGonder(d, p, { ...hizli, kampanyaId: a, claimIdler: ['c1', 'c2'] });
  assert.equal(r.gonderildi, 1);
  assert.equal(d.satirlar.find(x => x.alici === 'kisi2@ornek.com').durum, 'atlandi');
  assert.deepEqual(await kampanyaKalanlari(d, a), { ok: true, claimIdler: [] });
  const oz = (await pazarlamaDurumu(d, 'halhatir', { simdi: SIMDI, sinir: 60 })).kampanyalar[0];
  assert.deepEqual([oz.gonderildi, oz.bekleyen, oz.atlandi], [1, 0, 1]);
});

test('profili değişen kişi kampanyadaki adresinden bulunur', async () => {
  const h = ham(), d = sahteDepo(h), p = sahtePostaci();
  const a = await kampanya(d, 'halhatir', ['c1']);
  h.claimler.push(claim(6, { email: 'kisi1@ornek.com' }));
  h.profiller = { 'klinik:k1': { puan: 90, eksikKalemler: [], yanitsizYorum: 0, hekimKart: false, premium: false }, 'klinik:k6': { puan: 10, eksikKalemler: [], yanitsizYorum: 0, hekimKart: false, premium: false } };
  const r = await parcaGonder(d, p, { ...hizli, kampanyaId: a, claimIdler: ['c1'] });
  assert.equal(r.gonderildi, 1);
  assert.equal(p.cagrilar[0].to, 'kisi1@ornek.com');
});

test('gönderimler arası bekleme Resend hızını randevu e-postalarıyla paylaşır', async () => {
  assert.ok(ARALIK_MS >= 1200);
  const d = sahteDepo(ham()), p = sahtePostaci(), beklemeler = [];
  await parcaGonder(d, p, { ...hizli, bekle: async (ms) => { beklemeler.push(ms); }, kampanyaId: await kampanya(d), claimIdler: ['c1', 'c2', 'c3'] });
  assert.deepEqual(beklemeler, [ARALIK_MS, ARALIK_MS]);
});

test('tablo yok sayımı yalnız gerçek eksik tablo hatasında', () => {
  assert.equal(tabloGercektenYok({ code: '42P01', message: 'relation "x" does not exist' }), true);
  assert.equal(tabloGercektenYok({ code: 'PGRST205', message: "Could not find the table 'public.x' in the schema cache" }), true);
  assert.equal(tabloGercektenYok({ code: 'PGRST002', message: 'Could not query the database for the schema cache. Retrying.' }), false);
  assert.equal(tabloGercektenYok({ code: '42703', message: 'column x.y does not exist' }), false);
  assert.equal(tabloGercektenYok({ message: 'fetch failed' }), false);
  assert.equal(tabloGercektenYok(null), false);
});

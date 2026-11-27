import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aliciListesi, onayVar, epostaNormal, ONAY_BASLANGIC, ucretsizDuzeltilebilir } from '../lib/pazarlama-alicilar.ts';

let n = 0;
const claim = (o = {}) => ({
  id: `c${++n}`, email: `kisi${n}@ornek.com`, claimant_name: 'Ayşe Kaya', role: 'Hekim', entity_type: 'klinik',
  entity_id: `k${n}`, entity_name: 'Kaya Diş Kliniği', created_at: '2026-11-01T10:00:00Z', ...o,
});
const onayli = (email) => ({ email, tip: 'isletme', kaynak: 'sahiplenme', aktif: true, created_at: '2026-11-02T10:00:00Z' });
const ham = (o = {}) => ({
  claimler: [], aboneler: [], retler: [], profiller: {}, ozveloBagli: [], bookingAdresleri: [],
  gonderimler: [], proKalan: null, ...o,
});
const profil = (o = {}) => ({ puan: 70, eksikKalemler: [{ anahtar: 'galeri', baslik: 'Fotoğraf galerisi', kayip: 15 }], yanitsizYorum: 0, hekimKart: false, premium: false, ...o });
const gonderim = (alici, o = {}) => ({ alici, sablon: 'halhatir', kampanya_id: 'A', durum: 'gonderildi', updated_at: '2026-11-12T09:00:00Z', kampanya_tarihi: '2026-11-12T08:00:00Z', ...o });

test('yönetici satırı listede yok', () => {
  const a = claim({ role: '[yönetici] elle atandı' }), b = claim();
  const l = aliciListesi(ham({ claimler: [a, b] }), 'halhatir');
  assert.deepEqual(l.map(x => x.claimId), [b.id]);
});

test('adres normalizasyonu', () => {
  assert.equal(epostaNormal('  Ali@X.com '), 'ali@x.com');
  const a = claim({ email: 'Ali@X.com ' });
  const l = aliciListesi(ham({ claimler: [a], aboneler: [{ ...onayli('ali@x.com') }] }), 'asistan');
  assert.equal(l.length, 1);
  assert.equal(l[0].email, 'ali@x.com');
  assert.equal(l[0].onay, true);
  assert.equal(aliciListesi(ham({ claimler: [a], retler: ['ALI@x.com'] }), 'halhatir').length, 0);
});

test('onay kuralı', () => {
  const r = (o) => [{ email: 'a@x', tip: 'isletme', kaynak: 'sahiplenme', aktif: true, ...o }];
  assert.equal(ONAY_BASLANGIC, '2026-10-27T00:00:00+03:00');
  assert.equal(onayVar(r({ created_at: '2026-10-26T20:00:00Z' }), 'a@x'), false);
  assert.equal(onayVar(r({ created_at: '2026-10-26T21:00:00Z' }), 'a@x'), true);
  assert.equal(onayVar(r({ kaynak: 'booking', created_at: '2026-10-24T09:00:00Z' }), 'a@x'), true);
  assert.equal(onayVar(r({ kaynak: 'giris', created_at: '2026-09-01T00:00:00Z' }), 'a@x'), false);
  assert.equal(onayVar(r({ tip: 'hasta', kaynak: 'booking', created_at: '2026-11-01T00:00:00Z' }), 'a@x'), false);
  assert.equal(onayVar(r({ kaynak: 'booking', aktif: false, created_at: '2026-11-01T00:00:00Z' }), 'a@x'), false);
  assert.equal(onayVar(r({ created_at: '2026-11-01T00:00:00Z' }), 'A@X '), true);
});

test('tanıtımda onaysız seçilemez, hizmette seçilir', () => {
  const a = claim();
  const t = aliciListesi(ham({ claimler: [a] }), 'asistan');
  assert.equal(t[0].secilebilir, false);
  assert.equal(t[0].varsayilanSecili, false);
  assert.equal(t[0].neden, 'E-posta onayı yok');
  const h = aliciListesi(ham({ claimler: [a] }), 'halhatir');
  assert.equal(h[0].secilebilir, true);
  assert.equal(h[0].varsayilanSecili, true);
  assert.equal(h[0].neden, null);
});

test('bir kişiye bir satır, en eksik profil', () => {
  const a = claim({ email: 'x@y.com', entity_id: 'k80', entity_name: 'Seksen' });
  const b = claim({ email: 'x@y.com', entity_id: 'k40', entity_name: 'Kırk' });
  const prof = { 'klinik:k80': profil({ puan: 80 }), 'klinik:k40': profil({ puan: 40 }) };
  const l = aliciListesi(ham({ claimler: [a, b], profiller: prof }), 'halhatir');
  assert.equal(l.length, 1);
  assert.equal(l[0].degerler.profil, 'Kırk');
  const c = claim({ email: 'z@y.com', entity_id: 'e1', created_at: '2026-11-01T00:00:00Z', entity_name: 'Eski' });
  const e = claim({ email: 'z@y.com', entity_id: 'e2', created_at: '2026-11-05T00:00:00Z', entity_name: 'Yeni' });
  const p2 = { 'klinik:e1': profil({ puan: 50 }), 'klinik:e2': profil({ puan: 50 }) };
  assert.equal(aliciListesi(ham({ claimler: [c, e], profiller: p2 }), 'halhatir')[0].degerler.profil, 'Yeni');
});

test('deneme profili hiç yok', () => {
  assert.equal(aliciListesi(ham({ claimler: [claim({ entity_id: 'kdeneme1' })] }), 'halhatir').length, 0);
});

test('şablon koşulları', () => {
  const a = claim();
  const key = `klinik:${a.entity_id}`;
  const p = (o) => ({ [key]: profil(o) });
  const on = [onayli(a.email)];
  assert.equal(aliciListesi(ham({ claimler: [a], profiller: p({ yanitsizYorum: 0 }) }), 'yorumlar').length, 0);
  assert.equal(aliciListesi(ham({ claimler: [a], profiller: p({ yanitsizYorum: 2 }) }), 'yorumlar')[0].degerler.yanitsizYorum, 2);
  assert.equal(aliciListesi(ham({ claimler: [a], profiller: p({ hekimKart: true }) }), 'ucretsiz').length, 0);
  assert.equal(aliciListesi(ham({ claimler: [a], profiller: p({ premium: true }), aboneler: on }), 'pro').length, 0);
  assert.equal(aliciListesi(ham({ claimler: [a], ozveloBagli: [key], aboneler: on }), 'asistan').length, 0);
  assert.equal(aliciListesi(ham({ claimler: [a], bookingAdresleri: [a.email.toUpperCase()], aboneler: on }), 'asistan').length, 0);
  assert.equal(aliciListesi(ham({ claimler: [a], aboneler: on }), 'asistan').length, 1);
});

test('koşulu tutan profil seçilir', () => {
  const a = claim({ email: 'q@y.com', entity_id: 'm1', entity_name: 'Kartlı' });
  const b = claim({ email: 'q@y.com', entity_id: 'm2', entity_name: 'Kartsız' });
  const prof = { 'klinik:m1': profil({ puan: 10, hekimKart: true }), 'klinik:m2': profil({ puan: 90 }) };
  assert.equal(aliciListesi(ham({ claimler: [a, b], profiller: prof }), 'ucretsiz')[0].degerler.profil, 'Kartsız');
});

test('önceki gönderim işaretsiz gelir', () => {
  const a = claim();
  const once = [gonderim(a.email)];
  const l = aliciListesi(ham({ claimler: [a], gonderimler: once }), 'halhatir');
  assert.equal(l[0].secilebilir, true);
  assert.equal(l[0].varsayilanSecili, false);
  assert.equal(l[0].oncekiTarih, '2026-11-12T09:00:00Z');
  assert.equal(aliciListesi(ham({ claimler: [a], gonderimler: once }), 'yorumlar').length, 0);
  const u = aliciListesi(ham({ claimler: [a], gonderimler: once, profiller: { [`klinik:${a.entity_id}`]: profil({ hekimKart: false }) } }), 'ucretsiz');
  assert.equal(u[0].varsayilanSecili, true);
});

test('degerler', () => {
  const a = claim({ claimant_name: '  Dr. Ali Veli ', entity_name: null, entity_type: 'hastane' });
  const l = aliciListesi(ham({ claimler: [a], proKalan: 17 }), 'halhatir');
  assert.deepEqual(l[0].degerler, { ad: 'Dr. Ali Veli', profil: 'profiliniz', puan: null, eksikler: [], yanitsizYorum: 0, proKalan: 17 });
  assert.equal(aliciListesi(ham({ claimler: [claim({ claimant_name: '  ' })] }), 'halhatir')[0].degerler.ad, null);
});

test('geçersiz adres atlanır, seçilebilirler önce', () => {
  const kotu = claim({ email: 'adres-yok' });
  const a = claim({ claimant_name: 'Zeynep' }), b = claim({ claimant_name: 'Ahmet' });
  const l = aliciListesi(ham({ claimler: [kotu, a, b], aboneler: [onayli(a.email)] }), 'asistan');
  assert.deepEqual(l.map(x => x.ad), ['Zeynep', 'Ahmet']);
  const h = aliciListesi(ham({ claimler: [kotu, a, b] }), 'halhatir');
  assert.deepEqual(h.map(x => x.ad), ['Ahmet', 'Zeynep']);
});

test('eksikler yalnız ücretsiz düzeltilebilenler, en büyük eksik önce', () => {
  const a = claim();
  const kalemler = [
    { anahtar: 'randevu', baslik: 'Online randevu takvimi', kayip: 10 },
    { anahtar: 'galeri', baslik: 'Fotoğraf galerisi', kayip: 15 },
    { anahtar: 'ana-gorsel', baslik: 'Logo', kayip: 10 },
    { anahtar: 'zengin', baslik: 'HekimKart, video ve 360° tur', kayip: 10 },
    { anahtar: 'yorum', baslik: 'Hasta yorumlarını yanıtlama', kayip: 5 },
  ];
  const k = `klinik:${a.entity_id}`;
  assert.deepEqual(aliciListesi(ham({ claimler: [a], profiller: { [k]: profil({ eksikKalemler: kalemler }) } }), 'halhatir')[0].degerler.eksikler, ['Fotoğraf galerisi', 'Logo']);
  assert.deepEqual(aliciListesi(ham({ claimler: [a], profiller: { [k]: profil({ eksikKalemler: kalemler, premium: true }) } }), 'halhatir')[0].degerler.eksikler, ['Fotoğraf galerisi', 'Online randevu takvimi', 'Logo']);
  assert.equal(ucretsizDuzeltilebilir('ulasim', false), true);
  assert.equal(ucretsizDuzeltilebilir('randevu', false), false);
  assert.equal(ucretsizDuzeltilebilir('randevu', true), true);
  assert.equal(ucretsizDuzeltilebilir('zengin', true), false);
  assert.equal(ucretsizDuzeltilebilir('yorum', true), false);
});

test('açık gönderimi olan kişi işaretsiz gelir', () => {
  const a = claim();
  for (const durum of ['bekliyor', 'gonderiliyor', 'hata']) {
    const l = aliciListesi(ham({ claimler: [a], gonderimler: [gonderim(a.email, { durum })] }), 'halhatir');
    assert.equal(l[0].secilebilir, true, durum);
    assert.equal(l[0].bekleyenGonderim, true, durum);
    assert.equal(l[0].varsayilanSecili, false, durum);
    assert.equal(l[0].oncekiTarih, null, durum);
  }
  const at = aliciListesi(ham({ claimler: [a], gonderimler: [gonderim(a.email, { durum: 'atlandi' })] }), 'halhatir');
  assert.equal(at[0].bekleyenGonderim, false);
  assert.equal(at[0].varsayilanSecili, true);
  const baska = aliciListesi(ham({ claimler: [a], gonderimler: [gonderim(a.email, { durum: 'bekliyor', sablon: 'asistan' })] }), 'halhatir');
  assert.equal(baska[0].bekleyenGonderim, false);
});

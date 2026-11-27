import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isletmeAnahtarlari, isletmeBenzerligi, mukerrerMi, ayniIlMi, adaylariSirala, MUKERRER_ESIK,
} from '../lib/mukerrer-isletme.ts';

test('isletmeAnahtarlari — unvan ve dolgu kelimeleri sayılmaz', () => {
  assert.deepEqual(isletmeAnahtarlari('DİŞHEKİMİ ÇETİN BENDER'), ['cetin', 'bender']);
  assert.deepEqual(isletmeAnahtarlari('Dt. Çetin Bender Ağız ve Diş Sağlığı Polikliniği'), ['cetin', 'bender']);
  assert.deepEqual(isletmeAnahtarlari('Uzm. Dr. Ayşe Kaya'), ['ayse', 'kaya']);
  assert.deepEqual(isletmeAnahtarlari('Şifa Eczanesi'), ['sifa']);
  assert.deepEqual(isletmeAnahtarlari('Diş Hekimi'), []);
});

test('isletmeBenzerligi — aynı kişi/işletme farklı yazımla yakalanır', () => {
  assert.equal(isletmeBenzerligi('DİŞHEKİMİ ÇETİN BENDER', 'Diş Hekimi Çetin Bender'), 1);
  assert.equal(isletmeBenzerligi('Çetin Bender', 'Dt. ÇETİN BENDER'), 1);
  // Kısa adın tüm kelimeleri uzun adda → güçlü eşleşme
  assert.ok(isletmeBenzerligi('Makro Dent', 'Makro Dent Ağız ve Diş Sağlığı Merkezi Çankaya Şubesi') >= MUKERRER_ESIK);
});

test('isletmeBenzerligi — farklı kişiler eşleşmez', () => {
  assert.ok(isletmeBenzerligi('Çetin Bender', 'Çetin Yılmaz') < MUKERRER_ESIK);
  assert.ok(isletmeBenzerligi('Ayşe Kaya', 'Mehmet Kaya') < MUKERRER_ESIK);
  assert.equal(isletmeBenzerligi('Diş Hekimi', 'Diş Hekimi'), 0); // ayırt edici kelime yok → karar verilemez
  assert.equal(isletmeBenzerligi('', 'Çetin Bender'), 0);
});

test('mukerrerMi — eşik', () => {
  assert.equal(mukerrerMi('Dişhekimi Çetin Bender', 'Çetin Bender'), true);
  assert.equal(mukerrerMi('Nur Eczanesi', 'Şifa Eczanesi'), false);
});

test('ayniIlMi — Türkçe harf duyarsız; bilinmeyen il engel değil', () => {
  assert.equal(ayniIlMi('Niğde', 'NİĞDE'), true);
  assert.equal(ayniIlMi('Niğde', 'Nevşehir'), false);
  assert.equal(ayniIlMi(null, 'Niğde'), true);
  assert.equal(ayniIlMi('Niğde', ''), true);
});

test('adaylariSirala — kendi işletmesi önce, sonra kayıt, sonra başvuru; benzerliğe göre', () => {
  const s = adaylariSirala([
    { kaynak: 'basvuru', benzerlik: 1, id: 'c1' },
    { kaynak: 'kayit', benzerlik: 0.7, id: 'k2' },
    { kaynak: 'kayit', benzerlik: 1, id: 'k1' },
    { kaynak: 'kendi', benzerlik: 0.8, id: 'k9' },
    { kaynak: 'kayit', benzerlik: 1, id: 'k1' }, // tekrar → atılır
  ]);
  assert.deepEqual(s.map(x => x.id), ['k9', 'k1', 'k2', 'c1']);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  doldur, metniDogrula, epostaOlustur, sablonBul, PAZARLAMA_SABLONLARI,
} from '../lib/pazarlama-sablonlari.ts';

const d = { ad: 'Ayşe Kaya', profil: 'Kaya Diş Kliniği', puan: 62, eksikler: ['Çalışma saatleri', 'Fotoğraflar'], yanitsizYorum: 0, proKalan: null };

test('doldur — ad ve profil', () => {
  assert.equal(doldur('Merhaba {ad},\n\n{profil} için.', d), 'Merhaba Ayşe Kaya,\n\nKaya Diş Kliniği için.');
});

test('doldur — ad boş', () => {
  assert.equal(doldur('Merhaba {ad},\n\nX', { ...d, ad: null }), 'Merhaba,\n\nX');
  assert.equal(doldur('Merhaba {ad},', { ...d, ad: '  ' }), 'Merhaba,');
});

test('doldur — boş değerli paragraf düşer', () => {
  assert.equal(doldur('A\n\nPuan {puan}. Eksik: {eksikler}.\n\nB', { ...d, puan: null, eksikler: [] }), 'A\n\nB');
});

test('doldur — eksikler virgülle, en çok 3', () => {
  assert.equal(doldur('{eksikler}', { ...d, eksikler: ['a', 'b', 'c', 'd'] }), 'a, b, c');
});

test('doldur — yanitsiz_yorum 0 ise paragraf düşer', () => {
  assert.equal(doldur('X\n\n{yanitsiz_yorum} yorum bekliyor.', d), 'X');
  assert.equal(doldur('X\n\n{yanitsiz_yorum} yorum bekliyor.', { ...d, yanitsizYorum: 4 }), 'X\n\n4 yorum bekliyor.');
});

test('doldur — pro_kalan null/0 ise paragraf düşer, pro_fiyat her zaman dolu', () => {
  assert.equal(doldur('{pro_kalan} yer kaldı.\n\n{pro_fiyat}', d), '290 TL/ay');
  assert.equal(doldur('{pro_kalan} yer kaldı.\n\n{pro_fiyat}', { ...d, proKalan: 0 }), '290 TL/ay');
  assert.equal(doldur('{pro_kalan} yer kaldı.', { ...d, proKalan: 12 }), '12 yer kaldı.');
});

test('metniDogrula', () => {
  assert.equal(metniDogrula('Konu', 'Merhaba {isim}, uzun bir metin burada.'), 'Bilinmeyen alan: {isim}');
  assert.equal(metniDogrula('Konu', 'Merhaba {ad}, { boşluklu süslü } normaldir.'), null);
  assert.match(metniDogrula('K', 'x'.repeat(30)), /Konu/);
  assert.match(metniDogrula('Konu', 'kısa'), /Metin/);
});

test('kaçışlama', () => {
  const r = epostaOlustur(
    { sablon: sablonBul('halhatir'), konu: '{profil} notu', metin: 'Merhaba {ad},\n\n{profil}', iptalUrl: 'https://x/i?t=1' },
    { ...d, ad: '<b>Ali</b>', profil: 'A & B <i>' },
  );
  assert.ok(r.html.includes('&lt;b&gt;Ali&lt;/b&gt;'));
  assert.ok(!r.html.includes('<b>Ali'));
  assert.equal(r.konu, 'A & B <i> notu');
});

test('alt not türe göre ve iptal bağlantısı', () => {
  const t = epostaOlustur({ sablon: sablonBul('asistan'), konu: 'K', metin: 'M {ad} uzun metin', iptalUrl: 'https://x/i?t=9' }, d);
  assert.ok(t.html.includes('ticari elektronik ileti'));
  assert.ok(t.html.includes('https://x/i?t=9'));
  const h = epostaOlustur({ sablon: sablonBul('halhatir'), konu: 'K', metin: 'M {ad} uzun metin', iptalUrl: 'https://x/i?t=9' }, d);
  assert.ok(!h.html.includes('ticari elektronik ileti'));
  assert.ok(h.html.includes('https://x/i?t=9'));
});

test('butonlar mutlak adres, madde işaretleri liste olur', () => {
  const r = epostaOlustur({ sablon: sablonBul('asistan'), konu: 'K', metin: 'Giriş {ad}\n\n• Bir\n• İki', iptalUrl: 'https://x/i' }, d);
  assert.ok(r.html.includes('href="https://www.hekimhane.com.tr/booking"'));
  assert.ok(/<ul[^>]*>\s*<li[^>]*>Bir<\/li>\s*<li[^>]*>İki<\/li>\s*<\/ul>/.test(r.html));
});

test('şablon kuralları', () => {
  for (const s of PAZARLAMA_SABLONLARI) {
    assert.equal(metniDogrula(s.konu, s.metin), null, s.kod);
    if (['asistan', 'makale', 'serbest'].includes(s.kod)) assert.ok(!/ücretsiz/i.test(s.metin), s.kod);
    assert.ok(!/öne çık|sıralama|daha (çok|fazla) hasta/i.test(s.metin), s.kod);
  }
  assert.equal(sablonBul('cekim'), null);
  assert.deepEqual(PAZARLAMA_SABLONLARI.filter(s => s.tur === 'hizmet').map(s => s.kod).sort(), ['halhatir', 'ucretsiz', 'yorumlar']);
});

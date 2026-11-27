import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aramaSorgusu, eslestir, alintiYap, konumKelimesiMi } from '../lib/icerik-arama.ts';

const klinik = (ad, specs, ek = {}) => ({ ad, hizmetler: [{ etiket: 'Hizmetler', degerler: specs }], il: 'Bartın', ilce: 'Merkez', ...ek });

test('aramaSorgusu — il/ilçe konum olur, dolgu kelimeler düşer', () => {
  const s = aramaSorgusu('İmplant kliniği BARTIN');
  assert.deepEqual(s.konum, ['bartin']);
  assert.deepEqual(s.kelimeler, ['implant']);
  assert.ok(konumKelimesiMi('Keçiören'));
  assert.ok(!konumKelimesiMi('implant'));
  // Yalnız dolgu kelime yazılırsa onunla aranır
  assert.deepEqual(aramaSorgusu('klinik').kelimeler, ['klinik']);
});

test('katman: ad 0, hizmet 1, tanıtım 2, adres 3', () => {
  const s = aramaSorgusu('implant bartın');
  assert.equal(eslestir(klinik('Bartın İmplant Merkezi', []), s).katman, 0);
  const h = eslestir(klinik('Gülüş Diş', ['Genel Diş Hekimliği', 'İmplant Tedavisi']), s);
  assert.equal(h.katman, 1);
  assert.equal(h.neden, 'Hizmetler: İmplant Tedavisi');
  const t = eslestir(klinik('Gülüş Diş', [], { tanitim: 'Kliniğimizde dijital implantoloji ve zirkonyum kaplama uygulanır.' }), s);
  assert.equal(t.katman, 2);
  assert.match(t.neden, /^Tanıtımında geçiyor: Kliniğimizde dijital implantoloji/);
  const a = eslestir(klinik('Gülüş Diş', [], { adres: 'İmplant Sokak No 3' }), s);
  assert.equal(a.katman, 3);
});

test('konum: başka ildeki kayıt düşer; adında geçen konum kelimesi sayılır', () => {
  const s = aramaSorgusu('implant bartın');
  assert.equal(eslestir(klinik('X', ['İmplant'], { il: 'Ankara', ilce: 'Çankaya' }), s), null);
  const h = { ad: 'Mehmet Aydın', hizmetler: [], il: 'İzmir', ilce: 'Konak' };
  assert.ok(eslestir(h, aramaSorgusu('mehmet aydın')));
});

test('kelime başı: ortada geçen eşleşmez, kısa kelime yalnız adda aranır', () => {
  assert.equal(eslestir(klinik('Sancaktepe Diş', []), aramaSorgusu('tepe')), null);
  assert.equal(eslestir(klinik('Gülüş', ['Ağız Diş']), aramaSorgusu('ag')), null);
  assert.ok(eslestir(klinik('Ağız Diş', []), aramaSorgusu('ag')));
  // Her kelime eşleşmeli (VE)
  assert.equal(eslestir(klinik('Gülüş', ['İmplant']), aramaSorgusu('implant ortodonti')), null);
});

test('adBaslar ve unvan', () => {
  const h = { ad: 'Dr. Mehmet Yıldız', hizmetler: [] };
  assert.equal(eslestir(h, aramaSorgusu('mehmet yıl')).adBaslar, true);
  assert.equal(eslestir(h, aramaSorgusu('yıldız')).adBaslar, false);
});

test('alintiYap — kelimenin çevresi, gerekirse üç nokta', () => {
  const m = 'Bir iki üç dört beş altı implant yedi sekiz dokuz on onbir oniki onüç';
  assert.equal(alintiYap(m, 'implant'), '…üç dört beş altı implant yedi sekiz dokuz on onbir oniki…');
  assert.equal(alintiYap(m, 'yok'), '');
});

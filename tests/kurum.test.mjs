import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  katla, aramaKelimeleri, aramaSkoru, kurumBenzerligi, kurumAlaniKarari, ilikeDeseni, kurumTipiMi,
} from '../lib/kurum.ts';

test('katla — Türkçe harfler ve büyük İ', () => {
  assert.equal(katla('Özel KORU Kavaklıdere İŞ'), 'ozel koru kavaklidere is');
});

test('aramaKelimeleri — PostgREST bozan karakterler atılır, en çok 5 kelime', () => {
  assert.deepEqual(aramaKelimeleri(' Koru, (Ankara)% '), ['koru', 'ankara']);
  assert.equal(aramaKelimeleri('a b c d e f g').length, 5);
  assert.deepEqual(aramaKelimeleri('   '), []);
});

test('aramaSkoru — her kelime ad içinde kelime başından geçmeli', () => {
  const k = aramaKelimeleri('koru kav');
  assert.ok(aramaSkoru(k, 'Özel Koru Kavaklıdere Hastanesi') > 0);
  assert.equal(aramaSkoru(k, 'Özel Koru Hastanesi'), -1);
  assert.equal(aramaSkoru(aramaKelimeleri('oru'), 'Özel Koru Hastanesi'), -1); // kelime ortası
});

test('aramaSkoru — ASCII yazım Türkçe adı bulur, tam ad en üstte', () => {
  const k = aramaKelimeleri('ozel koru hastanesi');
  const tam = aramaSkoru(k, 'Özel Koru Hastanesi');
  const uzun = aramaSkoru(k, 'Özel Koru Sincan Hastanesi');
  assert.ok(tam > uzun && uzun > 0);
});

test('kurumBenzerligi — dolgu kelimeleri sayılmaz', () => {
  assert.ok(kurumBenzerligi('Koru Ankara Hastanesi', 'Özel Koru Hastanesi') >= 0.5);
  assert.equal(kurumBenzerligi('Özel Koru Hastanesi', 'Koru Hastanesi'), 1);
  assert.equal(kurumBenzerligi('Özel Medicana Hastanesi', 'Özel Koru Hastanesi'), 0);
  assert.equal(kurumBenzerligi('Özel Hastanesi', 'Hastane'), 0); // yalnız dolgu → eşleşme yok
});

test('ilikeDeseni — Türkçe harfler tek karakter jokeri olur', () => {
  assert.equal(ilikeDeseni('kavaklidere'), '%kavakl_dere%');
  assert.equal(ilikeDeseni('koru'), '%k_r_%');
  assert.equal(ilikeDeseni('50%'), '%50%');
});

test('kurumTipiMi', () => {
  assert.equal(kurumTipiMi('hastane'), true);
  assert.equal(kurumTipiMi('klinik'), true);
  assert.equal(kurumTipiMi('eczane'), false);
});


test('kurumAlaniKarari — alan gelmediyse dokunulmaz', () => {
  assert.deepEqual(kurumAlaniKarari({ tel: '1' }, true), { tur: 'dokunma' });
});

test('kurumAlaniKarari — kolon yoksa eski serbest metin', () => {
  assert.deepEqual(kurumAlaniKarari({ clinic_name: ' Yeni Ad ', kurum_tipi: 'hastane', kurum_id: 'h9' }, false),
    { tur: 'eski', clinic_name: 'Yeni Ad' });
  assert.deepEqual(kurumAlaniKarari({ clinic_name: '' }, false), { tur: 'eski', clinic_name: null });
});

test('kurumAlaniKarari — listeden seçilen kurum doğrulanmak üzere bağlanır', () => {
  assert.deepEqual(kurumAlaniKarari({ clinic_name: 'ne yazarsa', kurum_tipi: 'klinik', kurum_id: 'k1270' }, true),
    { tur: 'bagla', tip: 'klinik', id: 'k1270' });
});

test('kurumAlaniKarari — geçersiz tür bağlanmaz, serbest metin bu yoldan değişmez', () => {
  assert.deepEqual(kurumAlaniKarari({ clinic_name: 'Koru Ankara Hastanesi', kurum_tipi: 'eczane', kurum_id: 'e1' }, true),
    { tur: 'dokunma' });
  assert.deepEqual(kurumAlaniKarari({ clinic_name: 'Koru Ankara Hastanesi', kurum_tipi: null, kurum_id: null }, true),
    { tur: 'dokunma' });
});

test('kurumAlaniKarari — boş gelirse kurum kaldırılır', () => {
  assert.deepEqual(kurumAlaniKarari({ clinic_name: '  ', kurum_tipi: null, kurum_id: null }, true), { tur: 'temizle' });
  assert.deepEqual(kurumAlaniKarari({ clinic_name: null }, true), { tur: 'temizle' });
});

test('kurumAnahtarKelimeleri — dolgu kelimeleri çıkar, tekrar yok', async () => {
  const { kurumAnahtarKelimeleri } = await import('../lib/kurum.ts');
  assert.deepEqual(kurumAnahtarKelimeleri('Özel Koru Ankara Hastanesi'), ['koru', 'ankara']);
  assert.deepEqual(kurumAnahtarKelimeleri('Özel Hastane'), []);
});

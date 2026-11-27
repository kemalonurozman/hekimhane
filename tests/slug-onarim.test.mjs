import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toSlug } from '../lib/helpers.ts';
import { onarilmisSlug, gorunenAd } from '../lib/slug-onarim.ts';

test('toSlug — birleşik nokta ve şapkalı harfler', () => {
  assert.equal(toSlug('Pendi̇K'), 'pendik');
  assert.equal(toSlug('Yeni̇Mahalle'), 'yenimahalle');
  assert.equal(toSlug('İstanbul'), 'istanbul');
  assert.equal(toSlug('i̇stanbul'), 'istanbul');
  assert.equal(toSlug('Kâğıthane'), 'kagithane');
  assert.equal(toSlug('Ağız, Diş ve Çene Cerrahisi'), 'agiz-dis-ve-cene-cerrahisi');
});

test('onarilmisSlug — eski bozuk biçimler doğrusuna eşlenir', () => {
  assert.equal(onarilmisSlug('pendi-k'), 'pendik');
  assert.equal(onarilmisSlug('yeni-mahalle'), 'yenimahalle');
  assert.equal(onarilmisSlug('i-stanbul'), 'istanbul');
  assert.equal(onarilmisSlug('k-githane'), 'kagithane');
  assert.equal(onarilmisSlug('hakk-ri'), 'hakkari');
});

test('onarilmisSlug — doğru ve ilgisiz slug dokunulmaz', () => {
  for (const s of ['pendik', 'yenimahalle', 'istanbul', 'kadikoy', 'dis-implanti', 'zirkonyum-kaplama', 'merkez']) {
    assert.equal(onarilmisSlug(s), null, s);
  }
});

test('gorunenAd — resmî yazım seçilir', () => {
  assert.equal(gorunenAd(['Pendi̇K', 'Pendik']), 'Pendik');
  assert.equal(gorunenAd(['Yeni̇Mahalle']), 'Yenimahalle');
  assert.equal(gorunenAd(['Bilinmeyen Semt']), 'Bilinmeyen Semt');
});

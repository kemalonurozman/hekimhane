import { test } from 'node:test';
import assert from 'node:assert/strict';
import { yorumJsonLd, yorumOrtalama } from '../lib/yorum-jsonld.ts';

const y = (...p) => p.map(rating => ({ rating, author: 'A B', text: 'metin' }));

test('puan gerçek ortalamadır, 4,2\'ye çekilmez', () => {
  assert.equal(yorumOrtalama(y(5, 5, 5, 5, 5)), 5);
  assert.equal(yorumOrtalama(y(1)), 1);
  assert.equal(yorumOrtalama(y(5, 4, 4)), 4.3);
  assert.equal(yorumOrtalama([]), 0);
});

test('Google\'a giden puan profildekiyle aynıdır; yorum yoksa yazılmaz', () => {
  assert.equal(yorumJsonLd(y(5, 5, 5, 5, 5), n => n).aggregateRating.ratingValue, 5);
  assert.deepEqual(yorumJsonLd([], n => n), {});
});

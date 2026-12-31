import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { guvenliYol } from '../lib/guvenli-yol.ts';
import { cerezdenOku, cerezeYaz, googleYetkiAdresi, stateUyuyor, yeniGirisDurumu } from '../lib/google-giris.ts';

test('guvenliYol — site içi yollar korunur', () => {
  for (const y of ['/panel', '/panel/randevular?gun=2027-01-02#a', '/admin'])
    assert.equal(guvenliYol(y), y);
});

test('guvenliYol — başka siteye götüren değerler varsayılana düşer', () => {
  for (const y of [null, undefined, '', 'panel', 'https://kotu.com', '//kotu.com', '/\\kotu.com', '/\t/kotu.com',
    '@kotu.com', '.kotu.com', 'javascript:alert(1)', '/..//kotu.com'])
    assert.equal(guvenliYol(y), '/panel', String(y));
  assert.equal(guvenliYol('//kotu.com', '/admin'), '/admin');
});

test('googleYetkiAdresi — kendi alan adımız, özetlenmiş nonce ve PKCE', () => {
  const d = yeniGirisDurumu('/panel');
  const u = new URL(googleYetkiAdresi('kimlik', 'https://www.hekimhane.com.tr', d));
  assert.equal(u.host, 'accounts.google.com');
  const p = u.searchParams;
  assert.equal(p.get('redirect_uri'), 'https://www.hekimhane.com.tr/api/auth/google/callback');
  assert.equal(p.get('scope'), 'openid email profile');
  assert.equal(p.get('state'), d.state);
  assert.equal(p.get('nonce'), createHash('sha256').update(d.nonce).digest('hex'));
  assert.ok(!u.href.includes(d.nonce) && !u.href.includes(d.verifier));
});

test('çerez gidiş-dönüş, bozuk çerez ve state karşılaştırması', () => {
  const d = yeniGirisDurumu('/panel');
  assert.deepEqual(cerezdenOku(cerezeYaz(d)), d);
  for (const b of [undefined, '', 'bozuk', Buffer.from('{"state":""}').toString('base64url'), Buffer.from('null').toString('base64url')])
    assert.equal(cerezdenOku(b), null);
  assert.ok(stateUyuyor(d.state, d.state));
  for (const s of [null, '', 'x', d.nonce]) assert.ok(!stateUyuyor(s, d.state));
});

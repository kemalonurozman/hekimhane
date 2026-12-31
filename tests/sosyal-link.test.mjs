import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sosyalLink, webLink, kisaAdres, sosyalAlanlariDuzelt } from '../lib/sosyal-link.ts';

const IG = 'https://www.instagram.com/dt.serkantandogan/';
test('Instagram: her yazım aynı doğru adrese gider', () => {
  for (const v of ['dt.serkantandogan', '@dt.serkantandogan', ' dt.serkantandogan ', 'instagram.com/dt.serkantandogan',
    'www.instagram.com/dt.serkantandogan/', 'http://instagram.com/dt.serkantandogan', 'https://m.instagram.com/@dt.serkantandogan',
    'https://www.instagram.com/dt.serkantandogan?igsh=abc&utm_source=qr']) assert.equal(sosyalLink('instagram', v), IG, v);
});
test('Facebook ve LinkedIn', () => {
  assert.equal(sosyalLink('facebook', 'drhilalselamet'), 'https://www.facebook.com/drhilalselamet');
  assert.equal(sosyalLink('facebook', 'https://www.facebook.com/102113916108784'), 'https://www.facebook.com/102113916108784');
  assert.equal(sosyalLink('facebook', 'facebook.com/profile.php?id=123&sk=about'), 'https://www.facebook.com/profile.php?id=123');
  assert.equal(sosyalLink('linkedin', 'https://www.linkedin.com/company/drhilalselamet/home/?viewAsMember=true'), 'https://www.linkedin.com/company/drhilalselamet/');
  assert.equal(sosyalLink('linkedin', 'https://tr.linkedin.com/in/touch-dent-092b65414/'), 'https://www.linkedin.com/in/touch-dent-092b65414/');
  assert.equal(sosyalLink('linkedin', 'ayse-yilmaz', 'doktor'), 'https://www.linkedin.com/in/ayse-yilmaz/');
  assert.equal(sosyalLink('linkedin', 'ayse-dis', 'klinik'), 'https://www.linkedin.com/company/ayse-dis/');
});
test('Yanlış ya da tehlikeli değer bağlantı olmaz', () => {
  for (const v of ['', null, undefined, 'Dr Ayşe Klinik', 'https://klinigim.com/ayse', 'https://instagram.com', 'www.klinigim.com',
    'javascript:alert(1)', 'https://instagram.com.kotu.site/a', 'https://kotu.site/instagram.com/a']) assert.equal(sosyalLink('instagram', v), null, String(v));
  assert.equal(webLink('javascript:alert(1)'), null);
  assert.equal(webLink('klinik99.com'), 'https://klinik99.com');
  assert.equal(webLink('https://maps.app.goo.gl/x?y=1'), 'https://maps.app.goo.gl/x?y=1');
});
test('Kayıt: alanlar düzelir, boş alan boş kalır, çözülemeyen reddedilir', () => {
  const a = { instagram_url: '@dt.serkantandogan', facebook_url: '', linkedin_url: null, name: 'x' };
  assert.equal(sosyalAlanlariDuzelt(a, 'klinik'), null);
  assert.deepEqual(a, { instagram_url: IG, facebook_url: '', linkedin_url: null, name: 'x' });
  assert.match(sosyalAlanlariDuzelt({ facebook_url: 'https://instagram.com/x' }), /Facebook/);
  assert.equal(kisaAdres(IG), 'instagram.com/dt.serkantandogan');
});

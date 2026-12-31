import { test } from 'node:test';
import assert from 'node:assert/strict';
import { telefonRakam, telKaydiMi, telKayitAnahtari } from '../lib/booking.ts';

test('telefon: farklı yazımlar aynı numaraya iner, eksik numara geçmez', () => {
  for (const v of ['0532 123 45 67', '+90 532 123 45 67', '905321234567', '5321234567', '0090 532 123 45 67', '(0532) 123-45-67']) assert.equal(telefonRakam(v), '5321234567', v);
  assert.equal(telefonRakam('0212 555 44 33'), '2125554433');
  assert.equal(telefonRakam('+49 1512 3456789'), '4915123456789');
  for (const v of ['', '532 123', 'abc', '1'.repeat(20)]) assert.equal(telefonRakam(v), null, v);
});
test('e-postasız kayıt e-posta sanılmaz', () => {
  const k = telKayitAnahtari('5321234567');
  assert.equal(k.includes('@'), false);
  assert.equal(telKaydiMi(k), true);
  assert.equal(telKaydiMi('a@b.com'), false);
});

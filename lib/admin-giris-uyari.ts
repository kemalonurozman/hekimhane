import { sendEmail, mailShell, satir } from '@/lib/email';

export const ADMIN_EMAIL = 'kemalonurozman@gmail.com';

/** Admin girişini zaman + IP + cihazla admin adresine bildirir. Kimlik çağıranda doğrulanmış olmalı. */
export async function adminGirisUyarisi(headers: Headers) {
  const ip = (headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'bilinmiyor';
  const ua = headers.get('user-agent') || 'bilinmiyor';
  const zaman = new Date().toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'full', timeStyle: 'medium' });

  // Bilgilendirme — hata olsa da giriş akışını etkilemez.
  await sendEmail({
    to: ADMIN_EMAIL,
    subject: 'Hekimhane admin paneline giriş yapıldı',
    html: mailShell('Admin Girişi Bildirimi',
      `<p style="font-size:14px;color:#1c1c1e;line-height:1.6;">Hekimhane admin paneline (<strong>${ADMIN_EMAIL}</strong>) bir giriş yapıldı.</p>` +
      satir('Zaman', zaman) +
      satir('IP', ip) +
      satir('Cihaz / Tarayıcı', ua) +
      `<p style="margin-top:14px;font-size:12px;color:#6E6E73;">Bu girişi siz yapmadıysanız şifrenizi değiştirin.</p>`),
  });
}

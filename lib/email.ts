// ─────────────────────────────────────────────────────────────────
//  E-posta gönderimi (Resend) — graceful: RESEND_API_KEY yoksa sessizce
//  atlar (çağıran akış hiç bozulmaz). Key eklenince otomatik çalışır.
// ─────────────────────────────────────────────────────────────────
import { Resend } from 'resend';
import { esc } from './eposta-kabuk';

const KEY = process.env.RESEND_API_KEY;
// Gönderen adresi — Resend'de doğrulanmış bir domain gerekir.
// Domain doğrulanana kadar 'onboarding@resend.dev' ile test edilebilir.
const FROM = process.env.RESEND_FROM || 'Hekimhane <bildirim@hekimhane.com.tr>';

export interface MailOpts {
  to: string | string[];
  subject: string;
  html: string;
  replyTo?: string;
  /** Gönderen görünen adı (ör. hekimin adı). Adres her zaman doğrulanmış Hekimhane adresi kalır. */
  fromName?: string;
  /** Ek başlıklar (ör. List-Unsubscribe) */
  headers?: Record<string, string>;
  /** Resend idempotency anahtarı: aynı anahtarla 24 saat içinde ikinci gönderim yapılmaz */
  idempotencyKey?: string;
}

/** FROM'daki adresi koruyup görünen adı değiştirir: "Dr. Ayşe Kaya · Hekimhane <bildirim@…>" */
function gonderen(ad?: string): string {
  if (!ad) return FROM;
  const adres = (FROM.match(/<([^>]+)>/) || [])[1] || FROM.trim();
  const temiz = ad.replace(/["<>\\\r\n]/g, '').replace(/\s+/g, ' ').trim().slice(0, 70);
  return temiz ? `"${temiz} · Hekimhane" <${adres}>` : FROM;
}

export async function sendEmail(opts: MailOpts): Promise<{ ok: boolean; skipped?: boolean; error?: string; /** Resend hata adı, ör. daily_quota_exceeded */ kod?: string; id?: string }> {
  if (!KEY) return { ok: false, skipped: true }; // key yok → sessizce atla
  try {
    const resend = new Resend(KEY);
    const { data, error } = await resend.emails.send({
      from: gonderen(opts.fromName),
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
      replyTo: opts.replyTo,
      ...(opts.headers ? { headers: opts.headers } : {}),
    }, opts.idempotencyKey ? { idempotencyKey: opts.idempotencyKey } : undefined);
    if (error) return { ok: false, error: error.message, kod: (error as { name?: string }).name };
    return { ok: true, id: data?.id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'send failed' };
  }
}

// Markalı HTML kabuğu + kaçış: lib/eposta-kabuk.ts (saf; istemci önizlemeleri de kullanır)
export { mailShell, esc } from './eposta-kabuk';

// Randevu talebi satırı (etiket + değer)
export function satir(etiket: string, deger: string | null | undefined): string {
  if (!deger) return '';
  return `<p style="margin:6px 0;font-size:14px;color:#1c1c1e;"><strong style="color:#6E6E73;">${etiket}:</strong> ${esc(deger)}</p>`;
}

// Telefon numarasını tıklanınca aranabilir (tel:) bağlantı olarak gösterir.
export function telHref(tel: string | null | undefined): string {
  const d = String(tel || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.length === 11 && d.startsWith('0')) return '+90' + d.slice(1);   // 05xx… → +90 5xx…
  if (d.length === 10) return '+90' + d;                                 // 5xx… → +90 5xx…
  if (d.length === 12 && d.startsWith('90')) return '+' + d;             // 905xx… → +905xx…
  return d;
}
export function satirTel(etiket: string, tel: string | null | undefined): string {
  if (!tel) return '';
  const href = telHref(tel);
  if (!href) return satir(etiket, tel);
  return `<p style="margin:6px 0;font-size:14px;color:#1c1c1e;"><strong style="color:#6E6E73;">${etiket}:</strong> <a href="tel:${href}" style="color:#1A335E;font-weight:700;text-decoration:none;">${esc(tel)}</a> <span style="color:#9CA3AF;font-size:12px;">(aramak için dokunun)</span></p>`;
}

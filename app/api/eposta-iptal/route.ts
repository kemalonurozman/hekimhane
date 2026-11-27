import { type NextRequest } from 'next/server';
import { sahiplikIstemcisi } from '@/lib/sahiplik';
import { supabaseDepo } from '@/lib/pazarlama-depo';
import { abonelikIptal } from '@/lib/pazarlama';
import { esc } from '@/lib/eposta-kabuk';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/* Pazarlama e-postalarındaki "abonelikten çık" bağlantısı (lib/pazarlama.ts → iptalAdresi).
   GET  ?t=  → yalnız onay sayfası; HİÇBİR ŞEY DEĞİŞMEZ (e-posta tarayıcılarının bağlantı önizlemesi
              yanlışlıkla iptal etmesin diye).
   POST ?t=  → form düğmesi ya da e-posta istemcisinin tek tık isteği (RFC 8058, gövde
              "List-Unsubscribe=One-Click") → pazarlama_ret + işletme abone satırları pasif.
   Geçersiz bağlantıda aynı nötr sayfa: adresin listede olup olmadığı belli edilmez. */

function sayfa(baslik: string, govde: string, durum = 200): Response {
  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${esc(baslik)} · Hekimhane</title></head>
<body style="margin:0;background:#F6F8FB;font-family:-apple-system,BlinkMacSystemFont,system-ui,'Segoe UI',Roboto,sans-serif;color:#1c1c1e;">
  <div style="max-width:480px;margin:0 auto;padding:48px 16px;">
    <div style="text-align:center;margin-bottom:20px;"><a href="https://www.hekimhane.com.tr" style="text-decoration:none;font-size:20px;font-weight:600;color:#1A335E;">hekimhane<span style="color:#B8892F;">.com.tr</span></a></div>
    <div style="background:#fff;border:1px solid #E5E5EA;border-radius:16px;padding:24px;">
      <h1 style="font-size:18px;font-weight:600;color:#1A335E;margin:0 0 12px;">${esc(baslik)}</h1>
      ${govde}
    </div>
  </div>
</body></html>`;
  return new Response(html, { status: durum, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
}

const P = 'style="margin:0 0 12px;font-size:14.5px;line-height:1.6;color:#3a3a3c;"';
const gecersiz = () => sayfa('Bağlantı geçersiz', `<p ${P}>Bu bağlantı geçersiz ya da süresi dolmuş. E-postaları durdurmak için aldığınız e-postayı yanıtlamanız yeterli; sizi elle listeden çıkarırız.</p>`);

export async function GET(request: NextRequest) {
  const t = request.nextUrl.searchParams.get('t') || '';
  if (!/^[0-9a-f-]{36}$/i.test(t)) return gecersiz();
  return sayfa('E-postaları durdurun', `
    <p ${P}>Hekimhane'nin profil ve tanıtım e-postalarını artık almak istemiyorsanız aşağıdaki düğmeye basın. Randevu bildirimleri gibi hesabınızla ilgili e-postalar bundan etkilenmez.</p>
    <form method="post" action="/api/eposta-iptal?t=${encodeURIComponent(t)}" style="margin:16px 0 0;">
      <button type="submit" style="background:#1A335E;color:#fff;border:0;border-radius:10px;padding:11px 18px;font-size:14.5px;font-weight:600;cursor:pointer;">E-postaları durdur</button>
    </form>`);
}

export async function POST(request: NextRequest) {
  let t = request.nextUrl.searchParams.get('t') || '';
  let tekTik = false;
  try {
    const govde = await request.text();
    tekTik = /List-Unsubscribe=One-Click/i.test(govde);
    if (!t) t = new URLSearchParams(govde).get('t') || '';
  } catch { /* gövdesiz istek */ }
  try {
    const r = await abonelikIptal(supabaseDepo(sahiplikIstemcisi()), t, tekTik ? 'tek_tik' : 'baglanti');
    if (!r.ok) return gecersiz();
    return sayfa('E-postalar durduruldu', `<p ${P}>Tamam, bu adrese Hekimhane'den profil ve tanıtım e-postası göndermeyeceğiz. Fikrinizi değiştirirseniz info@hekimhane.com.tr adresine yazmanız yeterli.</p>`);
  } catch (e: any) {
    console.error('eposta-iptal:', e?.message || e);
    return sayfa('Şu an işlenemedi', `<p ${P}>İsteğiniz şu an kaydedilemedi. Birkaç dakika sonra yeniden deneyin ya da aldığınız e-postayı yanıtlayın; sizi elle listeden çıkaralım.</p>`, 500);
  }
}

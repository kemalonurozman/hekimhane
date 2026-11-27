// ─────────────────────────────────────────────────────────────────
//  E-posta HTML kabuğu ve kaçış — SAF (sunucu importu yok). İstemci önizlemeleri
//  (Admin → Pazarlama) giden e-postayla birebir aynı HTML'i buradan üretir.
//  lib/email.ts ikisini aynı adla yeniden dışa verir; eski çağıranlar değişmez.
// ─────────────────────────────────────────────────────────────────

// ── Basit, markalı HTML şablonu ──
export function mailShell(baslik: string, govde: string): string {
  return `<!doctype html><html><body style="margin:0;background:#F6F8FB;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
  <div style="max-width:520px;margin:0 auto;padding:24px 16px;">
    <div style="text-align:center;margin-bottom:20px;">
      <a href="https://www.hekimhane.com.tr" style="text-decoration:none;font-size:20px;font-weight:800;color:#1A335E;">hekimhane<span style="color:#B8892F;">.com.tr</span></a>
    </div>
    <div style="background:#fff;border:1px solid #E5E5EA;border-radius:16px;padding:24px;">
      <h1 style="font-size:18px;color:#1A335E;margin:0 0 14px;">${baslik}</h1>
      ${govde}
    </div>
    <p style="text-align:center;font-size:11px;color:#9CA3AF;margin-top:18px;">
      Bu e-posta Hekimhane üzerinden gönderildi. <a href="https://www.hekimhane.com.tr" style="color:#9CA3AF;text-decoration:underline;">hekimhane.com.tr</a>
    </p>
  </div></body></html>`;
}

/** Kullanıcıdan gelen metni mail HTML'ine gömmeden önce kaçış (metin + öznitelik güvenli). */
export const esc = (s: string | null | undefined) => String(s || '').replace(/[<>&"']/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' }[c] || c));

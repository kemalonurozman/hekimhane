'use client';

/**
 * Admin → Sahiplenme Talepleri → "yeni işletme" başvurusu onaylanırken olası mükerrer çıkınca açılır.
 * Sunucu (claim-action) bu durumda hiçbir şeyi değiştirmeden 409 + adaylar döner; yönetici seçer:
 *   - "Bu kayda bağla"   → başvuru mevcut işletmeye bağlanır, yeni profil açılmaz
 *   - "Yine de yeni kayıt oluştur" → gerçekten farklı işletmeyse
 *   - "Vazgeç"           → başvuru beklemede kalır
 * Kurallar: lib/mukerrer-isletme.ts · arama: lib/mukerrer-isletme-sunucu.ts
 */

import { useEffect, useRef } from 'react';
import { C } from './tema';
import type { MukerrerAday, MukerrerKarar } from '@/lib/mukerrer-isletme';

export interface MukerrerDurumu {
  claimId: string;
  basvuru: { ad?: string | null; il?: string | null; ilce?: string | null; tur?: string | null };
  adaylar: MukerrerAday[];
}

const TUR_ETIKET: Record<string, string> = { klinik: 'Klinik', hastane: 'Hastane', doktor: 'Doktor', eczane: 'Eczane' };
const KAYNAK: Record<MukerrerAday['kaynak'], { etiket: string; renk: string }> = {
  kendi:   { etiket: 'Başvuran zaten yönetiyor', renk: C.red },
  kayit:   { etiket: 'Listede kayıtlı',          renk: C.amber },
  basvuru: { etiket: 'Başka bir başvuru',        renk: C.blue },
};

export default function MukerrerPenceresi({ durum, mesgul, onSec, onKapat }: {
  durum: MukerrerDurumu;
  mesgul: boolean;
  onSec: (karar: MukerrerKarar) => void;
  onKapat: () => void;
}) {
  const kutu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    kutu.current?.focus();
    const eski = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const tus = (e: KeyboardEvent) => { if (e.key === 'Escape' && !mesgul) onKapat(); };
    window.addEventListener('keydown', tus);
    return () => { document.body.style.overflow = eski; window.removeEventListener('keydown', tus); };
  }, [mesgul, onKapat]);

  const b = durum.basvuru;
  const konum = (il?: string | null, ilce?: string | null) => [ilce, il].filter(Boolean).join(', ');
  const baglanabilir = durum.adaylar.some(a => a.kaynak !== 'basvuru');

  return (
    <div onClick={() => { if (!mesgul) onKapat(); }}
      style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(29,29,31,.38)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: 16, overflowY: 'auto' }}>
      <div ref={kutu} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="mkp-baslik" onClick={e => e.stopPropagation()}
        style={{ background: C.card, borderRadius: 16, width: '100%', maxWidth: 640, margin: 'auto 0', boxShadow: '0 20px 60px rgba(0,0,0,.18)', outline: 'none', overflow: 'hidden' }}>

        <div style={{ padding: '18px 20px 14px', borderBottom: `1px solid ${C.border}` }}>
          <h2 id="mkp-baslik" style={{ fontSize: 17, fontWeight: 600, color: C.text, margin: 0 }}>Bu işletme zaten var olabilir</h2>
          <p style={{ fontSize: 13, color: C.muted, margin: '6px 0 0', lineHeight: 1.55 }}>
            <strong style={{ color: C.text, fontWeight: 600 }}>{b.ad || 'Yeni işletme'}</strong>
            {konum(b.il, b.ilce) ? ` · ${konum(b.il, b.ilce)}` : ''}{b.tur ? ` · ${TUR_ETIKET[b.tur] || b.tur}` : ''} başvurusu için yeni kayıt açılmadı.
            {baglanabilir ? ' Aynı işletmeyse başvuruyu mevcut kayda bağlayın; ikinci bir profil oluşmaz.' : ' Benzer bir başvuru daha var; ikisinden birini reddetmeyi düşünün.'}
          </p>
        </div>

        <div style={{ padding: '12px 20px', display: 'flex', flexDirection: 'column', gap: 8, maxHeight: '55vh', overflowY: 'auto' }}>
          {durum.adaylar.map(a => {
            const k = KAYNAK[a.kaynak];
            return (
              <div key={`${a.kaynak}:${a.id}`} style={{ border: `1px solid ${C.border}`, borderRadius: 12, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 260px', minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                    <span style={{ fontSize: 11, fontWeight: 600, color: k.renk, background: k.renk + '14', borderRadius: 6, padding: '2px 7px' }}>{k.etiket}</span>
                    {a.tur && <span style={{ fontSize: 11, color: C.muted, background: C.soft, borderRadius: 6, padding: '2px 7px' }}>{TUR_ETIKET[a.tur] || a.tur}</span>}
                    {a.sahipli && <span style={{ fontSize: 11, color: C.muted, background: C.soft, borderRadius: 6, padding: '2px 7px' }}>Sahipli</span>}
                    <span style={{ fontSize: 11, color: C.dim }}>%{Math.round(a.benzerlik * 100)} benzer</span>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: C.text, overflowWrap: 'anywhere' }}>{a.ad || '—'}</div>
                  <div style={{ fontSize: 12, color: C.muted, marginTop: 2, overflowWrap: 'anywhere' }}>
                    {[konum(a.il, a.ilce), a.kaynak === 'basvuru' ? null : a.id,
                      a.kaynak === 'basvuru' ? `${a.email || 'e-posta yok'} · ${a.durum === 'approved' ? 'onaylı, kaydı açılmamış' : 'bekliyor'}${a.tarih ? ' · ' + new Date(a.tarih).toLocaleDateString('tr-TR') : ''}` : null,
                    ].filter(Boolean).join(' · ')}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                  {a.href && (
                    <a href={a.href} target="_blank" rel="noopener noreferrer"
                      style={{ padding: '7px 12px', borderRadius: 8, border: `1px solid ${C.border}`, color: C.navy, fontSize: 12, fontWeight: 600, textDecoration: 'none' }}>Profili aç</a>
                  )}
                  {a.kaynak !== 'basvuru' && a.tur && (
                    <button type="button" disabled={mesgul} onClick={() => onSec({ tur: 'bagla', id: a.id, entityType: a.tur! })}
                      style={{ padding: '7px 12px', borderRadius: 8, border: 'none', background: C.navy, color: 'white', fontSize: 12, fontWeight: 600, cursor: mesgul ? 'default' : 'pointer', fontFamily: 'inherit', opacity: mesgul ? 0.6 : 1 }}>
                      Bu kayda bağla
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {durum.adaylar.some(a => a.sahipli && a.kaynak === 'kayit') && (
            <p style={{ fontSize: 12, color: C.muted, margin: '2px 0 0', lineHeight: 1.5 }}>
              Sahipli bir kayda bağlarsanız başvuran da tam erişim kazanır; mevcut erişim kaldırılmaz.
            </p>
          )}
        </div>

        <div style={{ padding: '14px 20px', borderTop: `1px solid ${C.border}`, display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
          <button type="button" disabled={mesgul} onClick={onKapat}
            style={{ padding: '8px 14px', borderRadius: 9, border: `1px solid ${C.border}`, background: C.card, color: C.text, fontSize: 13, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit' }}>
            Vazgeç
          </button>
          <button type="button" disabled={mesgul}
            onClick={() => { if (window.confirm('Benzer kayıtlara rağmen YENİ bir işletme profili oluşturulacak. Gerçekten farklı bir işletme mi?')) onSec({ tur: 'yeni' }); }}
            style={{ padding: '8px 14px', borderRadius: 9, border: `1px solid ${C.border}`, background: C.soft, color: C.muted, fontSize: 13, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit' }}>
            {mesgul ? 'İşleniyor…' : 'Yine de yeni kayıt oluştur'}
          </button>
        </div>
      </div>
    </div>
  );
}

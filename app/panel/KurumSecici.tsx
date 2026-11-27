'use client';

/**
 * Profil Düzenle → Konum → "Çalıştığı kurum" (yalnız hekim profili).
 *
 * Hekim kurumu kayıtlı hastane ve klinikler arasından SEÇER (/api/panel/kurum-ara);
 * seçim formun Kaydet'iyle yazılır, sunucu kurumu doğrular ve adı kurumdan alır.
 * Listede yoksa "Bildirin" → /api/panel/kurum-talebi: talep yöneticiye düşer, hemen
 * kaydedilir; kurum adı profilde bağlantısız görünür, hiçbir kadroya girmez.
 * Kurallar: lib/kurum.ts.
 */

import { useEffect, useRef, useState } from 'react';
import HkIcon from '@/components/HkIcon';
import { SecimKutusu } from './FormParcalari';
import { IL_LISTE, ILCELER } from '@/lib/tr-il-ilce';
import type { KurumOzet } from '@/lib/kurum';

export interface KurumDegeri { clinic_name: string | null; kurum_tipi: string | null; kurum_id: string | null }
interface Talep { id: string; ad: string; durum: string; admin_notu: string | null; created_at: string }

const NAVY = '#1A335E';
const KENAR = '#D2D2D7';
const INP: React.CSSProperties = { width: '100%', minHeight: 48, padding: '12px 16px', borderRadius: 12, border: `1px solid ${KENAR}`, fontSize: 15, lineHeight: 1.4, fontFamily: 'inherit', color: '#1D1D1F', outline: 'none', background: 'white', boxSizing: 'border-box' };
const LBL: React.CSSProperties = { display: 'block', fontSize: 13, fontWeight: 600, color: '#1D1D1F', marginBottom: 8 };
const KUTU: React.CSSProperties = { border: '1px solid #E5E5EA', borderRadius: 14, background: 'white', padding: '14px 16px', display: 'flex', gap: 12, alignItems: 'flex-start' };
const DUGME: React.CSSProperties = { border: `1px solid ${KENAR}`, background: 'white', color: '#1D1D1F', borderRadius: 999, padding: '7px 14px', fontSize: 13, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer', whiteSpace: 'nowrap' };
const ANA_DUGME: React.CSSProperties = { ...DUGME, background: NAVY, borderColor: NAVY, color: 'white' };
const BAG: React.CSSProperties = { background: 'none', border: 'none', padding: 0, color: NAVY, fontWeight: 600, fontSize: 13.5, fontFamily: 'inherit', cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3 };

const turEtiketi = (tip: string | null) => (tip === 'hastane' ? 'Hastane' : tip === 'klinik' ? 'Klinik' : '');
const odak = (e: React.FocusEvent<HTMLInputElement>, on: boolean) => {
  e.currentTarget.style.borderColor = on ? NAVY : KENAR;
  e.currentTarget.style.boxShadow = on ? '0 0 0 4px rgba(26,51,94,.12)' : 'none';
};

function Rozet({ renk, zemin, children }: { renk: string; zemin: string; children: React.ReactNode }) {
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, fontWeight: 600, color: renk, background: zemin, borderRadius: 999, padding: '3px 9px', whiteSpace: 'nowrap' }}>{children}</span>;
}

export default function KurumSecici({ doktorId, il, deger, kolonVar, onDegis }: {
  doktorId: string;
  /** Hekimin profildeki ili — aramada bu ildekiler önce gelir, talep formunda ön seçili */
  il: string;
  deger: KurumDegeri;
  /** doktorlar.kurum_id kolonu var mı (migration). Yoksa seçim yalnız adı yazar, talep kapalı. */
  kolonVar: boolean;
  onDegis: (v: KurumDegeri) => void;
}) {
  const bagli = !!(deger.kurum_id && deger.kurum_tipi);
  const ad = (deger.clinic_name || '').trim();
  const [aramada, setAramada] = useState(!ad);
  const [q, setQ] = useState('');
  const [sonuclar, setSonuclar] = useState<KurumOzet[]>([]);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState('');
  const [secili, setSecili] = useState<KurumOzet | null>(null);   // bu oturumda seçilen (il/ilçe göstermek için)
  const [talep, setTalep] = useState<Talep | null>(null);
  const [form, setForm] = useState<{ ad: string; il: string; ilce: string; web: string } | null>(null);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [formHata, setFormHata] = useState('');
  const araKutu = useRef<HTMLInputElement>(null);

  // Hekimin son kurum talebi ("İnceleniyor" rozeti)
  useEffect(() => {
    if (!kolonVar || !doktorId) return;
    let iptal = false;
    fetch(`/api/panel/kurum-talebi?entity_id=${encodeURIComponent(doktorId)}`, { cache: 'no-store' })
      .then(r => r.ok ? r.json() : null)
      .then(j => { if (!iptal) setTalep(j?.talep || null); })
      .catch(() => {});
    return () => { iptal = true; };
  }, [doktorId, kolonVar]);

  // Arama (250 ms bekleyerek)
  useEffect(() => {
    if (!aramada) return;
    const metin = q.trim();
    if (metin.length < 2) { setSonuclar([]); setHata(''); setYukleniyor(false); return; }
    const ac = new AbortController();
    setYukleniyor(true);
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/panel/kurum-ara?q=${encodeURIComponent(metin)}&il=${encodeURIComponent(il || '')}`, { signal: ac.signal, cache: 'no-store' });
        const j = await r.json().catch(() => ({}));
        setSonuclar(Array.isArray(j.sonuclar) ? j.sonuclar : []);
        setHata(r.ok ? '' : (j.error || 'Arama yapılamadı.'));
      } catch (e: any) {
        if (e?.name !== 'AbortError') setHata('Bağlantı hatası. Tekrar deneyin.');
      } finally {
        if (!ac.signal.aborted) setYukleniyor(false);
      }
    }, 250);
    return () => { clearTimeout(t); ac.abort(); };
  }, [q, il, aramada]);

  function sec(o: KurumOzet) {
    setSecili(o);
    onDegis({ clinic_name: o.ad, kurum_tipi: kolonVar ? o.tip : null, kurum_id: kolonVar ? o.id : null });
    setAramada(false); setQ(''); setSonuclar([]); setForm(null);
  }
  function kaldir() {
    setSecili(null);
    onDegis({ clinic_name: null, kurum_tipi: null, kurum_id: null });
    setAramada(true); setForm(null);
    setTimeout(() => araKutu.current?.focus(), 0);
  }
  function aramayaGec() {
    setAramada(true); setForm(null);
    setTimeout(() => araKutu.current?.focus(), 0);
  }
  function talepFormu() {
    setFormHata('');
    setForm({ ad: q.trim(), il: IL_LISTE.includes(il) ? il : '', ilce: '', web: '' });
  }

  async function talepGonder() {
    if (!form) return;
    if (form.ad.trim().length < 3) { setFormHata('Kurumun adını yazın.'); return; }
    if (!form.il) { setFormHata('Kurumun bulunduğu ili seçin.'); return; }
    setGonderiliyor(true); setFormHata('');
    try {
      const r = await fetch('/api/panel/kurum-talebi', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entity_id: doktorId, ...form }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) { setFormHata(j.error || `Gönderilemedi (${r.status}).`); return; }
      setTalep({ id: 'yeni', ad: j.clinic_name, durum: 'bekliyor', admin_notu: null, created_at: new Date().toISOString() });
      setSecili(null);
      onDegis({ clinic_name: j.clinic_name, kurum_tipi: null, kurum_id: null });
      setForm(null); setAramada(false); setQ('');
    } catch {
      setFormHata('Bağlantı hatası. Tekrar deneyin.');
    } finally {
      setGonderiliyor(false);
    }
  }

  const inceleniyor = !bagli && !!ad && talep?.durum === 'bekliyor' && talep.ad === ad;

  return (
    <div>
      <label style={LBL} htmlFor="kurum-ara">Çalıştığı hastane / klinik</label>

      {/* Seçili kurum */}
      {!aramada && ad && (
        <div style={{ ...KUTU, flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', width: '100%' }}>
          <span style={{ width: 40, height: 40, borderRadius: 11, background: bagli ? 'rgba(26,51,94,.07)' : '#F5F5F7', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <HkIcon name={deger.kurum_tipi === 'klinik' ? 'clinic' : 'hospital'} size={22} color={bagli ? NAVY : '#86868B'} accent={bagli ? undefined : false} />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 600, color: '#1D1D1F', lineHeight: 1.35, overflowWrap: 'anywhere' }}>{ad}</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 6 }}>
              {bagli ? (
                <>
                  <Rozet renk="#067647" zemin="#ECFDF3">Kayıtlı kurum</Rozet>
                  <span style={{ fontSize: 12.5, color: '#6E6E73' }}>
                    {[turEtiketi(deger.kurum_tipi), secili?.id === deger.kurum_id ? [secili.ilce, secili.il].filter(Boolean).join(', ') : ''].filter(Boolean).join(' · ')}
                  </span>
                </>
              ) : inceleniyor ? (
                <Rozet renk="#B54708" zemin="#FFFAEB">İnceleniyor</Rozet>
              ) : kolonVar ? (
                <Rozet renk="#6E6E73" zemin="#F5F5F7">Listeden seçilmedi</Rozet>
              ) : null}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
            <button type="button" style={DUGME} onClick={aramayaGec}>{bagli ? 'Değiştir' : 'Listeden seç'}</button>
            <button type="button" style={{ ...DUGME, color: '#6E6E73' }} onClick={kaldir}>Kaldır</button>
          </div>
          </div>
          {!bagli && kolonVar && (
            <p className="pf-ipucu" style={{ margin: 0 }}>
              {inceleniyor
                ? 'Kurum talebiniz Hekimhane ekibinde. Kurum doğrulanınca profilinize bağlanır ve kurumun hekim listesinde görünürsünüz; o zamana kadar ad profilinizde bağlantısız yazar.'
                : 'Bu ad kayıtlı bir kuruma bağlı değil, bu yüzden kurumun hekim listesinde görünmüyorsunuz. Listeden seçin ya da kurumu bize bildirin.'}
            </p>
          )}
        </div>
      )}

      {/* Arama */}
      {aramada && !form && (
        <div>
          <div style={{ position: 'relative' }}>
            <span aria-hidden style={{ position: 'absolute', left: 14, top: 13, display: 'flex', pointerEvents: 'none' }}>
              <HkIcon name="search" size={20} color="#86868B" accent={false} />
            </span>
            <input id="kurum-ara" ref={araKutu} value={q} onChange={e => setQ(e.target.value)} autoComplete="off"
              placeholder="Hastane ya da klinik adı yazın" style={{ ...INP, paddingLeft: 44 }}
              onFocus={e => odak(e, true)} onBlur={e => odak(e, false)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (sonuclar[0]) sec(sonuclar[0]); } if (e.key === 'Escape' && ad) setAramada(false); }} />
          </div>

          {q.trim().length >= 2 && (
            <div role="listbox" aria-label="Kayıtlı kurumlar" style={{ marginTop: 8, border: '1px solid #E5E5EA', borderRadius: 14, background: 'white', overflow: 'hidden' }}>
              {yukleniyor && !sonuclar.length && <div style={{ padding: '14px 16px', fontSize: 14, color: '#6E6E73' }}>Aranıyor…</div>}
              {!yukleniyor && !sonuclar.length && !hata && <div style={{ padding: '14px 16px', fontSize: 14, color: '#6E6E73' }}>Bu adla kayıtlı kurum bulunamadı.</div>}
              {hata && <div style={{ padding: '14px 16px', fontSize: 14, color: '#B42318' }}>{hata}</div>}
              {sonuclar.map((o, i) => (
                <button key={`${o.tip}:${o.id}`} type="button" role="option" aria-selected={false} onClick={() => sec(o)}
                  style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 12, padding: '11px 16px', background: 'white', border: 'none', borderTop: i ? '0.5px solid #E5E5EA' : 'none', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit' }}
                  onMouseEnter={e => (e.currentTarget.style.background = '#F5F7FA')} onMouseLeave={e => (e.currentTarget.style.background = 'white')}>
                  <HkIcon name={o.tip === 'klinik' ? 'clinic' : 'hospital'} size={20} color={NAVY} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 14.5, fontWeight: 500, color: '#1D1D1F', overflowWrap: 'anywhere' }}>{o.ad}</span>
                    <span style={{ display: 'block', fontSize: 12.5, color: '#6E6E73', marginTop: 2 }}>
                      {[o.tip === 'hastane' ? (o.tur ? `${o.tur} hastane` : 'Hastane') : (o.tur || 'Klinik'), [o.ilce, o.il].filter(Boolean).join(', ')].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                </button>
              ))}
              {kolonVar && (
                <div style={{ padding: '12px 16px', borderTop: '0.5px solid #E5E5EA', background: '#FBFBFD', fontSize: 13.5, color: '#424245' }}>
                  Çalıştığınız kurum listede yok mu?{' '}
                  <button type="button" style={BAG} onClick={talepFormu}>Bize bildirin</button>
                </div>
              )}
            </div>
          )}
          {q.trim().length < 2 && (
            <p className="pf-ipucu">
              Kayıtlı hastane ve klinikler arasından seçin; böylece kurumun Hekimhane sayfasındaki hekim listesinde görünürsünüz.
              {ad && <> {' '}<button type="button" style={BAG} onClick={() => setAramada(false)}>Vazgeç</button></>}
            </p>
          )}
        </div>
      )}

      {/* Listede olmayan kurum → talep */}
      {form && (
        <div style={{ border: '1px solid #E5E5EA', borderRadius: 14, background: '#FBFBFD', padding: 16 }}>
          <div style={{ fontSize: 15, fontWeight: 600, color: '#1D1D1F' }}>Kurumunuzu bildirin</div>
          <p className="pf-ipucu" style={{ marginTop: 4 }}>
            Hekimhane ekibi kurumu doğrulayıp kaydeder ve profilinize bağlar. O zamana kadar kurum adı profilinizde bağlantısız görünür.
          </p>
          <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
            <div>
              <label style={LBL} htmlFor="kurum-talep-ad">Kurumun tam adı</label>
              <input id="kurum-talep-ad" value={form.ad} maxLength={120} placeholder="Örn. Özel Xyz Hastanesi" style={INP}
                onChange={e => setForm({ ...form, ad: e.target.value })} onFocus={e => odak(e, true)} onBlur={e => odak(e, false)} />
            </div>
            <div className="pf-izgara">
              <div><label style={LBL}>İl</label>
                <SecimKutusu baslik="Kurumun ili" placeholder="İl seçin" value={form.il} secenekler={IL_LISTE}
                  onChange={v => setForm({ ...form, il: v, ilce: v === form.il ? form.ilce : '' })} />
              </div>
              <div><label style={LBL}>İlçe <span style={{ fontWeight: 400, color: '#86868B' }}>(isteğe bağlı)</span></label>
                <SecimKutusu baslik={form.il ? `${form.il} ilçeleri` : 'İlçe'} placeholder={form.il ? 'İlçe seçin' : 'Önce il seçin'}
                  value={form.ilce} secenekler={ILCELER(form.il)} disabled={!form.il} arama={ILCELER(form.il).length > 10}
                  onChange={v => setForm({ ...form, ilce: v })} />
              </div>
            </div>
            <div>
              <label style={LBL} htmlFor="kurum-talep-web">Kurumun web sitesi <span style={{ fontWeight: 400, color: '#86868B' }}>(isteğe bağlı)</span></label>
              <input id="kurum-talep-web" type="url" value={form.web} placeholder="https://" style={INP}
                onChange={e => setForm({ ...form, web: e.target.value })} onFocus={e => odak(e, true)} onBlur={e => odak(e, false)} />
            </div>
          </div>
          {formHata && <p role="alert" style={{ margin: '10px 0 0', fontSize: 13.5, color: '#B42318' }}>{formHata}</p>}
          <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
            <button type="button" style={{ ...ANA_DUGME, padding: '10px 18px', fontSize: 14, opacity: gonderiliyor ? 0.6 : 1 }} disabled={gonderiliyor} onClick={talepGonder}>
              {gonderiliyor ? 'Gönderiliyor…' : 'Talebi gönder'}
            </button>
            <button type="button" style={{ ...DUGME, padding: '10px 18px', fontSize: 14 }} onClick={() => setForm(null)}>Vazgeç</button>
          </div>
        </div>
      )}

      {!aramada && !ad && !form && (
        <button type="button" style={DUGME} onClick={aramayaGec}>Kurum seçin</button>
      )}
    </div>
  );
}

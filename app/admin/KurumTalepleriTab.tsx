'use client';

/**
 * Admin → Kurum Talepleri
 * Hekim çalıştığı hastane/kliniği panelde listede bulamayınca talep açar. Burada:
 *   Eşleştir (olası eşleşmeler ya da elle arama) · Yeni kurum oluştur · Reddet.
 * Eşleştirilen/oluşturulan kuruma hekim bağlanır ve kurumun hekim listesinde görünür.
 * Veri: /api/admin/kurum-talepleri · kurallar: lib/kurum.ts, lib/kurum-sunucu.ts
 */

import { useCallback, useEffect, useState } from 'react';
import { C, YUZEY } from './tema';
import { IL_LISTE } from '@/lib/tr-il-ilce';
import { KURUM_TALEP_DURUM, type KurumOzet, type KurumTalepDurum } from '@/lib/kurum';

interface Doktor { id: string; ad: string; soyad: string; unvan: string | null; spec: string | null; il: string | null; ilce: string | null; slug: string | null; clinic_name: string | null; kurum_id: string | null }
interface Talep {
  id: string; doktor_id: string; ad: string; il: string | null; ilce: string | null; web: string | null;
  talep_eden: string | null; durum: KurumTalepDurum; admin_notu: string | null; created_at: string; karar_at: string | null;
  doktor: Doktor | null; oneriler: (KurumOzet & { benzerlik: number })[]; sonuc: KurumOzet | null;
}

const tarih = (s?: string | null) => (s ? new Date(s).toLocaleString('tr', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const yer = (o: { il?: string | null; ilce?: string | null }) => [o.ilce, o.il].filter(Boolean).join(', ');
const turYazi = (o: KurumOzet) => (o.tip === 'hastane' ? (o.tur ? `${o.tur} hastane` : 'Hastane') : (o.tur || 'Klinik'));
const DURUM_RENK: Record<KurumTalepDurum, string> = { bekliyor: C.amber, eslesti: C.green, olusturuldu: C.green, reddedildi: C.muted };

const inp: React.CSSProperties = { width: '100%', boxSizing: 'border-box', padding: '9px 11px', borderRadius: 9, border: `1px solid ${C.border}`, background: C.card, color: C.text, fontSize: 13.5, fontFamily: 'inherit' };

function Dugme({ children, onClick, tur = 'cerceve', disabled }: { children: React.ReactNode; onClick: () => void; tur?: 'dolu' | 'cerceve' | 'tehlike'; disabled?: boolean }) {
  const s: React.CSSProperties = tur === 'dolu' ? { background: C.navy, color: 'white', border: `1px solid ${C.navy}` }
    : tur === 'tehlike' ? { background: C.card, color: C.red, border: `1px solid ${C.border}` }
    : { background: C.card, color: C.text, border: `1px solid ${C.border}` };
  return (
    <button type="button" disabled={disabled} onClick={onClick}
      style={{ ...s, fontSize: 12.5, fontWeight: 600, padding: '7px 12px', borderRadius: 9, cursor: disabled ? 'default' : 'pointer', fontFamily: 'inherit', opacity: disabled ? 0.55 : 1, whiteSpace: 'nowrap' }}>
      {children}
    </button>
  );
}

function KurumSatiri({ o, sag }: { o: KurumOzet & { benzerlik?: number }; sag?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderTop: `1px solid ${C.border}` }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13.5, fontWeight: 600, color: C.text }}>
          {o.href ? <a href={o.href} target="_blank" rel="noopener" style={{ color: C.text, textDecoration: 'none' }}>{o.ad}</a> : o.ad}
          <span style={{ fontWeight: 400, color: C.dim, fontSize: 12 }}> · {o.id}</span>
        </div>
        <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>
          {[turYazi(o), yer(o), typeof o.benzerlik === 'number' ? `benzerlik %${Math.round(o.benzerlik * 100)}` : ''].filter(Boolean).join(' · ')}
        </div>
      </div>
      {sag}
    </div>
  );
}

export default function KurumTalepleriTab({ onChanged }: { onChanged: () => void }) {
  const [talepler, setTalepler] = useState<Talep[]>([]);
  const [migration, setMigration] = useState(true);
  const [loading, setLoading] = useState(true);
  const [filtre, setFiltre] = useState<'bekliyor' | 'sonuc'>('bekliyor');
  const [busy, setBusy] = useState<string | null>(null);
  const [sonuc, setSonuc] = useState<{ ok: boolean; text: string } | null>(null);
  const [bildir, setBildir] = useState(true);
  const [panel, setPanel] = useState<Record<string, 'ara' | 'olustur' | 'reddet' | undefined>>({});
  const [ara, setAra] = useState<Record<string, { q: string; sonuclar: KurumOzet[]; yukleniyor: boolean }>>({});
  const [yeni, setYeni] = useState<Record<string, { tip: 'hastane' | 'klinik'; ad: string; il: string; ilce: string; tur: string }>>({});
  const [notlar, setNotlar] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    const d = await fetch('/api/admin/kurum-talepleri', { cache: 'no-store' }).then(r => r.json()).catch(() => null);
    setTalepler(d?.talepler || []);
    setMigration(d?.migration !== false);
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function gonder(body: Record<string, unknown>, id: string, onay?: string) {
    if (onay && !window.confirm(onay)) return;
    setBusy(id); setSonuc(null);
    try {
      const r = await fetch('/api/admin/kurum-talepleri', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, talepId: id, bildir }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        setSonuc({ ok: true, text: d.kurum ? `Hekim "${d.kurum.ad}" kurumuna bağlandı.` : 'Talep reddedildi.' });
        setPanel(p => ({ ...p, [id]: undefined }));
        await load(); onChanged();
      } else setSonuc({ ok: false, text: d.error || 'İşlem başarısız' });
    } catch { setSonuc({ ok: false, text: 'Bağlantı hatası.' }); }
    setBusy(null);
  }

  async function elleAra(t: Talep, q: string) {
    setAra(p => ({ ...p, [t.id]: { q, sonuclar: p[t.id]?.sonuclar || [], yukleniyor: true } }));
    const d = await fetch(`/api/admin/kurum-talepleri?ara=${encodeURIComponent(q)}&il=${encodeURIComponent(t.il || '')}`, { cache: 'no-store' })
      .then(r => r.json()).catch(() => null);
    setAra(p => ({ ...p, [t.id]: { q, sonuclar: d?.sonuclar || [], yukleniyor: false } }));
  }

  const eslestirDugmesi = (t: Talep, o: KurumOzet) => (
    <Dugme tur="dolu" disabled={busy === t.id}
      onClick={() => gonder({ aksiyon: 'eslestir', kurumTipi: o.tip, kurumId: o.id }, t.id, `${hekimAdi(t)} → "${o.ad}" (${o.id}) ile eşleştirilsin mi?`)}>
      Bununla eşleştir
    </Dugme>
  );
  const hekimAdi = (t: Talep) => t.doktor ? [t.doktor.unvan, t.doktor.ad, t.doktor.soyad].filter(Boolean).join(' ') : t.doktor_id;

  const bekleyen = talepler.filter(t => t.durum === 'bekliyor');
  const sonuclanan = talepler.filter(t => t.durum !== 'bekliyor');
  const liste = filtre === 'bekliyor' ? bekleyen : sonuclanan;

  return (
    <div style={{ maxWidth: 980 }}>
      <div style={{ marginBottom: 18 }}>
        <h1 style={{ fontSize: 24, fontWeight: 600, color: C.text, margin: 0 }}>Kurum Talepleri</h1>
        <p style={{ fontSize: 13.5, color: C.muted, margin: '6px 0 0', lineHeight: 1.55 }}>
          Hekim çalıştığı hastane ya da kliniği panelde listede bulamadığında buraya düşer. Önce olası eşleşmelere bakın:
          aynı kurum farklı adla kayıtlı olabilir. Eşleştirilen hekim o kurumun hekim listesinde görünür.
        </p>
      </div>

      {!migration && (
        <div style={{ ...YUZEY.kart, padding: 16, marginBottom: 16, borderColor: C.red, color: C.red, fontSize: 13.5 }}>
          Veritabanı hazır değil: <code>supabase/migrations/2026-11-27_hekim_kurum_bagi.sql</code> Supabase SQL Editor'da çalıştırılmalı.
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        {([['bekliyor', `Bekleyen (${bekleyen.length})`], ['sonuc', `Sonuçlanan (${sonuclanan.length})`]] as const).map(([k, e]) => (
          <button key={k} type="button" onClick={() => setFiltre(k)}
            style={{ fontSize: 13, fontWeight: 600, padding: '7px 14px', borderRadius: 999, border: `1px solid ${filtre === k ? C.navy : C.border}`, background: filtre === k ? 'rgba(26,51,94,.08)' : C.card, color: filtre === k ? C.navy : C.text, cursor: 'pointer', fontFamily: 'inherit' }}>
            {e}
          </button>
        ))}
        <label style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: C.muted, cursor: 'pointer' }}>
          <input type="checkbox" checked={bildir} onChange={e => setBildir(e.target.checked)} /> Sonucu hekime e-postayla bildir
        </label>
      </div>

      {sonuc && (
        <div style={{ ...YUZEY.kart, padding: '10px 14px', marginBottom: 12, fontSize: 13.5, color: sonuc.ok ? C.green : C.red }}>{sonuc.text}</div>
      )}

      {loading ? <div style={{ color: C.muted, fontSize: 14 }}>Yükleniyor…</div>
        : !liste.length ? <div style={{ ...YUZEY.kart, padding: 24, color: C.muted, fontSize: 14 }}>{filtre === 'bekliyor' ? 'Bekleyen kurum talebi yok.' : 'Henüz sonuçlanan talep yok.'}</div>
        : liste.map(t => {
          const p = panel[t.id];
          const y = yeni[t.id] || { tip: 'hastane' as const, ad: t.ad, il: t.il || '', ilce: t.ilce || '', tur: '' };
          const a = ara[t.id];
          return (
            <div key={t.id} style={{ ...YUZEY.kart, marginBottom: 12, overflow: 'hidden' }}>
              <div style={{ padding: '14px 16px', display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                <div style={{ flex: '1 1 320px', minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 16, fontWeight: 600, color: C.text }}>{t.ad}</span>
                    <span style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '.4px', color: DURUM_RENK[t.durum], border: `1px solid ${DURUM_RENK[t.durum]}`, borderRadius: 999, padding: '2px 8px' }}>
                      {KURUM_TALEP_DURUM[t.durum].toLocaleUpperCase('tr-TR')}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: C.muted, marginTop: 4 }}>
                    {[yer(t), t.web ? <a key="w" href={t.web} target="_blank" rel="noopener noreferrer" style={{ color: C.navy }}>{t.web}</a> : null]
                      .filter(Boolean).map((x, i) => <span key={i}>{i ? ' · ' : ''}{x}</span>)}
                  </div>
                  <div style={{ fontSize: 13, color: C.text, marginTop: 8 }}>
                    Hekim:{' '}
                    {t.doktor?.slug
                      ? <a href={`/doktorlar/${t.doktor.slug}`} target="_blank" rel="noopener" style={{ color: C.navy, fontWeight: 600 }}>{hekimAdi(t)}</a>
                      : <strong>{hekimAdi(t)}</strong>}
                    {t.doktor?.spec ? ` · ${t.doktor.spec}` : ''}{t.doktor ? ` · ${yer(t.doktor)}` : ''}
                  </div>
                  <div style={{ fontSize: 12, color: C.dim, marginTop: 4 }}>
                    {tarih(t.created_at)}{t.talep_eden ? ` · ${t.talep_eden}` : ''}{t.karar_at ? ` · karar: ${tarih(t.karar_at)}` : ''}
                  </div>
                  {t.sonuc && <div style={{ fontSize: 13, color: C.green, marginTop: 6 }}>Bağlandı: {t.sonuc.href ? <a href={t.sonuc.href} target="_blank" rel="noopener" style={{ color: C.green, fontWeight: 600 }}>{t.sonuc.ad}</a> : t.sonuc.ad} ({t.sonuc.id})</div>}
                  {t.admin_notu && <div style={{ fontSize: 12.5, color: C.muted, marginTop: 6 }}>Not: {t.admin_notu}</div>}
                </div>
                {t.durum === 'bekliyor' && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <Dugme onClick={() => { setPanel(x => ({ ...x, [t.id]: p === 'ara' ? undefined : 'ara' })); if (!a) elleAra(t, t.ad); }}>Elle ara</Dugme>
                    <Dugme onClick={() => setPanel(x => ({ ...x, [t.id]: p === 'olustur' ? undefined : 'olustur' }))}>Yeni kurum oluştur</Dugme>
                    <Dugme tur="tehlike" onClick={() => setPanel(x => ({ ...x, [t.id]: p === 'reddet' ? undefined : 'reddet' }))}>Reddet</Dugme>
                  </div>
                )}
              </div>

              {t.durum === 'bekliyor' && (
                <div style={{ background: C.soft }}>
                  <div style={{ ...YUZEY.bolumBasligi, padding: '10px 12px 6px' }}>Olası eşleşmeler</div>
                  {t.oneriler.length
                    ? t.oneriler.map(o => <KurumSatiri key={`${o.tip}:${o.id}`} o={o} sag={eslestirDugmesi(t, o)} />)
                    : <div style={{ padding: '4px 12px 12px', fontSize: 13, color: C.muted }}>Benzer adlı kayıtlı kurum bulunamadı.</div>}
                </div>
              )}

              {p === 'ara' && (
                <div style={{ padding: 12, borderTop: `1px solid ${C.border}` }}>
                  <input style={inp} defaultValue={a?.q ?? t.ad} placeholder="Kurum adı"
                    onKeyDown={e => { if (e.key === 'Enter') elleAra(t, (e.target as HTMLInputElement).value); }} />
                  <div style={{ fontSize: 12, color: C.dim, margin: '6px 0' }}>Enter ile arayın · her kelime adın bir kelimesinin başında geçmeli</div>
                  {a?.yukleniyor ? <div style={{ fontSize: 13, color: C.muted }}>Aranıyor…</div>
                    : a && !a.sonuclar.length ? <div style={{ fontSize: 13, color: C.muted }}>Sonuç yok.</div>
                    : (a?.sonuclar || []).map(o => <KurumSatiri key={`${o.tip}:${o.id}`} o={o} sag={eslestirDugmesi(t, o)} />)}
                </div>
              )}

              {p === 'olustur' && (
                <div style={{ padding: 12, borderTop: `1px solid ${C.border}`, display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
                  <label style={{ fontSize: 12, color: C.muted }}>Tür
                    <select style={inp} value={y.tip} onChange={e => setYeni(x => ({ ...x, [t.id]: { ...y, tip: e.target.value as 'hastane' | 'klinik' } }))}>
                      <option value="hastane">Hastane</option>
                      <option value="klinik">Klinik / Poliklinik / Tıp merkezi</option>
                    </select>
                  </label>
                  <label style={{ fontSize: 12, color: C.muted, gridColumn: '1 / -1' }}>Resmî ad
                    <input style={inp} value={y.ad} onChange={e => setYeni(x => ({ ...x, [t.id]: { ...y, ad: e.target.value } }))} />
                  </label>
                  <label style={{ fontSize: 12, color: C.muted }}>İl
                    <select style={inp} value={y.il} onChange={e => setYeni(x => ({ ...x, [t.id]: { ...y, il: e.target.value } }))}>
                      <option value="">Seçin</option>
                      {IL_LISTE.map(il => <option key={il} value={il}>{il}</option>)}
                    </select>
                  </label>
                  <label style={{ fontSize: 12, color: C.muted }}>İlçe
                    <input style={inp} value={y.ilce} onChange={e => setYeni(x => ({ ...x, [t.id]: { ...y, ilce: e.target.value } }))} />
                  </label>
                  <label style={{ fontSize: 12, color: C.muted }}>Alt tür (isteğe bağlı)
                    <input style={inp} value={y.tur} placeholder={y.tip === 'hastane' ? 'Özel / Devlet / Üniversite' : 'Klinik / Poliklinik'}
                      onChange={e => setYeni(x => ({ ...x, [t.id]: { ...y, tur: e.target.value } }))} />
                  </label>
                  <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <Dugme tur="dolu" disabled={busy === t.id}
                      onClick={() => gonder({ aksiyon: 'olustur', kurumTipi: y.tip, ad: y.ad, il: y.il, ilce: y.ilce, tur: y.tur }, t.id,
                        `"${y.ad}" yeni ${y.tip === 'hastane' ? 'hastane' : 'klinik'} kaydı olarak oluşturulup hekim bağlansın mı? Önce olası eşleşmelere baktığınızdan emin olun.`)}>
                      Oluştur ve bağla
                    </Dugme>
                    <span style={{ fontSize: 12, color: C.muted }}>Kayıt sahipsiz açılır, telefon boş kalır; kurum sonradan profilini sahiplenebilir.</span>
                  </div>
                </div>
              )}

              {p === 'reddet' && (
                <div style={{ padding: 12, borderTop: `1px solid ${C.border}`, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <input style={{ ...inp, flex: '1 1 300px', width: 'auto' }} placeholder="Hekime not (isteğe bağlı)" value={notlar[t.id] || ''}
                    onChange={e => setNotlar(x => ({ ...x, [t.id]: e.target.value }))} />
                  <Dugme tur="tehlike" disabled={busy === t.id}
                    onClick={() => gonder({ aksiyon: 'reddet', not: notlar[t.id] || '' }, t.id, 'Talep reddedilsin mi? Hekimin profilindeki bu kurum adı kaldırılır.')}>
                    Reddet
                  </Dugme>
                </div>
              )}
            </div>
          );
        })}
    </div>
  );
}

'use client';

/**
 * Admin → Pazarlama: sahiplenilmiş profil sahiplerine şablonlu e-posta.
 * Şablon seç → liste kendiliğinden çıkar → işaret kaldırarak kişi çıkar → herhangi birinin e-postasını
 * birebir önizle → kendine deneme → "N kişiye gönder" onayı → 10'luk parçalarla gönderim + ilerleme.
 * Önizleme = giden e-posta (lib/pazarlama-sablonlari.ts → epostaOlustur). Alıcı adresi sunucuda
 * claim id'den çözülür; buradaki adresler yalnız gösterim. Sunucu: /api/admin/pazarlama → lib/pazarlama.ts
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { C } from './tema';
import {
  PAZARLAMA_SABLONLARI, PAZARLAMA_SINIR, YER_TUTUCULAR, YER_TUTUCU_ACIKLAMA,
  epostaOlustur, metniDogrula, sablonBul, type SablonKod,
} from '@/lib/pazarlama-sablonlari';
import type { Alici } from '@/lib/pazarlama-alicilar';
import type { KampanyaOzeti } from '@/lib/pazarlama';

interface Durum { alicilar: Alici[]; kampanyalar: KampanyaOzeti[]; migration: boolean; gunlukKalan: number; gunlukSinir: number }
interface Ilerleme { kampanyaId: string; toplam: number; gonderildi: number; atlandi: number; hata: number; bitti: boolean; durdu: string | null; son: string | null }

const API = '/api/admin/pazarlama';
const gun = (s: string) => new Date(s).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', timeZone: 'Europe/Istanbul' });
const tarihSaat = (s: string) => new Date(s).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' });

function Ikon({ d, size = 15 }: { d: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}
const I = {
  mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M22 6l-10 7L2 6',
  send: 'M22 2 11 13 M22 2l-7 20-4-9-9-4 20-7z',
  geri: 'M3 12a9 9 0 1 0 3-6.7L3 8 M3 3v5h5',
  ara: 'M21 21l-6-6m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  uyari: 'M12 9v4 M12 17h.01 M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z',
};

async function istek<T>(govde?: object, sablon?: string): Promise<T> {
  const res = govde
    ? await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde) })
    : await fetch(`${API}?sablon=${encodeURIComponent(sablon || '')}`, { cache: 'no-store' });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || `HTTP ${res.status}`);
  return j as T;
}

const btn = (birincil = false): React.CSSProperties => ({
  display: 'inline-flex', alignItems: 'center', gap: 7, padding: '9px 14px', borderRadius: 10, cursor: 'pointer',
  fontFamily: 'inherit', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap',
  border: birincil ? `1px solid ${C.navy}` : `1px solid ${C.border}`,
  background: birincil ? C.navy : C.card, color: birincil ? '#fff' : C.text,
});
const rozet = (renk: string): React.CSSProperties => ({
  fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 7, whiteSpace: 'nowrap',
  background: `${renk}1A`, color: renk,
});
const kart: React.CSSProperties = { background: C.card, border: `1px solid ${C.border}`, borderRadius: 16 };
const bolum: React.CSSProperties = { fontSize: 11, fontWeight: 600, letterSpacing: '.6px', textTransform: 'uppercase', color: C.muted };

export default function PazarlamaTab() {
  const [kod, setKod] = useState<SablonKod>('halhatir');
  const sablon = sablonBul(kod)!;
  const [konu, setKonu] = useState(sablon.konu);
  const [metin, setMetin] = useState(sablon.metin);
  const [durum, setDurum] = useState<Durum | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hataMesaji, setHataMesaji] = useState<string | null>(null);
  const [secili, setSecili] = useState<Set<string>>(new Set());
  const [onizlenen, setOnizlenen] = useState<string | null>(null);
  const [arama, setArama] = useState('');
  const [bilgi, setBilgi] = useState<{ tur: 'ok' | 'hata'; metin: string } | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const [onay, setOnay] = useState(false);
  const [ilerleme, setIlerleme] = useState<Ilerleme | null>(null);
  /** Kampanya açılıyor ya da kalanlar okunuyor: ikinci tıklama ikinci kampanya açmasın */
  const [baslatiliyor, setBaslatiliyor] = useState(false);
  const durdurRef = useRef(false);

  const yukle = useCallback(async (k: SablonKod) => {
    setYukleniyor(true); setHataMesaji(null);
    try {
      const d = await istek<Durum>(undefined, k);
      setDurum(d);
      setSecili(new Set(d.alicilar.filter(a => a.varsayilanSecili).map(a => a.claimId)));
      setOnizlenen(p => (p && d.alicilar.some(a => a.claimId === p)) ? p : (d.alicilar[0]?.claimId ?? null));
    } catch (e: any) {
      setHataMesaji(e?.message || 'Liste yüklenemedi.');
    }
    setYukleniyor(false);
  }, []);

  useEffect(() => { yukle(kod); }, [kod, yukle]);

  // Gönderim sürerken sayfadan çıkma uyarısı
  useEffect(() => {
    if (!ilerleme || ilerleme.bitti) return;
    const f = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', f);
    return () => window.removeEventListener('beforeunload', f);
  }, [ilerleme]);

  function sablonSec(k: SablonKod) {
    if (baslatiliyor || (ilerleme && !ilerleme.bitti)) return;
    const s = sablonBul(k)!;
    setKod(k); setKonu(s.konu); setMetin(s.metin); setOnay(false); setBilgi(null); setIlerleme(null); setSecili(new Set());
  }

  const dogrulama = metniDogrula(konu, metin);
  const alicilar = durum?.alicilar || [];
  const gorunen = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr');
    if (!q) return alicilar;
    return alicilar.filter(a => `${a.ad || ''} ${a.email} ${a.profil}`.toLocaleLowerCase('tr').includes(q));
  }, [alicilar, arama]);
  const seciliListe = alicilar.filter(a => secili.has(a.claimId) && a.secilebilir);
  const secilebilirSayi = alicilar.filter(a => a.secilebilir).length;
  const onizlemeKisi = alicilar.find(a => a.claimId === onizlenen) || null;
  const onizleme = useMemo(() => onizlemeKisi
    ? epostaOlustur({ sablon, konu, metin, iptalUrl: '#' }, onizlemeKisi.degerler)
    : null, [onizlemeKisi, sablon, konu, metin]);
  const gonderiyor = baslatiliyor || (!!ilerleme && !ilerleme.bitti);

  function hepsi(sec: boolean) {
    setSecili(sec ? new Set(alicilar.filter(a => a.secilebilir).map(a => a.claimId)) : new Set());
  }
  function degistir(id: string) {
    setSecili(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }

  async function deneme() {
    if (!onizlemeKisi || dogrulama) return;
    setMesgul(true); setBilgi(null);
    try {
      const r = await istek<{ mesaj: string }>({ aksiyon: 'deneme', sablon: kod, konu, metin, claimId: onizlemeKisi.claimId });
      setBilgi({ tur: 'ok', metin: r.mesaj });
    } catch (e: any) { setBilgi({ tur: 'hata', metin: e?.message || 'Deneme gönderilemedi.' }); }
    setMesgul(false);
  }

  async function istemiyor(a: Alici) {
    if (!window.confirm(`${a.email} bu bölümden bir daha e-posta almasın mı? (Randevu bildirimleri etkilenmez.)`)) return;
    setMesgul(true);
    try {
      const r = await istek<{ mesaj: string }>({ aksiyon: 'ret', email: a.email });
      setBilgi({ tur: 'ok', metin: r.mesaj });
      await yukle(kod);
    } catch (e: any) { setBilgi({ tur: 'hata', metin: e?.message || 'Kaydedilemedi.' }); }
    setMesgul(false);
  }

  /** claimIdler'i 10'luk parçalarla sırayla gönderir; durdu gelirse ya da kullanıcı durdurursa keser. */
  async function parcalarlaGonder(kampanyaId: string, idler: string[], baslangicAtlandi = 0) {
    durdurRef.current = false;
    const ilk: Ilerleme = { kampanyaId, toplam: idler.length, gonderildi: 0, atlandi: baslangicAtlandi, hata: 0, bitti: false, durdu: null, son: null };
    setIlerleme(ilk);
    let ilr = ilk;
    for (let i = 0; i < idler.length; i += PAZARLAMA_SINIR.parca) {
      if (durdurRef.current) { ilr = { ...ilr, durdu: 'Durdurdunuz. Kalanlar "Kalanlara devam et" ile gönderilebilir.' }; break; }
      try {
        const r = await istek<{ gonderildi: number; atlandi: { claimId: string; neden: string }[]; hatalar: { claimId: string; hata: string }[]; durdu: null | 'gunluk_sinir' | 'kota' }>(
          { aksiyon: 'gonder', kampanyaId, claimIdler: idler.slice(i, i + PAZARLAMA_SINIR.parca) });
        ilr = {
          ...ilr, gonderildi: ilr.gonderildi + r.gonderildi, atlandi: ilr.atlandi + r.atlandi.length, hata: ilr.hata + r.hatalar.length,
          son: r.hatalar[0]?.hata || r.atlandi[0]?.neden || ilr.son,
        };
        setIlerleme(ilr);
        if (r.durdu === 'gunluk_sinir') { ilr = { ...ilr, durdu: `Günlük gönderim sınırına (${durum?.gunlukSinir ?? 60}) ulaşıldı. Kalanlar yarın "Kalanlara devam et" ile gider.` }; break; }
        if (r.durdu === 'kota') { ilr = { ...ilr, durdu: `E-posta servisi gönderimi durdurdu: ${r.hatalar[0]?.hata || 'kota'}. Kalanlar sonra "Kalanlara devam et" ile gider.` }; break; }
      } catch (e: any) {
        ilr = { ...ilr, durdu: `Bağlantı hatası: ${e?.message || 'bilinmiyor'}. Kalanlar "Kalanlara devam et" ile gönderilebilir.` };
        break;
      }
    }
    setIlerleme({ ...ilr, bitti: true });
    await yukle(kod);
  }

  async function gonder() {
    if (gonderiyor) return;
    setBaslatiliyor(true); setOnay(false); setBilgi(null);
    let r: { kampanyaId: string; claimIdler: string[]; atlandi: { claimId: string; neden: string }[] };
    try {
      r = await istek({ aksiyon: 'kampanya', sablon: kod, konu, metin, claimIdler: seciliListe.map(a => a.claimId) });
    } catch (e: any) {
      setBaslatiliyor(false); setBilgi({ tur: 'hata', metin: e?.message || 'Gönderim başlatılamadı.' });
      return;
    }
    setBaslatiliyor(false);
    await parcalarlaGonder(r.kampanyaId, r.claimIdler, r.atlandi.length);
  }

  async function devamEt(k: KampanyaOzeti) {
    if (gonderiyor) return;
    setBaslatiliyor(true); setBilgi(null);
    let idler: string[];
    try {
      idler = (await istek<{ claimIdler: string[] }>({ aksiyon: 'kalanlar', kampanyaId: k.id })).claimIdler;
    } catch (e: any) {
      setBaslatiliyor(false); setBilgi({ tur: 'hata', metin: e?.message || 'Devam edilemedi.' });
      return;
    }
    setBaslatiliyor(false);
    if (!idler.length) { setBilgi({ tur: 'ok', metin: 'Bu kampanyada gönderilmemiş kimse kalmadı.' }); await yukle(kod); return; }
    await parcalarlaGonder(k.id, idler);
  }

  const kalanUyari = durum && seciliListe.length > durum.gunlukKalan;

  return (
    <div>
      {/* Başlık */}
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, color: C.text, margin: 0, letterSpacing: '-0.2px' }}>Pazarlama</h2>
        <p style={{ fontSize: 13, color: C.muted, marginTop: 4, maxWidth: 760, lineHeight: 1.55 }}>
          Profilini sahiplenmiş doktor ve kliniklere adlarıyla e-posta. Siz onay vermeden hiçbir e-posta gitmez.
          Tanıtım e-postaları yalnız ticari e-posta onayı verenlere gider; e-posta almak istemeyenler listede görünmez.
        </p>
      </div>

      {durum && !durum.migration && (
        <div style={{ ...kart, borderColor: `${C.amber}66`, background: '#FFF8EC', padding: '12px 16px', marginBottom: 16, display: 'flex', gap: 10, color: '#7A4B00', fontSize: 13, lineHeight: 1.55 }}>
          <span style={{ color: C.amber, marginTop: 1 }}><Ikon d={I.uyari} /></span>
          <span><b>Tablolar kurulmamış.</b> supabase/migrations/2026-11-24_pazarlama.sql dosyasını Supabase SQL Editor&apos;da çalıştırın. O zamana kadar yalnız &quot;Kendime deneme gönder&quot; çalışır.</span>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '260px minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        {/* Şablonlar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ ...bolum, margin: '2px 2px 4px' }}>Şablonlar</div>
          {PAZARLAMA_SABLONLARI.map(s => {
            const aktif = s.kod === kod;
            return (
              <button key={s.kod} onClick={() => sablonSec(s.kod)} disabled={gonderiyor}
                style={{ textAlign: 'left', padding: '12px 14px', borderRadius: 12, cursor: gonderiyor ? 'default' : 'pointer', fontFamily: 'inherit',
                  border: aktif ? `1.5px solid ${C.navy}` : `1px solid ${C.border}`, background: aktif ? '#F3F6FB' : C.card }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: C.text }}>{s.ad}</span>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 6 }}>
                  <span style={rozet(s.tur === 'hizmet' ? C.green : C.amber)}>{s.tur === 'hizmet' ? 'Hizmet' : 'Tanıtım'}</span>
                  {aktif && durum && !yukleniyor && <span style={{ fontSize: 11.5, color: C.muted }}>{secilebilirSayi} kişi</span>}
                </div>
                <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.45 }}>{s.aciklama}</div>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          {/* Metin */}
          <div style={{ ...kart, padding: 18 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div style={bolum}>E-posta metni</div>
              <button onClick={() => { setKonu(sablon.konu); setMetin(sablon.metin); }} disabled={gonderiyor} style={{ ...btn(), padding: '6px 10px', fontSize: 12 }}>
                <Ikon d={I.geri} size={13} /> Şablon metnine dön
              </button>
            </div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: C.muted, marginBottom: 5 }}>Konu</label>
            <input value={konu} onChange={e => setKonu(e.target.value)} disabled={gonderiyor} maxLength={PAZARLAMA_SINIR.konuMax}
              style={{ width: '100%', boxSizing: 'border-box', padding: '9px 12px', borderRadius: 10, border: `1px solid ${C.border}`, fontSize: 14, fontFamily: 'inherit', color: C.text, marginBottom: 12 }} />
            <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: C.muted, marginBottom: 5 }}>Metin <span style={{ fontWeight: 400 }}>· paragrafları boş satırla ayırın, madde için satırı • ile başlatın</span></label>
            <textarea value={metin} onChange={e => setMetin(e.target.value)} disabled={gonderiyor} rows={13} maxLength={PAZARLAMA_SINIR.metinMax}
              style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', borderRadius: 10, border: `1px solid ${C.border}`, fontSize: 13.5, lineHeight: 1.6, fontFamily: 'inherit', color: C.text, resize: 'vertical' }} />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              {YER_TUTUCULAR.map(y => (
                <span key={y} title={YER_TUTUCU_ACIKLAMA[y]} style={{ fontSize: 11.5, padding: '3px 8px', borderRadius: 7, background: C.soft, color: C.muted, fontFamily: 'ui-monospace, Menlo, monospace' }}>{`{${y}}`}</span>
              ))}
            </div>
            <p style={{ fontSize: 12, color: C.muted, margin: '8px 0 0', lineHeight: 1.5 }}>
              Değeri boş kalan alanın geçtiği paragraf o kişinin e-postasından çıkar (ör. hastane ve eczanede puan yoktur). Alttaki not ve iptal bağlantısı her e-postaya kendiliğinden eklenir.
            </p>
            {dogrulama && <p style={{ fontSize: 12.5, color: C.red, margin: '8px 0 0', fontWeight: 600 }}>{dogrulama}</p>}
          </div>

          {/* Alıcılar + önizleme */}
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
            <div style={{ ...kart, overflow: 'hidden' }}>
              <div style={{ padding: '14px 16px', borderBottom: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={bolum}>Alıcılar</div>
                  <span style={{ fontSize: 12, color: C.muted }}>{seciliListe.length} seçili · {alicilar.length} kişi</span>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <div style={{ position: 'relative', flex: 1 }}>
                    <span style={{ position: 'absolute', left: 10, top: 9, color: C.muted }}><Ikon d={I.ara} size={13} /></span>
                    <input value={arama} onChange={e => setArama(e.target.value)} placeholder="Ad, e-posta ya da profil"
                      style={{ width: '100%', boxSizing: 'border-box', padding: '7px 10px 7px 30px', borderRadius: 9, border: `1px solid ${C.border}`, fontSize: 12.5, fontFamily: 'inherit' }} />
                  </div>
                  <button onClick={() => hepsi(true)} disabled={gonderiyor} style={{ ...btn(), padding: '6px 10px', fontSize: 12 }}>Tümü</button>
                  <button onClick={() => hepsi(false)} disabled={gonderiyor} style={{ ...btn(), padding: '6px 10px', fontSize: 12 }}>Hiçbiri</button>
                </div>
              </div>
              <div style={{ maxHeight: 560, overflowY: 'auto' }}>
                {yukleniyor ? (
                  <div style={{ padding: 32, textAlign: 'center', color: C.muted, fontSize: 13 }}>Liste hazırlanıyor…</div>
                ) : hataMesaji ? (
                  <div style={{ padding: 20, color: C.red, fontSize: 13 }}>{hataMesaji}</div>
                ) : !gorunen.length ? (
                  <div style={{ padding: 32, textAlign: 'center', color: C.muted, fontSize: 13 }}>
                    {arama ? 'Aramayla eşleşen kişi yok.' : 'Bu şablonun koşuluna uyan profil sahibi yok.'}
                  </div>
                ) : gorunen.map(a => {
                  const acik = a.claimId === onizlenen;
                  return (
                    <div key={a.claimId} onClick={() => setOnizlenen(a.claimId)}
                      style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: '10px 16px', borderBottom: `1px solid ${C.border}`, cursor: 'pointer',
                        background: acik ? '#F3F6FB' : 'transparent', opacity: a.secilebilir ? 1 : 0.62 }}>
                      <input type="checkbox" checked={secili.has(a.claimId) && a.secilebilir} disabled={!a.secilebilir || gonderiyor}
                        onClick={e => e.stopPropagation()} onChange={() => degistir(a.claimId)}
                        aria-label={`${a.ad || a.email} seç`} style={{ marginTop: 3, accentColor: C.navy }} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.ad || a.email}</div>
                        <div style={{ fontSize: 11.5, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.profil} · {a.email}</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 5 }}>
                          {a.degerler.puan != null && <span style={rozet(a.degerler.puan >= 80 ? C.green : a.degerler.puan >= 50 ? C.amber : C.red)}>Puan {a.degerler.puan}</span>}
                          {a.degerler.yanitsizYorum > 0 && <span style={rozet(C.blue)}>{a.degerler.yanitsizYorum} yanıtsız yorum</span>}
                          {a.oncekiTarih && <span style={rozet(C.purple)}>{gun(a.oncekiTarih)}&apos;ta aldı</span>}
                          {a.bekleyenGonderim && <span style={rozet(C.amber)}>Başka gönderimde sırada</span>}
                          {a.neden && <span style={rozet(C.muted)}>{a.neden}</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div style={{ ...kart, overflow: 'hidden' }}>
              <div style={{ padding: '14px 16px', borderBottom: `1px solid ${C.border}` }}>
                <div style={{ ...bolum, marginBottom: 8 }}>Önizleme</div>
                {onizlemeKisi && onizleme ? (
                  <div style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.6 }}>
                    <div><b style={{ color: C.text }}>Kime:</b> {onizlemeKisi.email}</div>
                    <div><b style={{ color: C.text }}>Konu:</b> {onizleme.konu}</div>
                  </div>
                ) : <div style={{ fontSize: 12.5, color: C.muted }}>Listeden bir kişi seçin.</div>}
                {onizlemeKisi && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                    <button onClick={deneme} disabled={mesgul || !!dogrulama || gonderiyor} style={btn()}><Ikon d={I.mail} /> Kendime deneme gönder</button>
                    <button onClick={() => istemiyor(onizlemeKisi)} disabled={mesgul || gonderiyor || !durum?.migration} style={{ ...btn(), color: C.red }}>E-posta istemiyor</button>
                  </div>
                )}
              </div>
              {onizleme
                ? <iframe title="E-posta önizlemesi" srcDoc={onizleme.html} sandbox="" style={{ width: '100%', height: 560, border: 0, display: 'block', background: '#F6F8FB' }} />
                : <div style={{ height: 200 }} />}
            </div>
          </div>

          {bilgi && (
            <div style={{ ...kart, padding: '10px 14px', fontSize: 13, borderColor: bilgi.tur === 'ok' ? `${C.green}55` : `${C.red}55`, color: bilgi.tur === 'ok' ? C.green : C.red, fontWeight: 600 }}>{bilgi.metin}</div>
          )}

          {/* Gönder */}
          <div style={{ ...kart, padding: 16 }}>
            {baslatiliyor ? (
              <div style={{ fontSize: 13, fontWeight: 600, color: C.text }}>Hazırlanıyor…</div>
            ) : ilerleme ? (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 600, color: C.text, marginBottom: 8 }}>
                  <span>{ilerleme.bitti ? 'Gönderim bitti' : 'Gönderiliyor…'}</span>
                  <span style={{ color: C.muted, fontWeight: 400 }}>{ilerleme.gonderildi} gönderildi · {ilerleme.atlandi} atlandı · {ilerleme.hata} hata</span>
                </div>
                <div style={{ height: 8, borderRadius: 8, background: C.soft, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${Math.min(100, Math.round(((ilerleme.gonderildi + ilerleme.hata) / Math.max(1, ilerleme.toplam)) * 100))}%`, background: C.navy, transition: 'width .3s' }} />
                </div>
                {ilerleme.durdu && <p style={{ fontSize: 12.5, color: C.amber, margin: '10px 0 0', fontWeight: 600 }}>{ilerleme.durdu}</p>}
                {ilerleme.bitti && !ilerleme.durdu && ilerleme.son && (ilerleme.atlandi > 0 || ilerleme.hata > 0) && <p style={{ fontSize: 12.5, color: C.muted, margin: '10px 0 0' }}>Son not: {ilerleme.son}</p>}
                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  {!ilerleme.bitti && <button onClick={() => { durdurRef.current = true; }} style={btn()}>Durdur</button>}
                  {ilerleme.bitti && <button onClick={() => setIlerleme(null)} style={btn()}>Tamam</button>}
                </div>
              </div>
            ) : onay ? (
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: C.text, marginBottom: 8 }}>{seciliListe.length} kişiye gönderilsin mi?</div>
                <div style={{ fontSize: 13, color: C.muted, lineHeight: 1.7 }}>
                  <div><b style={{ color: C.text }}>Şablon:</b> {sablon.ad} <span style={rozet(sablon.tur === 'hizmet' ? C.green : C.amber)}>{sablon.tur === 'hizmet' ? 'Hizmet' : 'Tanıtım'}</span></div>
                  <div><b style={{ color: C.text }}>Konu:</b> {konu}</div>
                  {kalanUyari && <div style={{ color: C.amber, fontWeight: 600 }}>Bugün en fazla {durum!.gunlukKalan} kişiye gider; kalanlar yarın &quot;Kalanlara devam et&quot; ile gönderilir.</div>}
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <button onClick={gonder} disabled={gonderiyor} style={btn(true)}><Ikon d={I.send} /> Evet, gönder</button>
                  <button onClick={() => setOnay(false)} style={btn()}>Vazgeç</button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.55 }}>
                  {durum ? <>Bugün gönderilebilecek: <b style={{ color: C.text }}>{durum.gunlukKalan}</b> / {durum.gunlukSinir}. Yanıtlar size gelir.</> : null}
                </div>
                <button onClick={() => setOnay(true)} disabled={!seciliListe.length || !!dogrulama || !durum?.migration || yukleniyor || gonderiyor}
                  style={{ ...btn(true), opacity: (!seciliListe.length || !!dogrulama || !durum?.migration) ? 0.45 : 1 }}>
                  <Ikon d={I.send} /> {seciliListe.length} kişiye gönder
                </button>
              </div>
            )}
          </div>

          {/* Geçmiş */}
          {!!durum?.kampanyalar.length && (
            <div style={{ ...kart, overflow: 'hidden' }}>
              <div style={{ padding: '12px 16px', borderBottom: `1px solid ${C.border}`, ...bolum }}>Gönderimler</div>
              {durum.kampanyalar.map(k => (
                <div key={k.id} style={{ display: 'grid', gridTemplateColumns: '120px minmax(0,1.2fr) minmax(0,2fr) auto', gap: 12, alignItems: 'center', padding: '10px 16px', borderBottom: `1px solid ${C.border}`, fontSize: 12.5 }}>
                  <span style={{ color: C.muted }}>{tarihSaat(k.created_at)}</span>
                  <span style={{ color: C.text, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sablonBul(k.sablon)?.ad || k.sablon}</span>
                  <span style={{ color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={k.konu}>{k.konu}</span>
                  <span style={{ display: 'flex', gap: 6, alignItems: 'center', justifyContent: 'flex-end' }}>
                    <span style={rozet(C.green)}>{k.gonderildi} gitti</span>
                    {k.hata > 0 && <span style={rozet(C.red)}>{k.hata} hata</span>}
                    {k.bekleyen > 0 && <span style={rozet(C.amber)}>{k.bekleyen} bekliyor</span>}
                    {k.atlandi > 0 && <span style={rozet(C.muted)} title="E-posta istemeyen, onayı olmayan ya da başka gönderimde olan kişiler">{k.atlandi} atlandı</span>}
                    {(k.hata > 0 || k.bekleyen > 0) && <button onClick={() => devamEt(k)} disabled={gonderiyor} style={{ ...btn(), padding: '5px 9px', fontSize: 12 }}>Kalanlara devam et</button>}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

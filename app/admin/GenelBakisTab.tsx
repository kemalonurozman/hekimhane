'use client';

/**
 * Admin › Genel Bakış — panelin giriş sayfası.
 * Sıra bilinçli: önce sizden iş bekleyenler, sonra son 30 günün gidişi, en son kayıt sayıları.
 */
import { C, YUZEY } from './tema';
import { Ic, IC } from './ikon';

type HareketTuru = 'claims' | 'cekim' | 'yorumlar' | 'booking';

export interface Stats {
  entities: { klinik: number; hastane: number; doktor: number; eczane: number; klinikClaimed: number; hastaneClaimed: number };
  claims: { pending: number; approved: number; rejected: number; total: number };
  randevuPending?: number;
  bookingPending?: number;
  son30?: Partial<Record<HareketTuru, { simdiki: number | null; onceki: number | null }>>;
  sonHareketler?: { id: string; tur: HareketTuru; baslik: string; alt: string; tarih: string }[];
}

type BekleyenAnahtar = 'claims' | 'booking' | 'cekim' | 'yorumlar' | 'sikayetler' | 'kaldirma' | 'kurum' | 'blog';

// Üstteki daha acil. Kaldırma ve şikâyetlerde yasal/itibar süresi işler; başvurular satış fırsatıdır.
const ISLER: { key: BekleyenAnahtar; ad: string; aciklama: string; icon: string }[] = [
  { key: 'kaldirma',   ad: 'Kaldırma talepleri',    aciklama: 'Profilinin silinmesini isteyenler',   icon: IC.x },
  { key: 'sikayetler', ad: 'Yorum şikâyetleri',     aciklama: 'İşletmelerin itiraz ettiği yorumlar', icon: IC.flag },
  { key: 'booking',    ad: 'Booking ve görüşme',    aciklama: 'Aranmayı bekleyen yeni başvurular',   icon: IC.users },
  { key: 'claims',     ad: 'Sahiplenme başvuruları', aciklama: 'Onayınızı bekleyen işletmeler',      icon: IC.claims },
  { key: 'yorumlar',   ad: 'Yorum onayı',           aciklama: 'Yayına alınmayı bekleyen yorumlar',   icon: IC.star },
  { key: 'cekim',      ad: 'Randevu talepleri',     aciklama: 'Henüz işlenmemiş talepler',           icon: IC.clock },
  { key: 'kurum',      ad: 'Kurum talepleri',       aciklama: 'Listede olmayan kurum bildirimleri',  icon: IC.hastane },
  { key: 'blog',       ad: 'Makaleler',             aciklama: 'Yayın onayı bekleyen yazılar',        icon: IC.blog },
];

const DONEM: { key: HareketTuru; ad: string }[] = [
  { key: 'cekim',    ad: 'Randevu talebi' },
  { key: 'yorumlar', ad: 'Yeni yorum' },
  { key: 'claims',   ad: 'Sahiplenme başvurusu' },
  { key: 'booking',  ad: 'Booking ve görüşme' },
];

const HAREKET_IKON: Record<HareketTuru, string> = { cekim: IC.clock, yorumlar: IC.star, claims: IC.claims, booking: IC.users };

const sayi = (n: number) => n.toLocaleString('tr-TR');

function neZaman(iso: string): string {
  const dk = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (dk < 1) return 'Şimdi';
  if (dk < 60) return `${dk} dk önce`;
  if (dk < 24 * 60) return `${Math.floor(dk / 60)} sa önce`;
  if (dk < 7 * 24 * 60) return `${Math.floor(dk / 1440)} gün önce`;
  return new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
}

function Bolum({ baslik, not, children }: { baslik: string; not?: string; children: React.ReactNode }) {
  return (
    <section style={{ marginBottom: 28, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 10 }}>
        <h2 style={{ fontSize: 15, fontWeight: 600, color: C.text, margin: 0, letterSpacing: '-0.01em' }}>{baslik}</h2>
        {not && <span style={{ fontSize: 12.5, color: C.muted }}>{not}</span>}
      </div>
      {children}
    </section>
  );
}

const kart: React.CSSProperties = { ...YUZEY.kart, overflow: 'hidden' };
const satir: React.CSSProperties = { width: '100%', display: 'flex', alignItems: 'center', gap: 13, padding: '13px 18px', background: C.card, border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', transition: 'background .12s' };
const tekSatir: React.CSSProperties = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
const bosluk: React.CSSProperties = { ...kart, padding: '26px 20px', fontSize: 14, color: C.muted };

function IkonKutu({ d }: { d: string }) {
  return <span style={{ width: 34, height: 34, borderRadius: 10, background: C.soft, color: C.navy, display: 'grid', placeItems: 'center', flexShrink: 0 }}><Ic d={d} size={16} /></span>;
}

export default function GenelBakisTab({ stats, durum, bekleyen, onYenile, onTabChange }: {
  stats: Stats | null;
  durum: 'yukleniyor' | 'hazir' | 'eksik';
  bekleyen: Record<BekleyenAnahtar, number>;
  onYenile: () => void;
  onTabChange: (sekme: string) => void;
}) {
  const yukleniyor = durum === 'yukleniyor';
  const bugun = new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const isler = ISLER.filter(i => bekleyen[i.key] > 0);

  const kayitlar = stats ? [
    { sekme: 'klinikler',  ad: 'Klinikler',  deger: stats.entities.klinik,  icon: IC.klinik,  alt: `${sayi(stats.entities.klinikClaimed)} sahiplenilmiş` },
    { sekme: 'hastaneler', ad: 'Hastaneler', deger: stats.entities.hastane, icon: IC.hastane, alt: `${sayi(stats.entities.hastaneClaimed)} sahiplenilmiş` },
    { sekme: 'doktorlar',  ad: 'Doktorlar',  deger: stats.entities.doktor,  icon: IC.doktor,  alt: null },
    { sekme: 'eczaneler',  ad: 'Eczaneler',  deger: stats.entities.eczane,  icon: IC.eczane,  alt: null },
  ] : [];

  return (
    <div style={{ maxWidth: 1120 }}>
      <header style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 600, color: C.text, letterSpacing: '-0.4px', margin: 0, lineHeight: 1.15 }}>Genel Bakış</h1>
          <p style={{ fontSize: 14, color: C.muted, margin: '6px 0 0' }}>{bugun}</p>
        </div>
        <button onClick={onYenile} disabled={yukleniyor} className="adm-satir"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 7, height: 36, padding: '0 14px', borderRadius: 10, border: `1px solid ${C.border}`, background: C.card, color: C.text, fontSize: 13, fontWeight: 600, fontFamily: 'inherit', cursor: yukleniyor ? 'default' : 'pointer', opacity: yukleniyor ? .6 : 1, flexShrink: 0 }}>
          <Ic d={IC.refresh} size={14} />{yukleniyor ? 'Yükleniyor' : 'Yenile'}
        </button>
      </header>

      {durum === 'eksik' && (
        <div role="status" style={{ ...kart, borderRadius: 12, padding: '12px 16px', marginBottom: 22, fontSize: 13.5, color: C.amber }}>
          Bazı sayılar alınamadı; aşağıdaki liste eksik olabilir. Yenile düğmesiyle tekrar deneyin.
        </div>
      )}

      <Bolum baslik="Sizi bekleyen işler">
        {isler.length > 0 ? (
          <div style={kart}>
            <div className="gb-isler">
              {isler.map(i => (
                <button key={i.key} onClick={() => onTabChange(i.key)} className="adm-satir" style={satir}>
                  <IkonKutu d={i.icon} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ ...tekSatir, display: 'block', fontSize: 14, fontWeight: 600, color: C.text }}>{i.ad}</span>
                    <span style={{ ...tekSatir, display: 'block', fontSize: 12.5, color: C.muted, marginTop: 2 }}>{i.aciklama}</span>
                  </span>
                  <span style={{ fontSize: 20, fontWeight: 600, color: C.text, fontVariantNumeric: 'tabular-nums' }}>{sayi(bekleyen[i.key])}</span>
                  <span style={{ display: 'flex', color: C.dim }}><Ic d="M9 6l6 6-6 6" size={14} /></span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div style={bosluk}>{yukleniyor ? 'Yükleniyor…' : durum === 'eksik' ? 'Bekleyen işler alınamadı.' : 'Bekleyen iş yok.'}</div>
        )}
      </Bolum>

      <Bolum baslik="Son 30 gün" not="Önceki 30 günle karşılaştırma">
        <div style={kart}>
          <div className="m-grid-2" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1, background: C.border }}>
            {DONEM.map(d => {
              const v = stats?.son30?.[d.key];
              const n = v?.simdiki ?? null, o = v?.onceki ?? null;
              const fark = n !== null && o !== null ? n - o : null;
              return (
                <button key={d.key} onClick={() => onTabChange(d.key)} className="adm-stat"
                  style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: C.card, padding: '18px 20px', border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', transition: 'background .12s' }}>
                  <span style={{ display: 'block', fontSize: 13, fontWeight: 500, color: C.muted }}>{d.ad}</span>
                  <span style={{ display: 'block', fontSize: 30, fontWeight: 600, color: C.text, lineHeight: 1, letterSpacing: '-0.5px', margin: '12px 0 9px', fontVariantNumeric: 'tabular-nums' }}>{n === null ? '—' : sayi(n)}</span>
                  <span style={{ display: 'block', fontSize: 12.5, color: fark && fark > 0 ? C.green : C.muted }}>
                    {fark === null ? (yukleniyor ? 'Yükleniyor…' : 'Veri alınamadı') : fark === 0 ? 'Değişmedi' : `${sayi(Math.abs(fark))} ${fark > 0 ? 'fazla' : 'az'}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </Bolum>

      <div className="gb-iki">
        <Bolum baslik="Son hareketler">
          {stats?.sonHareketler?.length ? (
            <div style={kart}>
              {stats.sonHareketler.map((h, i) => (
                <button key={h.id} onClick={() => onTabChange(h.tur)} className="adm-satir" style={{ ...satir, borderTop: i ? `1px solid ${C.border}` : 'none' }}>
                  <IkonKutu d={HAREKET_IKON[h.tur]} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ ...tekSatir, display: 'block', fontSize: 14, fontWeight: 600, color: C.text }}>{h.baslik}</span>
                    <span style={{ ...tekSatir, display: 'block', fontSize: 12.5, color: C.muted, marginTop: 2 }}>{h.alt}</span>
                  </span>
                  <span style={{ fontSize: 12.5, color: C.muted, whiteSpace: 'nowrap' }}>{neZaman(h.tarih)}</span>
                </button>
              ))}
            </div>
          ) : <div style={bosluk}>{yukleniyor ? 'Yükleniyor…' : stats ? 'Henüz hareket yok.' : 'Hareketler alınamadı.'}</div>}
        </Bolum>

        <Bolum baslik="Kayıtlar">
          {stats ? (
            <div style={kart}>
              {kayitlar.map((k, i) => (
                <button key={k.sekme} onClick={() => onTabChange(k.sekme)} className="adm-satir" style={{ ...satir, borderTop: i ? `1px solid ${C.border}` : 'none' }}>
                  <IkonKutu d={k.icon} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontSize: 14, fontWeight: 600, color: C.text }}>{k.ad}</span>
                    {k.alt && <span style={{ display: 'block', fontSize: 12.5, color: C.muted, marginTop: 2 }}>{k.alt}</span>}
                  </span>
                  <span style={{ fontSize: 16, fontWeight: 600, color: C.text, fontVariantNumeric: 'tabular-nums' }}>{sayi(k.deger)}</span>
                </button>
              ))}
              <button onClick={() => onTabChange('claims')} className="adm-satir" style={{ ...satir, borderTop: `1px solid ${C.border}`, fontSize: 12.5, color: C.muted }}>
                Sahiplenme: {sayi(stats.claims.total)} başvuru, {sayi(stats.claims.approved)} onaylı, {sayi(stats.claims.rejected)} reddedilen
              </button>
            </div>
          ) : <div style={bosluk}>{yukleniyor ? 'Yükleniyor…' : 'Kayıt sayıları alınamadı.'}</div>}
        </Bolum>
      </div>

      <style>{`
        /* Satır çizgileri: her satırın üst/sol çizgisi, kartın kenarında 1px taşırılıp gizlenir */
        .gb-isler { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: -1px 0 0 -1px; }
        .gb-isler > button { border-top: 1px solid ${C.border} !important; border-left: 1px solid ${C.border} !important; }
        .gb-isler > button:last-child:nth-child(odd) { grid-column: 1 / -1; }
        .gb-iki { display: grid; grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr); gap: 20px; align-items: start; }
        @media (max-width: 1000px) { .gb-iki { grid-template-columns: minmax(0, 1fr); gap: 0; } }
        @media (max-width: 768px) { .gb-isler { grid-template-columns: minmax(0, 1fr); } }
      `}</style>
    </div>
  );
}

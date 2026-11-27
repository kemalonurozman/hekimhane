'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { createSupabaseBrowser } from '@/lib/supabase-browser';
import type { User } from '@supabase/supabase-js';
import BookingTab from './BookingTab';
import MakalelerTab from './MakalelerTab';
import YorumlarTab from './YorumlarTab';
import KaldirmaTab from './KaldirmaTab';
import KurumTalepleriTab from './KurumTalepleriTab';
import YolHaritasiTab from './YolHaritasiTab';
import DenemeHesabiTab from './DenemeHesabiTab';
import PazarlamaTab from './PazarlamaTab';
import MukerrerPenceresi, { type MukerrerDurumu } from './MukerrerPenceresi';
import type { MukerrerKarar } from '@/lib/mukerrer-isletme';
import { C } from './tema';
import { LogoMark } from '@/components/Logo';

const ADMIN_EMAIL = 'kemalonurozman@gmail.com';

/* ═══════════════════════════════════════════════
   Renk & İkon sistemi
═══════════════════════════════════════════════ */

function Ic({ d, size = 16 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

const IC = {
  dash:    'M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M9 22V12h6v10',
  claims:  'M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2 M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2 M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2 M9 12h6 M9 16h4',
  klinik:  'M7 7C7 4.5 8.5 2.5 10 2.5Q11 4 12 5Q13 4 14 2.5C15.5 2.5 17 4.5 17 7C17 8.5 16.5 10 16 11.5C15.5 13 15.5 16 16 18.5C16.5 21 16 22 14.5 22C13.5 22 13 20.5 12.5 19L12 17L11.5 19C11 20.5 10.5 22 9.5 22C8 22 7.5 21 8 18.5C8.5 16 8.5 13 8 11.5C7.5 10 7 8.5 7 7Z',
  hastane: 'M3 21h18 M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16 M9 21v-6h6v6 M12 8v4 M10 10h4',
  doktor:  'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M12 11A4 4 0 1 0 12 3a4 4 0 0 0 0 8z',
  eczane:  'M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm-8 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  blog:    'M12 20h9 M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z',
  users:   'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M23 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75 M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  check:   'M20 6 9 17l-5-5',
  x:       'M18 6 6 18 M6 6l12 12',
  eye:     'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z M12 9A3 3 0 1 0 12 15a3 3 0 0 0 0-6z',
  logout:  'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9',
  refresh: 'M23 4v6h-6 M1 20v-6h6 M3.51 9a9 9 0 0 1 14.85-3.36L23 10 M1 14l4.64 4.36A9 9 0 0 0 20.49 15',
  link:    'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71 M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
  search:  'M21 21l-6-6m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
  clock:   'M12 22A10 10 0 1 0 12 2a10 10 0 0 0 0 20z M12 6v6l4 2',
  shield:  'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  star:    'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
  edit:    'M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7 M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z',
  toggle:  'M9 11l3 3L22 4 M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  flag:    'M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z M4 22v-7',
  mail:    'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M22 6l-10 7L2 6',
  yol:     'M9 20l-5.447-2.724A1 1 0 0 1 3 16.382V5.618a1 1 0 0 1 1.447-.894L9 7 M9 20l6-3 M9 20V7 M15 17l4.553 2.276A1 1 0 0 0 21 18.382V7.618a1 1 0 0 0-.553-.894L15 4 M15 17V4 M15 4 9 7',
};

/* ═══════════════════════════════════════════════
   Tipler
═══════════════════════════════════════════════ */
interface Stats {
  entities: { klinik: number; hastane: number; doktor: number; eczane: number; klinikClaimed: number; hastaneClaimed: number };
  claims: { pending: number; approved: number; rejected: number; total: number };
  recentClaims: Claim[];
  randevuPending?: number;
}

interface Claim {
  id: string;
  entity_type: string;
  entity_name: string | null;
  entity_id: string | null;
  ad_soyad: string | null;
  claimant_name: string | null;
  tel: string | null;
  phone: string | null;
  email: string;
  unvan: string | null;
  role: string | null;
  mesaj: string | null;
  status: 'pending' | 'dispute' | 'approved' | 'rejected';
  created_at: string;
}

interface Entity {
  id: string;
  name?: string;
  ad?: string;
  soyad?: string;
  il?: string;
  ilce?: string;
  slug?: string;
  rat?: number;
  rev?: number;
  claimed?: boolean;
  published?: boolean;
  [key: string]: any;
}

/* ═══════════════════════════════════════════════
   Yardımcı bileşenler
═══════════════════════════════════════════════ */
function StatusBadge({ status }: { status: string }) {
  const s = {
    pending:  { label: 'Bekliyor',   bg: 'rgba(245,158,11,.12)',  color: '#F59E0B', border: 'rgba(245,158,11,.25)' },
    dispute:  { label: 'İtiraz',     bg: 'rgba(234,88,12,.12)',   color: '#EA580C', border: 'rgba(234,88,12,.28)' },
    approved: { label: 'Onaylandı', bg: 'rgba(16,185,129,.12)',  color: '#10B981', border: 'rgba(16,185,129,.25)' },
    rejected: { label: 'Reddedildi',bg: 'rgba(239,68,68,.12)',   color: '#EF4444', border: 'rgba(239,68,68,.25)' },
  }[status] || { label: status, bg: C.soft, color: C.muted, border: C.border };
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600, background: s.bg, color: s.color, border: `1px solid ${s.border}` }}>
      <span style={{ width: 5, height: 5, borderRadius: '50%', background: s.color, flexShrink: 0 }} />
      {s.label}
    </span>
  );
}

const ENTITY_META: Record<string, { label: string; color: string; icon: string }> = {
  klinik:  { label: 'Diş Kliniği', color: C.cyan,   icon: IC.klinik  },
  hastane: { label: 'Hastane',     color: C.purple,  icon: IC.hastane },
  doktor:  { label: 'Doktor',      color: C.green,   icon: IC.doktor  },
  eczane:  { label: 'Eczane',      color: C.orange,  icon: IC.eczane  },
};

function TypeBadge({ type }: { type: string }) {
  const m = ENTITY_META[type] || { label: type, color: C.muted, icon: IC.hastane };
  return (
    <span style={{ fontSize: 11, fontWeight: 600, color: m.color, background: m.color + '1A', padding: '2px 8px', borderRadius: 8 }}>
      {m.label}
    </span>
  );
}

function getBizName(c: Claim) { return c.ad_soyad || c.claimant_name || '—'; }
function getBizPhone(c: Claim) { return c.tel || c.phone || '—'; }
function getBizRole(c: Claim)  { return c.unvan || c.role || null; }

/* Türkçe → slug */
function tr(s: string) {
  return (s||'').toLowerCase().replace(/\u0307/g, '')
    .replace(/[şŞ]/g,'s').replace(/[ıİ]/g,'i').replace(/[ğĞ]/g,'g')
    .replace(/[üÜ]/g,'u').replace(/[öÖ]/g,'o').replace(/[çÇ]/g,'c')
    .replace(/\s+/g,'-').replace(/[^a-z0-9-]/g,'');
}

function getProfileUrl(type: string, entity: Entity): string | null {
  if (type === 'klinik'  && entity.slug) return `/klinikler/${tr(entity.il||'turkiye')}/${tr(entity.ilce||'merkez')}/${entity.slug}`;
  if (type === 'hastane' && entity.slug) return `/hastaneler/${tr(entity.il||'turkiye')}/${tr(entity.ilce||'merkez')}/${entity.slug}`;
  if (type === 'doktor'  && entity.slug) return `/doktorlar/${entity.slug}`;
  if (type === 'eczane'  && entity.slug) return `/eczaneler/${entity.slug}`;
  return null;
}

/* ═══════════════════════════════════════════════
   SIDEBAR
═══════════════════════════════════════════════ */
// Sidebar — benzer sekmeler gruplandı (bölüm başlıklarıyla)
const SIDEBAR_GROUPS: { title: string | null; items: { key: string; label: string; icon: string }[] }[] = [
  { title: null, items: [
    { key: 'dashboard',   label: 'Genel Bakış',       icon: IC.dash    },
    { key: 'yolharitasi', label: 'Yol Haritası',      icon: IC.yol     },
  ]},
  { title: 'Talepler & Üyelik', items: [
    { key: 'claims',      label: 'Sahiplenme',        icon: IC.claims  },
    { key: 'cekim',       label: 'Randevu & Çekim',   icon: IC.klinik  },
    { key: 'yorumlar',    label: 'Yorumlar',          icon: IC.star    },
    { key: 'sikayetler',  label: 'Şikayetler',        icon: IC.flag    },
    { key: 'kaldirma',    label: 'Kaldırma Talepleri', icon: IC.x      },
    { key: 'kurum',       label: 'Kurum Talepleri',   icon: IC.hastane },
    { key: 'premium',     label: 'Premium Üyeler',    icon: IC.shield  },
    { key: 'booking',     label: 'Booking Başvuruları',icon: IC.users   },
    { key: 'deneme',      label: 'Deneme Hesabı',     icon: IC.doktor  },
  ]},
  { title: 'Kayıtlar', items: [
    { key: 'klinikler',   label: 'Klinikler',         icon: IC.klinik  },
    { key: 'hastaneler',  label: 'Hastaneler',        icon: IC.hastane },
    { key: 'doktorlar',   label: 'Doktorlar',         icon: IC.doktor  },
    { key: 'eczaneler',   label: 'Eczaneler',         icon: IC.eczane  },
  ]},
  { title: 'İçerik', items: [
    { key: 'pazarlama',   label: 'Pazarlama',         icon: IC.mail    },
    { key: 'emailler',    label: 'E-posta Listeleri', icon: IC.users   },
    { key: 'blog',        label: 'Makaleler',         icon: IC.blog    },
    { key: 'kullanici',   label: 'Kullanıcılar',      icon: IC.users   },
  ]},
  { title: 'Sistem', items: [
    { key: 'sistem',      label: 'Sistem & DB',       icon: IC.shield  },
    { key: 'geocode',     label: 'Harita Koordinat',  icon: IC.dash    },
  ]},
];

type TabKey = 'dashboard' | 'yolharitasi' | 'pazarlama' | 'booking' | 'deneme' | 'claims' | 'cekim' | 'yorumlar' | 'sikayetler' | 'kaldirma' | 'kurum' | 'emailler' | 'premium' | 'klinikler' | 'hastaneler' | 'doktorlar' | 'eczaneler' | 'blog' | 'kullanici' | 'sistem' | 'geocode';

/* ═══════════════════════════════════════════════
   DASHBOARD SEKMESİ
═══════════════════════════════════════════════ */
function DashboardTab({ stats, onTabChange }: { stats: Stats | null; onTabChange: (t: TabKey) => void }) {
  const bugun = new Date().toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });

  if (!stats) return (
    <div style={{ padding: '80px 0', textAlign: 'center', color: C.muted, fontSize: 14 }}>İstatistikler yükleniyor…</div>
  );

  const statCards = [
    { label: 'Klinik',   value: stats.entities.klinik,  sub: `${stats.entities.klinikClaimed.toLocaleString('tr-TR')} sahiplenilmiş`,  icon: IC.klinik,  tab: 'klinikler'  as TabKey },
    { label: 'Hastane',  value: stats.entities.hastane, sub: `${stats.entities.hastaneClaimed.toLocaleString('tr-TR')} sahiplenilmiş`, icon: IC.hastane, tab: 'hastaneler' as TabKey },
    { label: 'Doktor',   value: stats.entities.doktor,  sub: 'kayıtlı uzman',                                                            icon: IC.doktor,  tab: 'doktorlar'  as TabKey },
    { label: 'Eczane',   value: stats.entities.eczane,  sub: 'ağdaki eczane',                                                            icon: IC.eczane,  tab: 'eczaneler'  as TabKey },
  ];

  const claimCards = [
    { label: 'Bekleyen',   value: stats.claims.pending,  color: C.amber },
    { label: 'Onaylı',     value: stats.claims.approved, color: C.green },
    { label: 'Reddedilen', value: stats.claims.rejected, color: C.red   },
    { label: 'Toplam',     value: stats.claims.total,    color: C.navy  },
  ];

  const bolum: React.CSSProperties = { fontSize: 13, fontWeight: 600, color: C.muted, marginBottom: 10 };
  const kart: React.CSSProperties = { background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, overflow: 'hidden' };

  return (
    <div style={{ maxWidth: 1120 }}>
      <header style={{ marginBottom: 30 }}>
        <h1 style={{ fontSize: 28, fontWeight: 600, color: C.text, letterSpacing: '-0.4px', margin: 0, lineHeight: 1.15 }}>Genel Bakış</h1>
        <p style={{ fontSize: 14, color: C.muted, margin: '6px 0 0' }}>{bugun}</p>
      </header>

      {/* İşletmeler — tek kart, ince çizgilerle bölünmüş dört sütun */}
      <div style={bolum}>İşletmeler</div>
      <div style={{ ...kart, marginBottom: 26 }}>
        <div className="m-grid-2" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1, background: C.border }}>
          {statCards.map(s => (
            <button key={s.label} onClick={() => onTabChange(s.tab)} className="adm-stat"
              style={{ background: C.card, padding: '20px 22px 18px', border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', display: 'flex', flexDirection: 'column', gap: 0, transition: 'background .12s' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: C.muted, marginBottom: 14 }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>{s.label}</span>
                <span style={{ display: 'flex', color: C.dim }}><Ic d={s.icon} size={16} /></span>
              </div>
              <div style={{ fontSize: 32, fontWeight: 600, color: C.text, lineHeight: 1, letterSpacing: '-0.5px', fontVariantNumeric: 'tabular-nums' }}>
                {s.value.toLocaleString('tr-TR')}
              </div>
              <div style={{ fontSize: 12.5, color: C.muted, marginTop: 8 }}>{s.sub}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Sahiplenme talepleri — durum rengi yalnız küçük bir nokta */}
      <div style={bolum}>Sahiplenme Talepleri</div>
      <div style={{ ...kart, marginBottom: 26 }}>
        <div className="m-grid-2" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1, background: C.border }}>
          {claimCards.map(s => (
            <div key={s.label} style={{ background: C.card, padding: '16px 22px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 13, fontWeight: 600, color: C.muted }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: s.color, flexShrink: 0 }} />{s.label}
              </div>
              <div style={{ fontSize: 22, fontWeight: 600, color: C.text, letterSpacing: '-0.25px', fontVariantNumeric: 'tabular-nums' }}>{s.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Son başvurular */}
      {stats.recentClaims.length > 0 && (
        <>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 }}>
            <div style={{ ...bolum, marginBottom: 0 }}>Son Başvurular</div>
            <button onClick={() => onTabChange('claims')} style={{ fontSize: 13, fontWeight: 600, color: C.navy, background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit', padding: 0 }}>
              Tümünü gör →
            </button>
          </div>
          <div style={kart}>
            {stats.recentClaims.map((c, i) => (
              <button key={c.id} onClick={() => onTabChange('claims')} className="adm-satir"
                style={{ width: '100%', padding: '13px 20px', display: 'flex', alignItems: 'center', gap: 14, background: 'transparent', border: 'none', borderBottom: i < stats.recentClaims.length - 1 ? `1px solid ${C.border}` : 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit', transition: 'background .12s' }}>
                <div style={{ width: 34, height: 34, borderRadius: 10, background: C.soft, display: 'flex', alignItems: 'center', justifyContent: 'center', color: C.muted, flexShrink: 0 }}>
                  <Ic d={ENTITY_META[c.entity_type]?.icon || IC.hastane} size={15} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {c.entity_name || 'Yeni İşletme'}
                  </div>
                  <div style={{ fontSize: 12.5, color: C.muted, marginTop: 2 }}>
                    {c.ad_soyad || c.claimant_name} · {ENTITY_META[c.entity_type]?.label || c.entity_type} · {new Date(c.created_at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}
                  </div>
                </div>
                <StatusBadge status={c.status} />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   TALEPLER SEKMESİ
═══════════════════════════════════════════════ */
function ClaimsTab({ claims, loading, onAction, actionId }: {
  claims: Claim[];
  loading: boolean;
  onAction: (id: string, action: 'approve' | 'reject' | 'create') => void;
  actionId: string | null;
}) {
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  const counts = {
    all:      claims.length,
    // İtiraz (dispute) da bekleyen iştir — eskiden hiçbir sayaçta/filtrede yoktu, onay düğmesi çıkmıyordu.
    pending:  claims.filter(c => c.status === 'pending' || c.status === 'dispute').length,
    approved: claims.filter(c => c.status === 'approved').length,
    rejected: claims.filter(c => c.status === 'rejected').length,
  };

  const filtered = claims
    .filter(c => filter === 'all' || c.status === filter || (filter === 'pending' && c.status === 'dispute'))
    .filter(c => !search || [c.entity_name, c.email, c.ad_soyad, c.claimant_name].some(v => v?.toLowerCase().includes(search.toLowerCase())));

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 600, color: C.text, letterSpacing: '-0.2px', margin: 0 }}>Sahiplenme Talepleri</h2>
          <p style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>Başvuruları inceleyin, onaylayın veya reddedin</p>
        </div>
      </div>

      {/* Filtre sekmeler */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        {(['all','pending','approved','rejected'] as const).map(f => {
          const labels = { all: 'Tümü', pending: 'Bekleyen', approved: 'Onaylı', rejected: 'Reddedilen' };
          const colors = { all: C.blue, pending: C.amber, approved: C.green, rejected: C.red };
          const active = filter === f;
          return (
            <button key={f} onClick={() => setFilter(f)} style={{ padding: '7px 14px', borderRadius: 20, border: active ? 'none' : `1px solid ${C.border}`, background: active ? colors[f] : 'transparent', color: active ? 'white' : C.muted, fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 6, transition: 'all .15s' }}>
              {labels[f]}
              <span style={{ background: active ? 'rgba(255,255,255,.25)' : C.border, color: active ? 'white' : C.muted, borderRadius: 10, padding: '1px 7px', fontSize: 11, fontWeight: 600 }}>{counts[f]}</span>
            </button>
          );
        })}
        {/* Arama */}
        <div style={{ marginLeft: 'auto', position: 'relative', display: 'flex', alignItems: 'center' }}>
          <span style={{ position: 'absolute', left: 10, color: C.muted }}><Ic d={IC.search} size={14} /></span>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="İşletme, e-posta..."
            style={{ paddingLeft: 32, paddingRight: 12, paddingTop: 8, paddingBottom: 8, borderRadius: 9, border: `1px solid ${C.border}`, background: C.card, color: C.text, fontSize: 12, fontFamily: 'inherit', outline: 'none', minWidth: 200 }} />
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60, color: C.muted }}>Yükleniyor...</div>
      ) : filtered.length === 0 ? (
        <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, padding: '48px', textAlign: 'center', color: C.muted, fontSize: 13 }}>
          Bu kategoride talep bulunamadı.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filtered.map(c => {
            const isExpanded = expanded === c.id;
            const isPending = c.status === 'pending' || c.status === 'dispute';
            // Bu işletmeye şu an erişimi olan hesaplar (itirazda admin gerçek itiraz mı görsün)
            const mevcutErisim = c.entity_id && c.entity_id !== 'new'
              ? claims.filter(x => x.id !== c.id && x.status === 'approved' && x.entity_id === c.entity_id)
              : [];
            const meta = ENTITY_META[c.entity_type] || { color: C.blue, icon: IC.hastane, label: c.entity_type };
            return (
              <div key={c.id} style={{ background: C.card, borderRadius: 14, border: `1px solid ${isPending ? 'rgba(245,158,11,.2)' : C.border}`, overflow: 'hidden', transition: 'border-color .15s' }}>
                {/* Başlık satırı */}
                <div style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: 12, cursor: 'pointer' }}
                  onClick={() => setExpanded(isExpanded ? null : c.id)}>
                  <div style={{ width: 40, height: 40, borderRadius: 11, flexShrink: 0, background: meta.color + '1A', display: 'flex', alignItems: 'center', justifyContent: 'center', color: meta.color }}>
                    <Ic d={meta.icon} size={17} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3, flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 600, fontSize: 14, color: C.text }}>{c.entity_name || 'Yeni İşletme'}</span>
                      <TypeBadge type={c.entity_type} />
                    </div>
                    <div style={{ fontSize: 12, color: C.muted, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                      <span>{getBizName(c)}</span>
                      <span>{c.email}</span>
                      <span>{new Date(c.created_at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <StatusBadge status={c.status} />
                    {isPending && (
                      <>
                        <button onClick={e => { e.stopPropagation(); onAction(c.id, 'approve'); }}
                          disabled={actionId === c.id}
                          style={{ padding: '6px 14px', borderRadius: 8, border: '1px solid rgba(16,185,129,.4)', background: 'rgba(16,185,129,.1)', color: C.green, fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 5, transition: 'all .15s' }}>
                          {actionId === c.id ? '...' : <><Ic d={IC.check} size={12} /> Onayla</>}
                        </button>
                        <button onClick={e => { e.stopPropagation(); onAction(c.id, 'reject'); }}
                          disabled={actionId === c.id}
                          style={{ padding: '6px 14px', borderRadius: 8, border: '1px solid rgba(239,68,68,.35)', background: 'rgba(239,68,68,.08)', color: C.red, fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 5 }}>
                          {actionId === c.id ? '...' : <><Ic d={IC.x} size={12} /> Reddet</>}
                        </button>
                      </>
                    )}
                    <span style={{ color: C.dim, transition: 'transform .15s', display: 'block', transform: isExpanded ? 'rotate(180deg)' : '' }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M6 9l6 6 6-6"/></svg>
                    </span>
                  </div>
                </div>

                {/* Detay */}
                {isExpanded && (
                  <div style={{ borderTop: `1px solid ${C.border}`, padding: '16px 18px', background: C.soft, display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16 }}>
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 8 }}>İşletme</div>
                      <DR label="Ad" value={c.entity_name || '—'} />
                      <DR label="Tür" value={meta.label} />
                      {c.entity_id && c.entity_id !== 'new' && <DR label="ID" value={c.entity_id} />}
                      {c.entity_id && c.entity_id !== 'new' && (
                        <DR label="Şu an yöneten" value={mevcutErisim.length ? mevcutErisim.map(x => x.email).join(', ') : (c.status === 'dispute' ? 'Onaylı hesap yok — itiraz yanlış işaretten doğmuş olabilir, normal başvuru gibi değerlendirin' : 'Yok')} />
                      )}
                      {c.entity_id === 'new' && <DR label="Kayıt" value={c.status === 'approved' ? 'Listede kayıt YOK — oluşturulmalı' : 'Yeni işletme (listede yok; onayda oluşturulur)'} />}
                    </div>
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 8 }}>Başvuran</div>
                      <DR label="Ad Soyad" value={getBizName(c)} />
                      <DR label="Ünvan"    value={getBizRole(c) || '—'} />
                      <DR label="E-posta"  value={c.email} />
                      <DR label="Telefon"  value={getBizPhone(c)} />
                    </div>
                    <div>
                      <div style={{ fontSize: 10, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 8 }}>Mesaj</div>
                      {c.mesaj ? (
                        <div style={{ fontSize: 12, color: C.text, background: C.soft, border: `1px solid ${C.border}`, borderRadius: 9, padding: '10px 12px', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{c.mesaj}</div>
                      ) : <span style={{ fontSize: 12, color: C.muted }}>—</span>}
                    </div>

                    {/* Alt aksiyon çubuğu */}
                    <div style={{ gridColumn: '1/-1', display: 'flex', gap: 8, paddingTop: 12, borderTop: `1px solid ${C.border}` }}>
                      {c.status === 'approved' && c.entity_id === 'new' && (
                        <button onClick={() => onAction(c.id, 'create')} disabled={actionId === c.id}
                          style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: C.navy, color: 'white', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 5 }}>
                          <Ic d={IC.check} size={12} /> {actionId === c.id ? 'Oluşturuluyor…' : 'İşletme Kaydını Oluştur'}
                        </button>
                      )}
                      {c.status === 'approved' && (
                        <button onClick={() => onAction(c.id, 'reject')}
                          style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid rgba(239,68,68,.3)', background: 'rgba(239,68,68,.08)', color: C.red, fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 5 }}>
                          <Ic d={IC.x} size={12} /> Onayı Kaldır
                        </button>
                      )}
                      {c.status === 'rejected' && (
                        <button onClick={() => onAction(c.id, 'approve')}
                          style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid rgba(16,185,129,.3)', background: 'rgba(16,185,129,.08)', color: C.green, fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 5 }}>
                          <Ic d={IC.check} size={12} /> Onaya Al
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DR({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ marginBottom: 6 }}>
      <span style={{ fontSize: 11, color: C.muted }}>{label}: </span>
      <span style={{ fontSize: 12, color: C.text, fontWeight: 500 }}>{value}</span>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   ADMİN DÜZENLEME MODALI
═══════════════════════════════════════════════ */
interface EditField { key: string; label: string; type?: 'text'|'number'|'textarea'|'select'|'photos'; options?: string[] }

const EDIT_FIELDS: Record<string, EditField[]> = {
  klinik:  [
    { key:'premium',   label:'👑 Premium Hesap (true/false)', type:'select', options:['true','false'] },
    { key:'name',      label:'Klinik Adı' },
    { key:'type',      label:'Tür' },
    { key:'il',        label:'İl' },
    { key:'ilce',      label:'İlçe' },
    { key:'adres',     label:'Adres', type:'textarea' },
    { key:'tel',       label:'Telefon' },
    { key:'website',   label:'Website' },
    { key:'logo',      label:'Logo URL' },
    { key:'cover',     label:'Kapak Fotoğrafı URL' },
    { key:'photos',    label:'Fotoğraflar (her satıra bir URL)', type:'photos' },
    { key:'tour360url', label:'360° Sanal Tur URL / iframe kodu', type:'textarea' },
    { key:'photo360',  label:'360° Panorama Fotoğraf URL' },
  ],
  hastane: [
    { key:'premium',   label:'👑 Premium Hesap (true/false)', type:'select', options:['true','false'] },
    { key:'name',      label:'Hastane Adı' },
    { key:'type',      label:'Tür', type:'select', options:['Devlet','Özel','Üniversite'] },
    { key:'il',        label:'İl' },
    { key:'ilce',      label:'İlçe' },
    { key:'adres',     label:'Adres', type:'textarea' },
    { key:'tel',       label:'Telefon' },
    { key:'docs',      label:'Doktor Sayısı', type:'number' },
    { key:'beds',      label:'Yatak Sayısı', type:'number' },
    { key:'website',   label:'Website' },
    { key:'logo',      label:'Logo URL' },
    { key:'cover',     label:'Kapak Fotoğrafı URL' },
    { key:'photos',    label:'Fotoğraflar (her satıra bir URL)', type:'photos' },
    { key:'tour360url', label:'360° Sanal Tur URL / iframe kodu', type:'textarea' },
    { key:'photo360',  label:'360° Panorama Fotoğraf URL' },
  ],
  doktor: [
    { key:'premium',     label:'👑 Premium Hesap (true/false)', type:'select', options:['true','false'] },
    { key:'ad',          label:'Ad' },
    { key:'soyad',       label:'Soyad' },
    { key:'spec',        label:'Uzmanlık' },
    { key:'unvan',       label:'Ünvan' },
    { key:'il',          label:'İl' },
    { key:'ilce',        label:'İlçe' },
    { key:'clinic_name', label:'Klinik/Hastane (kayıtlı kurumun birebir adı)' },
    { key:'kurum_id',    label:'Kurum kimliği (h… / k… — doluysa adın yerine bu kullanılır)' },
    { key:'tel',         label:'Telefon' },
    { key:'fee',         label:'Muayene Ücreti', type:'number' },
    { key:'okul',        label:'Mezun Olduğu Okul' },
    { key:'bio',         label:'Hakkında', type:'textarea' },
    { key:'photo',       label:'Profil Fotoğrafı URL' },
    { key:'photos',      label:'Fotoğraflar (her satıra bir URL)', type:'photos' },
    { key:'tour360url',  label:'360° Sanal Tur URL / iframe kodu', type:'textarea' },
    { key:'photo360',    label:'360° Panorama Fotoğraf URL' },
  ],
  eczane: [
    { key:'premium',    label:'👑 Premium Hesap (true/false)', type:'select', options:['true','false'] },
    { key:'name',       label:'Eczane Adı' },
    { key:'pharmacist', label:'Eczacı Adı' },
    { key:'il',         label:'İl' },
    { key:'ilce',       label:'İlçe' },
    { key:'address',    label:'Adres', type:'textarea' },
    { key:'tel',        label:'Telefon' },
    { key:'cover',      label:'Kapak Fotoğrafı URL' },
    { key:'photos',     label:'Fotoğraflar (her satıra bir URL)', type:'photos' },
    { key:'tour360url', label:'360° Sanal Tur URL / iframe kodu', type:'textarea' },
    { key:'photo360',   label:'360° Panorama Fotoğraf URL' },
  ],
};

function EditModal({ entity, entityType, onClose, onSaved }: {
  entity: Entity;
  entityType: string;
  onClose: () => void;
  onSaved: (updated: Entity) => void;
}) {
  const fields = EDIT_FIELDS[entityType] || [];
  const [form, setForm] = useState<Record<string, any>>(() => {
    const init: Record<string, any> = {};
    fields.forEach(f => {
      if (f.type === 'photos') {
        // string[] → her satırda bir URL
        init[f.key] = Array.isArray(entity[f.key]) ? (entity[f.key] as string[]).join('\n') : '';
      } else {
        init[f.key] = entity[f.key] ?? '';
      }
    });
    return init;
  });
  const [saving, setSaving] = useState(false);
  const [err,    setErr]    = useState('');

  async function handleSave() {
    setSaving(true); setErr('');
    // photos → string[], premium → boolean dönüşümleri (claimed düzenlenmez: "Sahip" düğmesi)
    const payload = { ...form };
    fields.forEach(f => {
      if (f.type === 'photos' && typeof payload[f.key] === 'string') {
        payload[f.key] = payload[f.key].split('\n').map((u: string) => u.trim()).filter(Boolean);
      }
      if (f.key === 'premium') {
        payload[f.key] = payload[f.key] === 'true' || payload[f.key] === true;
      }
    });
    const res = await fetch('/api/admin/update-entity', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entityType, entityId: entity.id, fields: payload }),
    });
    setSaving(false);
    if (res.ok) {
      // payload (dönüştürülmüş) ile birleştir — ham form yazılırsa photos "\n"'li
      // metin, claimed 'true' string olarak listeye döner; kayıt ikinci kez
      // açıldığında fotoğraflar boş gelir ve kaydedince [] yazılırdı.
      const d = await res.json().catch(() => ({}));
      if (d?.uyari) window.alert(d.uyari);
      onSaved({ ...entity, ...payload });
      onClose();
    } else {
      const d = await res.json();
      setErr(d.error || 'Kayıt başarısız.');
    }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 9000, display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end' }}>
      {/* Backdrop */}
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(29,29,31,.32)', backdropFilter: 'blur(3px)' }} />
      {/* Panel */}
      <div style={{ position: 'relative', width: 440, height: '100vh', background: C.card, borderLeft: `1px solid ${C.border}`, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
        {/* Başlık */}
        <div style={{ padding: '20px 24px', borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'sticky', top: 0, background: C.card, zIndex: 1 }}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 600, color: C.text }}>Kaydı Düzenle</div>
            <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{entity.name || `${entity.ad||''} ${entity.soyad||''}`.trim()}</div>
          </div>
          <button onClick={onClose} style={{ background: C.soft, border: `1px solid ${C.border}`, color: C.muted, borderRadius: 8, padding: '6px 10px', cursor: 'pointer', fontFamily: 'inherit', fontSize: 13 }}>✕</button>
        </div>

        {/* Form */}
        <div style={{ padding: '20px 24px', flex: 1 }}>
          {fields.map(f => (
            <div key={f.key} style={{ marginBottom: 14 }}>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 5 }}>{f.label}</label>
              {f.type === 'photos' ? (
                <>
                  <textarea value={form[f.key] || ''} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} rows={4}
                    placeholder={'https://example.com/foto1.jpg\nhttps://example.com/foto2.jpg'}
                    style={{ width: '100%', padding: '9px 11px', borderRadius: 9, border: `1px solid ${C.border}`, background: C.soft, color: C.text, fontSize: 12, fontFamily: 'monospace', outline: 'none', resize: 'vertical', boxSizing: 'border-box' }} />
                  {/* Önizleme */}
                  {form[f.key] && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginTop: 8 }}>
                      {form[f.key].split('\n').filter((u: string) => u.trim()).map((url: string, i: number) => (
                        <div key={i} style={{ aspectRatio: '4/3', borderRadius: 8, overflow: 'hidden', border: `1px solid ${C.border}`, background: C.soft }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={url.trim()} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : f.type === 'textarea' ? (
                <textarea value={form[f.key] || ''} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} rows={3}
                  style={{ width: '100%', padding: '9px 11px', borderRadius: 9, border: `1px solid ${C.border}`, background: C.soft, color: C.text, fontSize: 13, fontFamily: 'inherit', outline: 'none', resize: 'vertical', boxSizing: 'border-box' }} />
              ) : f.type === 'select' ? (
                <select value={form[f.key] || ''} onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))}
                  style={{ width: '100%', padding: '9px 11px', borderRadius: 9, border: `1px solid ${C.border}`, background: C.card, color: C.text, fontSize: 13, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }}>
                  <option value="">Seçin</option>
                  {f.options?.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : (
                <input type={f.type || 'text'} value={form[f.key] || ''} onChange={e => setForm(p => ({ ...p, [f.key]: f.type === 'number' ? Number(e.target.value) : e.target.value }))}
                  style={{ width: '100%', padding: '9px 11px', borderRadius: 9, border: `1px solid ${C.border}`, background: C.soft, color: C.text, fontSize: 13, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }} />
              )}
            </div>
          ))}

          {err && <div style={{ background: 'rgba(239,68,68,.1)', border: '1px solid rgba(239,68,68,.3)', borderRadius: 9, padding: '9px 12px', fontSize: 12, color: C.red, marginBottom: 12 }}>{err}</div>}
        </div>

        {/* Kaydet */}
        <div style={{ padding: '16px 24px', borderTop: `1px solid ${C.border}`, position: 'sticky', bottom: 0, background: C.card }}>
          <button onClick={handleSave} disabled={saving}
            style={{ width: '100%', padding: '12px', borderRadius: 10, border: 'none', background: saving ? 'rgba(184,137,47,.5)' : C.gold, color: 'white', fontSize: 14, fontWeight: 600, cursor: saving ? 'not-allowed' : 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            {saving ? (
              <><svg width="14" height="14" viewBox="0 0 16 16" fill="none" style={{ animation: 'spin .9s linear infinite' }}><circle cx="8" cy="8" r="6" stroke="rgba(255,255,255,.3)" strokeWidth="2"/><path d="M8 2a6 6 0 0 1 6 6" stroke="white" strokeWidth="2" strokeLinecap="round"/></svg> Kaydediliyor...</>
            ) : <><Ic d={IC.check} size={15} /> Kaydet</>}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   İŞLETME LİSTE SEKMESİ (klinik/hastane/doktor/eczane)
═══════════════════════════════════════════════ */
/**
 * Admin — işletmenin erişim listesi + e-postayla SAHİPLİK atama.
 * Hesabı olmayan adrese şifre belirleme daveti gider (sahiplenme onayıyla aynı akış).
 */
function SahiplikModal({ entity, entityType, onClose, onChanged }: {
  entity: Entity;
  entityType: 'klinik' | 'hastane' | 'doktor' | 'eczane';
  onClose: () => void;
  onChanged: () => void;
}) {
  type Erisim = { id: string; email: string; ad: string | null; created_at: string; tip: 'sahip' | 'yonetici'; davet_eden: string | null };
  const [erisimler, setErisimler] = useState<Erisim[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [email, setEmail] = useState('');
  const [ad, setAd] = useState('');
  const [mailGonder, setMailGonder] = useState(true);
  const [calisan, setCalisan] = useState(false);
  const [msj, setMsj] = useState<{ ok: boolean; text: string } | null>(null);

  const ad_ = entityType === 'doktor'
    ? [entity.unvan, entity.ad, entity.soyad].filter(Boolean).join(' ')
    : (entity.name || 'İşletme');

  const yukle = useCallback(async () => {
    try {
      const r = await fetch(`/api/admin/sahiplik?entity_id=${encodeURIComponent(entity.id)}`, { cache: 'no-store' });
      const j = await r.json();
      if (r.ok) setErisimler(j.erisimler || []);
      else setMsj({ ok: false, text: j.error || 'Liste alınamadı.' });
    } catch { setMsj({ ok: false, text: 'Bağlantı hatası.' }); }
    setYukleniyor(false);
  }, [entity.id]);
  useEffect(() => { yukle(); }, [yukle]);

  async function ata() {
    if (!email.trim()) { setMsj({ ok: false, text: 'E-posta girin.' }); return; }
    setCalisan(true); setMsj(null);
    try {
      const r = await fetch('/api/admin/sahiplik', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entity_type: entityType, entity_id: entity.id, email, ad, notify: mailGonder }),
      });
      const j = await r.json();
      if (r.ok && j.ok) {
        setMsj({ ok: true, text: !mailGonder ? 'Sahiplik atandı (e-posta gönderilmedi).'
          : j.yeniHesap ? `Sahiplik atandı. ${email} adresine hesap oluşturma daveti gönderildi.`
          : `Sahiplik atandı. ${email} bilgilendirildi; işletme panelinde görünüyor.` + (j.mailGitti ? '' : ' (E-posta gönderilemedi.)')
          + (j.erkenUye?.not ? ` · ${j.erkenUye.not}` : '')
          + (j.uyari ? ` · Uyarı: ${j.uyari}` : '') });
        setEmail(''); setAd('');
        await yukle(); onChanged();
      } else setMsj({ ok: false, text: j.error || 'Atanamadı.' });
    } catch { setMsj({ ok: false, text: 'Bağlantı hatası.' }); }
    setCalisan(false);
  }

  async function kaldir(e: Erisim) {
    if (!window.confirm(`${e.email} adresinin "${ad_}" erişimi kaldırılsın mı?\n\n${e.tip === 'sahip' ? 'Başka sahip kalmazsa profil "sahiplenilmemiş" duruma döner. Varsa Stripe aboneliği kendiliğinden iptal OLMAZ — gerekirse Premium Üyeler sekmesinden iptal edin.' : 'Yalnızca bu yöneticinin erişimi kalkar.'}`)) return;
    setCalisan(true);
    try {
      const r = await fetch('/api/admin/sahiplik', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: e.id }) });
      const j = await r.json();
      if (r.ok) { setMsj({ ok: true, text: (j.sahipsiz ? 'Erişim kaldırıldı — profil sahiplenilmemiş duruma döndü.' : 'Erişim kaldırıldı.') + (j.uyari ? ` · Uyarı: ${j.uyari}` : '') }); await yukle(); onChanged(); }
      else setMsj({ ok: false, text: j.error || 'Kaldırılamadı.' });
    } catch { setMsj({ ok: false, text: 'Bağlantı hatası.' }); }
    setCalisan(false);
  }

  const inp: React.CSSProperties = { padding: '10px 12px', borderRadius: 9, border: `1px solid ${C.border}`, background: C.soft, color: C.text, fontSize: 13, fontFamily: 'inherit', outline: 'none', minWidth: 0 };
  const tarih = (t: string) => { try { return new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return ''; } };

  return (
    <div onClick={ev => { if (ev.target === ev.currentTarget) onClose(); }}
      style={{ position: 'fixed', inset: 0, background: 'rgba(29,29,31,.32)', zIndex: 500, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '70px 16px 24px', overflowY: 'auto' }}>
      <div style={{ width: '100%', maxWidth: 560, background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ color: C.gold }}><Ic d={IC.users} size={16} /></span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ad_}</div>
            <div style={{ fontSize: 11.5, color: C.muted }}>Sahiplik ve erişim yönetimi</div>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: C.muted, fontSize: 18, cursor: 'pointer', fontFamily: 'inherit' }}>✕</button>
        </div>

        <div style={{ padding: '16px 20px' }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: '.6px', marginBottom: 8 }}>Mevcut erişimler</div>
          {yukleniyor ? (
            <div style={{ fontSize: 13, color: C.muted, padding: '8px 0' }}>Yükleniyor…</div>
          ) : erisimler.length === 0 ? (
            <div style={{ fontSize: 13, color: C.muted, padding: '10px 12px', borderRadius: 9, background: C.soft, border: `1px dashed ${C.border}` }}>
              Bu işletme sahiplenilmemiş — aşağıdan bir e-postaya sahiplik atayabilirsiniz.
            </div>
          ) : erisimler.map(e => (
            <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 9, background: C.soft, border: `1px solid ${C.border}`, marginBottom: 6, flexWrap: 'wrap' }}>
              <div style={{ flex: 1, minWidth: 160 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.email}</div>
                <div style={{ fontSize: 11, color: C.muted }}>{e.ad ? e.ad + ' · ' : ''}{tarih(e.created_at)}{e.davet_eden ? ` · davet: ${e.davet_eden}` : ''}</div>
              </div>
              <span style={{ fontSize: 10.5, fontWeight: 600, padding: '2px 8px', borderRadius: 7, background: e.tip === 'sahip' ? 'rgba(16,185,129,.12)' : 'rgba(59,130,246,.12)', color: e.tip === 'sahip' ? C.green : C.blue, border: `1px solid ${e.tip === 'sahip' ? 'rgba(16,185,129,.3)' : 'rgba(59,130,246,.3)'}`, textTransform: 'uppercase', letterSpacing: '.4px' }}>
                {e.tip === 'sahip' ? 'Sahip' : 'Yönetici'}
              </span>
              <button onClick={() => kaldir(e)} disabled={calisan}
                style={{ padding: '5px 10px', borderRadius: 8, background: 'rgba(239,68,68,.12)', border: '1px solid rgba(239,68,68,.35)', color: '#F87171', fontSize: 11, fontWeight: 600, cursor: calisan ? 'default' : 'pointer', fontFamily: 'inherit' }}>Kaldır</button>
            </div>
          ))}

          <div style={{ fontSize: 11, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: '.6px', margin: '16px 0 8px' }}>E-postayla sahiplik ata</div>
          <div style={{ display: 'grid', gap: 8 }}>
            <input type="email" value={email} onChange={ev => { setEmail(ev.target.value); setMsj(null); }} placeholder="sahip@ornek.com"
              onKeyDown={ev => { if (ev.key === 'Enter') ata(); }} style={inp} />
            <input value={ad} onChange={ev => setAd(ev.target.value)} placeholder="Ad soyad (isteğe bağlı)" maxLength={120} style={inp} />
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: C.dim, cursor: 'pointer' }}>
              <input type="checkbox" checked={mailGonder} onChange={ev => setMailGonder(ev.target.checked)} />
              Bilgilendirme / hesap oluşturma daveti gönder
            </label>
            <button onClick={ata} disabled={calisan}
              style={{ justifySelf: 'start', padding: '10px 20px', borderRadius: 9, border: 'none', background: C.gold, color: '#12294B', fontSize: 13, fontWeight: 600, cursor: calisan ? 'default' : 'pointer', opacity: calisan ? .6 : 1, fontFamily: 'inherit' }}>
              {calisan ? 'İşleniyor…' : 'Sahiplik Ata'}
            </button>
          </div>
          {msj && <div style={{ marginTop: 10, fontSize: 12.5, fontWeight: 600, color: msj.ok ? C.green : '#F87171' }}>{msj.text}</div>}
          <p style={{ fontSize: 11.5, color: C.muted, lineHeight: 1.6, marginTop: 12 }}>
            Atanan kişi panelde bu işletmenin sahibi olur: randevu, takvim, hasta, yorum, profil ve Pro abonelik işlemlerini yapabilir.
            Hekimhane hesabı yoksa şifre belirleyip hesabını oluşturacağı bir davet bağlantısı gönderilir.
          </p>
        </div>
      </div>
    </div>
  );
}

function EntityTab({ entityType }: { entityType: 'klinikler' | 'hastaneler' | 'doktorlar' | 'eczaneler' }) {
  const [items,        setItems]        = useState<Entity[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [search,       setSearch]       = useState('');
  const [page,         setPage]         = useState(0);
  const [editEntity,   setEditEntity]   = useState<Entity | null>(null);
  const [sahipEntity,  setSahipEntity]  = useState<Entity | null>(null);   // sahiplik atama penceresi
  const [deleteId,     setDeleteId]     = useState<string | null>(null); // 1. tık: id
  const [deleting,     setDeleting]     = useState(false);
  const PAGE_SIZE = 20;

  // doktorlar → ad, diğerleri → name
  const orderField = entityType === 'doktorlar' ? 'ad' : 'name';
  const typeKey = entityType.slice(0,-3) as 'klinik' | 'hastane' | 'doktor' | 'eczane';
  const meta = ENTITY_META[typeKey] || { color: C.blue, icon: IC.hastane, label: entityType };
  // İşlem sütunu: Düzenle + Sahip + Gör + Sil (doktorda ayrıca Gizli/Açık) — dar ekranda
  // kart yatay kaydırılır, satırlar kesilmez.
  const KOLONLAR = typeKey === 'doktor' ? '1fr 100px 70px 80px 330px' : '1fr 100px 70px 80px 260px';
  const TABLO_MIN = typeKey === 'doktor' ? 1000 : 930;

  // Arama değişince sayfa sıfırlanır
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => {
    const t = setTimeout(() => { setDebouncedSearch(search); setPage(0); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    const sb = createSupabaseBrowser();
    const from = page * PAGE_SIZE;
    const to   = from + PAGE_SIZE - 1;
    let q = (sb as any).from(entityType).select('*').order(orderField, { ascending: true });

    if (debouncedSearch.trim()) {
      const s = `%${debouncedSearch.trim()}%`;
      if (entityType === 'doktorlar') {
        // ad + soyad ya da il üzerinde arama
        q = q.or(`ad.ilike.${s},soyad.ilike.${s},il.ilike.${s}`);
      } else {
        q = q.or(`name.ilike.${s},il.ilike.${s}`);
      }
    }

    const { data } = await q.range(from, to);
    setItems(data || []);
    setLoading(false);
  }, [entityType, page, orderField, debouncedSearch]);

  useEffect(() => { load(); }, [load]);

  const filtered = items; // Filtreleme artık Supabase tarafında yapılıyor

  async function handleDelete(id: string) {
    if (deleteId !== id) { setDeleteId(id); return; }        // 1. tık: onay bekleniyor
    setDeleting(true);
    try {
      const res = await fetch('/api/admin/delete-entity', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entityId: id, entityType: entityType }),
      });
      if (res.ok) {
        setItems(prev => prev.filter(it => it.id !== id));
      } else {
        const d = await res.json();
        alert('Silinemedi: ' + (d.error || 'Hata'));
      }
    } catch { alert('Bağlantı hatası'); }
    setDeleteId(null);
    setDeleting(false);
  }

  async function toggleContact(id: string, current: boolean) {
    const next = !current; // current=hidden? → aç/kapa
    const res = await fetch('/api/admin/toggle-contact', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ doktorId: id, hidden: next }),
    });
    if (res.ok) {
      setItems(prev => prev.map(it => it.id === id ? { ...it, contact_hidden: next } : it));
    } else {
      const d = await res.json().catch(() => ({}));
      alert('İletişim durumu değiştirilemedi: ' + (d.error || 'Hata'));
    }
  }

  const labels: Record<string, string> = {
    klinikler:  'Klinik', hastaneler: 'Hastane',
    doktorlar:  'Doktor', eczaneler:  'Eczane',
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 600, color: C.text, letterSpacing: '-0.2px', margin: 0 }}>{labels[entityType]} Listesi</h2>
          <p style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>Tüm kayıtlı {labels[entityType].toLowerCase()}ler</p>
        </div>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <span style={{ position: 'absolute', left: 10, color: C.muted }}><Ic d={IC.search} size={14} /></span>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="İsim veya şehir ara..."
            style={{ paddingLeft: 32, paddingRight: 12, paddingTop: 8, paddingBottom: 8, borderRadius: 9, border: `1px solid ${C.border}`, background: C.card, color: C.text, fontSize: 12, fontFamily: 'inherit', outline: 'none', width: 220 }} />
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 48, color: C.muted }}>Yükleniyor...</div>
      ) : filtered.length === 0 ? (
        <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, padding: 48, textAlign: 'center', color: C.muted, fontSize: 13 }}>Kayıt bulunamadı.</div>
      ) : (
        <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, overflowX: 'auto' }}>
          {/* Tablo başlığı */}
          <div style={{ display: 'grid', gridTemplateColumns: KOLONLAR, gap: 12, minWidth: TABLO_MIN, padding: '10px 18px', borderBottom: `1px solid ${C.border}`, background: C.soft }}>
            {['İşletme / Ad', 'Şehir', 'Puan', 'Sahiplenilmiş', 'İşlemler'].map(h => (
              <div key={h} style={{ fontSize: 10, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{h}</div>
            ))}
          </div>

          {filtered.map((e, i) => {
            // Doktorlar: ad + soyad; diğerleri: name — 55 karakterden uzunsa kes
            const rawName = typeKey === 'doktor'
              ? `${e.ad||''} ${e.soyad||''}`.trim()
              : (e.name || '');
            const name     = rawName.length > 55 ? rawName.slice(0, 55) + '…' : rawName;
            const isBadName = rawName.length > 55; // bio metni girilmiş olabilir
            // Doktorlar için alt satır: uzmanlık; diğerleri: il / ilçe
            const subtitle = typeKey === 'doktor'
              ? [e.spec, e.il && e.ilce ? `${e.il} / ${e.ilce}` : e.il].filter(Boolean).join(' · ')
              : (e.il && e.ilce ? `${e.il} / ${e.ilce}` : e.il || e.id);
            const url  = getProfileUrl(typeKey, e);
            const isClaimed = e.claimed === true;
            return (
              <div key={e.id} style={{ display: 'grid', gridTemplateColumns: KOLONLAR, gap: 12, minWidth: TABLO_MIN, padding: '12px 18px', borderBottom: i < filtered.length - 1 ? `1px solid ${C.border}` : 'none', alignItems: 'center' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name || <span style={{ color: C.muted, fontStyle: 'italic' }}>İsim yok</span>}</span>
                    {isBadName && <span style={{ flexShrink: 0, fontSize: 9, fontWeight: 600, padding: '1px 6px', borderRadius: 6, background: 'rgba(239,68,68,.15)', color: '#F87171', border: '1px solid rgba(239,68,68,.3)' }}>Düzelt</span>}
                  </div>
                  <div style={{ fontSize: 11, color: C.muted, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{subtitle}</div>
                </div>
                <div style={{ fontSize: 12, color: C.muted }}>{e.il || '—'}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ color: C.gold }}><Ic d={IC.star} size={12} /></span>
                  <span style={{ fontSize: 12, color: C.text }}>{e.rat?.toFixed(1) || '—'}</span>
                </div>
                <div>
                  {/* doktorlar.claimed kolonu migration ile eklendi — rozet artık her türde */}
                  <span style={{ fontSize: 11, fontWeight: 600, color: isClaimed ? C.green : C.muted, background: isClaimed ? 'rgba(16,185,129,.12)' : C.soft, padding: '2px 9px', borderRadius: 8, border: `1px solid ${isClaimed ? 'rgba(16,185,129,.3)' : C.border}` }}>
                    {isClaimed ? 'Evet' : 'Hayır'}
                  </span>
                </div>
                {/* İşlemler: Düzenle + Sahip + Gör + Sil */}
                <div style={{ display: 'flex', gap: 5, flexWrap: 'nowrap', justifyContent: 'flex-end' }}>
                  <button onClick={() => setEditEntity(e)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 9px', borderRadius: 8, background: 'rgba(184,137,47,.1)', border: `1px solid rgba(184,137,47,.3)`, color: C.gold, fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}>
                    <Ic d={IC.edit} size={11} /> Düzenle
                  </button>
                  {/* Sahiplik: e-postayla ata / kaldır */}
                  <button onClick={() => setSahipEntity(e)} title="Sahiplik ata veya kaldır"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 9px', borderRadius: 8, background: isClaimed ? 'rgba(16,185,129,.12)' : C.soft, border: `1px solid ${isClaimed ? 'rgba(16,185,129,.3)' : C.border}`, color: isClaimed ? C.green : C.muted, fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}>
                    <Ic d={IC.users} size={11} /> Sahip
                  </button>
                  {/* İletişim gizle/aç — yalnız e-postası olan doktorlar (ör. Bobath) */}
                  {typeKey === 'doktor' && e.email && (
                    <button onClick={() => toggleContact(e.id, e.contact_hidden !== false)}
                      title={e.contact_hidden !== false ? 'İletişim gizli — açmak için tıklayın' : 'İletişim açık — gizlemek için tıklayın'}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 8px', borderRadius: 8, background: e.contact_hidden !== false ? C.soft : 'rgba(16,185,129,.12)', border: `1px solid ${e.contact_hidden !== false ? C.border : 'rgba(16,185,129,.3)'}`, color: e.contact_hidden !== false ? C.muted : C.green, fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap' }}>
                      <Ic d={e.contact_hidden !== false ? 'M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2z M7 11V7a5 5 0 0 1 10 0v4' : 'M19 11H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2z M7 11V7a5 5 0 0 1 9.9-1'} size={11} />
                      {e.contact_hidden !== false ? 'Gizli' : 'Açık'}
                    </button>
                  )}
                  {url && (
                    <a href={url} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 8px', borderRadius: 8, background: C.soft, border: `1px solid ${C.border}`, color: C.muted, fontSize: 11, fontWeight: 600, textDecoration: 'none' }}>
                      <Ic d={IC.eye} size={11} />
                    </a>
                  )}
                  {/* Silme: 1. tık kırmızıya döner + "Eminmisiniz?" yazar, 2. tık siler */}
                  <button
                    onClick={() => handleDelete(e.id)}
                    disabled={deleting && deleteId === e.id}
                    title={deleteId === e.id ? 'Onaylamak için tekrar tıklayın' : 'Sil'}
                    style={{
                      display: 'inline-flex', alignItems: 'center', gap: 4,
                      padding: deleteId === e.id ? '5px 8px' : '5px 8px',
                      borderRadius: 8,
                      background: deleteId === e.id ? 'rgba(239,68,68,.18)' : C.soft,
                      border: `1px solid ${deleteId === e.id ? 'rgba(239,68,68,.5)' : C.border}`,
                      color: deleteId === e.id ? '#EF4444' : C.dim,
                      fontSize: 11, fontWeight: deleteId === e.id ? 600 : 600,
                      cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
                      transition: 'all .15s',
                    }}
                    onMouseLeave={() => { if (deleteId === e.id) { /* bekle */ } }}
                  >
                    {deleteId === e.id
                      ? <><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 9v4M12 17h.01M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>Eminmisiniz?</>
                      : <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                    }
                  </button>
                  {/* İptal butonu — 1. tıktan sonra görünür */}
                  {deleteId === e.id && (
                    <button
                      onClick={() => setDeleteId(null)}
                      style={{ display: 'inline-flex', alignItems: 'center', padding: '5px 7px', borderRadius: 8, background: C.soft, border: `1px solid ${C.border}`, color: C.muted, fontSize: 11, cursor: 'pointer', fontFamily: 'inherit' }}
                      title="İptal">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sayfalama */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 16, justifyContent: 'center' }}>
        <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}
          style={{ padding: '7px 16px', borderRadius: 9, border: `1px solid ${C.border}`, background: 'transparent', color: page === 0 ? C.muted : C.text, cursor: page === 0 ? 'not-allowed' : 'pointer', fontSize: 12, fontWeight: 600, fontFamily: 'inherit' }}>
          ← Önceki
        </button>
        <span style={{ fontSize: 12, color: C.muted }}>Sayfa {page + 1}</span>
        <button onClick={() => setPage(p => p + 1)} disabled={items.length < PAGE_SIZE}
          style={{ padding: '7px 16px', borderRadius: 9, border: `1px solid ${C.border}`, background: 'transparent', color: items.length < PAGE_SIZE ? C.muted : C.text, cursor: items.length < PAGE_SIZE ? 'not-allowed' : 'pointer', fontSize: 12, fontWeight: 600, fontFamily: 'inherit' }}>
          Sonraki →
        </button>
      </div>

      {/* Sahiplik Modali */}
      {sahipEntity && (
        <SahiplikModal
          entity={sahipEntity}
          entityType={typeKey}
          onClose={() => setSahipEntity(null)}
          onChanged={load}
        />
      )}

      {/* Düzenleme Modali */}
      {editEntity && (
        <EditModal
          entity={editEntity}
          entityType={typeKey}
          onClose={() => setEditEntity(null)}
          onSaved={updated => setItems(prev => prev.map(it => it.id === updated.id ? updated : it))}
        />
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   SİSTEM & DB SEKMESİ
═══════════════════════════════════════════════ */
const MIGRATION_SQL = `-- Eksik kolonları ekle (IF NOT EXISTS — güvenli)
ALTER TABLE klinikler  ADD COLUMN IF NOT EXISTS tour360url TEXT;
ALTER TABLE klinikler  ADD COLUMN IF NOT EXISTS photo360   TEXT;
ALTER TABLE klinikler  ADD COLUMN IF NOT EXISTS photos     TEXT[];
ALTER TABLE hastaneler ADD COLUMN IF NOT EXISTS tour360url TEXT;
ALTER TABLE hastaneler ADD COLUMN IF NOT EXISTS photo360   TEXT;
ALTER TABLE hastaneler ADD COLUMN IF NOT EXISTS photos     TEXT[];
ALTER TABLE doktorlar  ADD COLUMN IF NOT EXISTS tour360url TEXT;
ALTER TABLE doktorlar  ADD COLUMN IF NOT EXISTS photo360   TEXT;
ALTER TABLE doktorlar  ADD COLUMN IF NOT EXISTS photos     TEXT[];
ALTER TABLE eczaneler  ADD COLUMN IF NOT EXISTS tour360url TEXT;
ALTER TABLE eczaneler  ADD COLUMN IF NOT EXISTS photo360   TEXT;
ALTER TABLE eczaneler  ADD COLUMN IF NOT EXISTS photos     TEXT[];
ALTER TABLE yorumlar   ADD COLUMN IF NOT EXISTS reply_text TEXT;
ALTER TABLE yorumlar   ADD COLUMN IF NOT EXISTS reply_at   TIMESTAMPTZ;

-- Admin düzeltmeleri: eczane düzenleme + doktor sahiplenme işareti
ALTER TABLE eczaneler  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE doktorlar  ADD COLUMN IF NOT EXISTS claimed    BOOLEAN DEFAULT FALSE;
UPDATE doktorlar d SET claimed = TRUE WHERE claimed IS DISTINCT FROM TRUE
  AND EXISTS (SELECT 1 FROM claim_requests c WHERE c.entity_type='doktor' AND c.entity_id=d.id AND c.status='approved');

-- Makale gönderim / onay akışı (panel → admin → blog)
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS status       TEXT DEFAULT 'published';
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS author_email TEXT;
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS entity_id    TEXT;
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS entity_type  TEXT;
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS entity_name  TEXT;
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS okuma_dk     INTEGER;
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS red_notu     TEXT;
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS kaynak       TEXT;
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS sponsorlu    BOOLEAN DEFAULT false;
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS website      TEXT;
UPDATE blog_posts SET status = 'published' WHERE status IS NULL AND published = true;
UPDATE blog_posts SET status = 'pending'   WHERE status IS NULL AND published = false;
CREATE INDEX IF NOT EXISTS blog_posts_status_idx       ON blog_posts (status);
CREATE INDEX IF NOT EXISTS blog_posts_author_email_idx ON blog_posts (author_email);

NOTIFY pgrst, 'reload schema';`;

/* ═══════════════════════════════════════════════
   360° ÇEKİM TALEPLERİ SEKMESİ
═══════════════════════════════════════════════ */
interface CekimTalebi {
  id: string;
  isletme_adi: string;
  isletme_turu: string | null;
  il: string | null;
  ilce: string | null;
  ad_soyad: string;
  tel: string;
  email: string | null;
  notlar: string | null;
  durum: string;
  created_at: string;
  /** Kaydın geldiği tablo — durum güncellemesi doğru tabloya yazılır */
  _source?: 'cekim' | 'randevu';
}

// randevu_talepleri.status ↔ cekim_talepleri.durum eşlemesi
const RANDEVU_TO_DURUM: Record<string, string> = {
  yeni: 'beklemede', arandi: 'iletisime_gecildi', tamamlandi: 'tamamlandi', iptal: 'iptal',
};
const DURUM_TO_RANDEVU: Record<string, string> = {
  beklemede: 'yeni', iletisime_gecildi: 'arandi', tamamlandi: 'tamamlandi', iptal: 'iptal',
};

const DURUM_LABELS: Record<string, { label: string; color: string }> = {
  beklemede:        { label: 'Beklemede',         color: C.amber  },
  iletisime_gecildi:{ label: 'İletişime Geçildi', color: C.blue   },
  tamamlandi:       { label: 'Tamamlandı',        color: C.green  },
  iptal:            { label: 'İptal',             color: C.red    },
};

function CekimTalepleriTab() {
  const [talepler, setTalepler]   = useState<CekimTalebi[]>([]);
  const [loading,  setLoading]    = useState(true);
  const [filter,   setFilter]     = useState<string>('all');
  const [srcFilter, setSrcFilter] = useState<'all' | 'randevu' | 'cekim'>('all');
  const [updating, setUpdating]   = useState<string | null>(null);

  // Talepler service-role rotadan gelir (/api/admin/talepler). Tarayıcıdan
  // doğrudan okumak, hasta verisi taşıyan tablolarda herkese açık SELECT
  // politikası gerektiriyordu.
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/talepler', { cache: 'no-store' });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || `HTTP ${res.status}`);
      setTalepler((j.talepler || []) as CekimTalebi[]);
    } catch (e: any) {
      alert('Talepler yüklenemedi: ' + (e?.message || 'bilinmeyen hata'));
      setTalepler([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const updateDurum = async (id: string, durum: string) => {
    setUpdating(id);
    const talep  = talepler.find(t => t.id === id);
    const onceki = talep?.durum;
    // İyimser güncelle; sunucu reddederse geri al (eski sürüm hatayı hiç kontrol etmiyordu)
    setTalepler(prev => prev.map(t => t.id === id ? { ...t, durum } : t));
    try {
      const res = await fetch('/api/admin/talepler', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, source: talep?._source || 'cekim', durum }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || `HTTP ${res.status}`);
    } catch (e: any) {
      setTalepler(prev => prev.map(t => t.id === id ? { ...t, durum: onceki || t.durum } : t));
      alert('Durum güncellenemedi: ' + (e?.message || 'bilinmeyen hata'));
    }
    setUpdating(null);
  };

  const bySrc = srcFilter === 'all' ? talepler : talepler.filter(t => t._source === srcFilter);
  const shown = filter === 'all' ? bySrc : bySrc.filter(t => t.durum === filter);
  const randevuCount = talepler.filter(t => t._source === 'randevu').length;
  const cekimCount   = talepler.filter(t => t._source === 'cekim').length;
  const randevuBekleyen = talepler.filter(t => t._source === 'randevu' && t.durum === 'beklemede').length;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 600, color: C.text, margin: 0, letterSpacing: '-0.2px', display: 'flex', alignItems: 'center', gap: 10 }}>
            Randevu &amp; Çekim Talepleri
            {randevuBekleyen > 0 && (
              <span style={{ fontSize: 12, fontWeight: 600, color: '#065F46', background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: 20, padding: '3px 11px' }}>
                {randevuBekleyen} yeni randevu
              </span>
            )}
          </h2>
          <p style={{ fontSize: 13, color: C.muted, margin: '4px 0 0' }}>
            Ziyaretçilerden gelen randevu talepleri ve işletmelerden gelen 360° çekim talepleri
          </p>
        </div>
        <a href="/360-fotograf" target="_blank" rel="noopener"
          style={{ padding: '9px 18px', borderRadius: 10, background: 'rgba(184,137,47,.15)', border: '1px solid rgba(184,137,47,.3)', color: C.gold, fontSize: 12, fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={C.gold} strokeWidth="2.5" strokeLinecap="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
          Çekim Sayfasını Görüntüle
        </a>
      </div>

      {/* Kaynak filtresi: Randevu / Çekim */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        {([
          { k: 'all' as const,     label: `Tümü (${talepler.length})`,    color: C.text },
          { k: 'randevu' as const, label: `Randevu (${randevuCount})`,     color: '#059669' },
          { k: 'cekim' as const,   label: `360° Çekim (${cekimCount})`,    color: C.gold },
        ]).map(s => (
          <button key={s.k} onClick={() => setSrcFilter(s.k)}
            style={{ padding: '8px 16px', borderRadius: 10, fontSize: 13, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer',
              background: srcFilter === s.k ? s.color : C.panel,
              color: srcFilter === s.k ? '#fff' : C.muted,
              border: `1px solid ${srcFilter === s.k ? s.color : C.border}`, transition: 'all .15s' }}>
            {s.label}
          </button>
        ))}
      </div>

      {/* Özet kartlar */}
      <div className="m-grid-2" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 24 }}>
        {(['all', 'beklemede', 'iletisime_gecildi', 'tamamlandi'] as const).map(k => {
          const count = k === 'all' ? talepler.length : talepler.filter(t => t.durum === k).length;
          const info  = k === 'all' ? { label: 'Toplam', color: C.text } : DURUM_LABELS[k] || { label: k, color: C.muted };
          return (
            <button key={k} onClick={() => setFilter(k)}
              style={{ background: filter === k ? C.card : C.panel, border: `1px solid ${filter === k ? info.color : C.border}`, borderRadius: 14, padding: '16px 20px', textAlign: 'left', cursor: 'pointer', fontFamily: 'inherit', transition: 'all .15s' }}>
              <div style={{ fontSize: 24, fontWeight: 600, color: info.color, lineHeight: 1 }}>{count}</div>
              <div style={{ fontSize: 12, color: C.muted, marginTop: 4, fontWeight: 600 }}>{info.label}</div>
            </button>
          );
        })}
      </div>

      {/* Tablo */}
      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: C.muted }}>Yükleniyor…</div>
      ) : shown.length === 0 ? (
        <div style={{ background: C.card, borderRadius: 16, border: `1px solid ${C.border}`, padding: '48px 24px', textAlign: 'center', color: C.muted }}>
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="1.5" strokeLinecap="round" style={{ display: 'block', margin: '0 auto 12px' }}><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
          {srcFilter === 'randevu' ? 'Henüz randevu talebi yok.' : srcFilter === 'cekim' ? 'Henüz çekim talebi yok.' : 'Henüz talep yok.'}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {shown.map(t => {
            const durum = DURUM_LABELS[t.durum] || { label: t.durum, color: C.muted };
            return (
              <div key={t.id} style={{ background: C.card, borderRadius: 16, border: `1px solid ${C.border}`, borderLeft: t._source === 'randevu' ? '4px solid #059669' : `1px solid ${C.border}`, padding: '20px 24px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
                  {/* Sol: bilgiler */}
                  <div style={{ flex: 1, minWidth: 240 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, flexWrap: 'wrap' }}>
                      {t._source === 'randevu' && (
                        <span style={{ fontSize: 10, fontWeight: 600, color: '#fff', background: '#059669', borderRadius: 6, padding: '2px 8px', textTransform: 'uppercase', letterSpacing: '.5px' }}>Randevu</span>
                      )}
                      <span style={{ fontSize: 16, fontWeight: 600, color: C.text }}>{t.isletme_adi}</span>
                      {t.isletme_turu && (
                        <span style={{ fontSize: 10, fontWeight: 600, color: C.gold, background: 'rgba(184,137,47,.12)', border: '1px solid rgba(184,137,47,.25)', borderRadius: 6, padding: '2px 8px', textTransform: 'uppercase' }}>{t._source === 'randevu' ? t.isletme_turu.replace('randevu-', '') : t.isletme_turu}</span>
                      )}
                      <span style={{ fontSize: 10, fontWeight: 600, color: durum.color, background: `${durum.color}18`, border: `1px solid ${durum.color}40`, borderRadius: 6, padding: '2px 8px' }}>
                        {durum.label}
                      </span>
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: 13, color: C.muted }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="2" strokeLinecap="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                        {t.ad_soyad}
                      </span>
                      <a href={`tel:${t.tel}`} style={{ display: 'flex', alignItems: 'center', gap: 5, color: C.gold, textDecoration: 'none', fontWeight: 600 }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={C.gold} strokeWidth="2" strokeLinecap="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.45 2 2 0 0 1 3.59 1.27h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 9a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                        {t.tel}
                      </a>
                      {t.email && (
                        <a href={`mailto:${t.email}`} style={{ display: 'flex', alignItems: 'center', gap: 5, color: C.blue, textDecoration: 'none' }}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={C.blue} strokeWidth="2" strokeLinecap="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                          {t.email}
                        </a>
                      )}
                      {(t.il || t.ilce) && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="2" strokeLinecap="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                          {[t.ilce, t.il].filter(Boolean).join(', ')}
                        </span>
                      )}
                      <span style={{ fontSize: 11, color: C.dim }}>
                        {new Date(t.created_at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    {t.notlar && (
                      <div style={{ marginTop: 10, padding: '8px 12px', background: C.soft, borderRadius: 8, fontSize: 12, color: C.muted, borderLeft: `3px solid ${C.border}` }}>
                        {t.notlar}
                      </div>
                    )}
                  </div>

                  {/* Sağ: durum seçici */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 160 }}>
                    <div style={{ fontSize: 10, fontWeight: 600, color: C.dim, textTransform: 'uppercase', letterSpacing: '.5px' }}>Durumu Güncelle</div>
                    {Object.entries(DURUM_LABELS).map(([k, v]) => (
                      <button key={k} onClick={() => updateDurum(t.id, k)} disabled={updating === t.id}
                        style={{ padding: '6px 12px', borderRadius: 8, border: `1px solid ${t.durum === k ? v.color : C.border}`, background: t.durum === k ? `${v.color}22` : 'transparent', color: t.durum === k ? v.color : C.muted, fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left', transition: 'all .15s' }}>
                        {t.durum === k ? '● ' : '○ '}{v.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   E-POSTA LİSTELERİ SEKMESİ
═══════════════════════════════════════════════ */
interface EmailAbone {
  id: string;
  email: string;
  isim: string | null;
  tip: 'isletme' | 'hasta';
  kaynak: string | null;
  entity_id: string | null;
  entity_type: string | null;
  entity_name: string | null;
  aktif: boolean;
  created_at: string;
}

function EmailListesiTab() {
  const sb = createSupabaseBrowser();
  const [aboneler,    setAboneler]    = useState<EmailAbone[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [tipFilter,   setTipFilter]   = useState<'hepsi' | 'hasta' | 'isletme'>('hepsi');
  const [search,      setSearch]      = useState('');
  const [entityFilter,setEntityFilter]= useState('');
  const [page,        setPage]        = useState(0);

  const PAGE_SIZE = 50;

  const KAYNAK_LABEL: Record<string, string> = {
    giris: 'Giriş', kayit: 'Kayıt', sahiplenme: 'Sahiplenme',
    profil: 'Profil', form: 'Form', randevu: 'Randevu',
  };

  useEffect(() => {
    loadData();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function loadData() {
    setLoading(true);
    // Service-role rota: RLS'e takılmaz ve 1000 satır tavanına takılmaz
    // (sunucu sayfalayıp hepsini getirir; eski .limit(2000) 1000'de kesiliyordu).
    try {
      const res = await fetch('/api/admin/aboneler', { cache: 'no-store' });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || `HTTP ${res.status}`);
      setAboneler(j.aboneler || []);
    } catch (e: any) {
      alert('Abone listesi yüklenemedi: ' + (e?.message || 'bilinmeyen hata'));
      setAboneler([]);
    }
    setLoading(false);
  }

  /* Filtreleme */
  const filtered = aboneler.filter(a => {
    if (tipFilter !== 'hepsi' && a.tip !== tipFilter) return false;
    if (entityFilter && a.entity_name && !a.entity_name.toLowerCase().includes(entityFilter.toLowerCase())) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        a.email.toLowerCase().includes(q) ||
        (a.isim || '').toLowerCase().includes(q) ||
        (a.entity_name || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const hasta    = aboneler.filter(a => a.tip === 'hasta');
  const isletme  = aboneler.filter(a => a.tip === 'isletme');
  const paged    = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);

  /* Öne çıkan işletmeler (entity bazlı grupla) */
  const entityGroups: Record<string, { name: string; type: string; count: number }> = {};
  aboneler.filter(a => a.entity_id && a.entity_name).forEach(a => {
    const k = a.entity_id!;
    if (!entityGroups[k]) entityGroups[k] = { name: a.entity_name!, type: a.entity_type || '', count: 0 };
    entityGroups[k].count++;
  });
  const topEntities = Object.values(entityGroups).sort((a, b) => b.count - a.count).slice(0, 5);

  /* CSV Export */
  function exportCSV() {
    const rows = [
      ['E-posta', 'İsim', 'Tip', 'Kaynak', 'İşletme', 'İşletme Tipi', 'Aktif', 'Tarih'],
      ...filtered.map(a => [
        a.email, a.isim || '', a.tip, a.kaynak || '',
        a.entity_name || '', a.entity_type || '',
        a.aktif ? 'Evet' : 'Hayır',
        new Date(a.created_at).toLocaleDateString('tr-TR'),
      ]),
    ];
    const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url; a.download = `hekimhane-aboneler-${tipFilter}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: 300, color: C.muted, gap: 10 }}>
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" style={{ animation: 'spin .9s linear infinite' }}>
        <circle cx="10" cy="10" r="8" stroke="${C.border}" strokeWidth="2.5"/>
        <path d="M10 2a8 8 0 0 1 8 8" stroke={C.gold} strokeWidth="2.5" strokeLinecap="round"/>
      </svg>
      <span style={{ fontSize: 14 }}>Yükleniyor...</span>
    </div>
  );

  return (
    <div>
      {/* Başlık */}
      <div style={{ marginBottom: 28 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, color: C.text, margin: 0, letterSpacing: '-0.2px' }}>E-posta Listeleri</h2>
        <p style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>Tüm aboneler — giriş, kayıt, sahiplenme, profil ve form kaynaklarından toplanan</p>
      </div>

      {/* Özet kartlar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14, marginBottom: 24 }}>
        {[
          { label: 'Toplam Abone',   value: aboneler.length,  color: C.blue,   desc: 'tüm segmentler' },
          { label: 'Hasta / Kullanıcı', value: hasta.length,  color: C.green,  desc: 'genel kullanıcı' },
          { label: 'Doktor / İşletme',  value: isletme.length,color: C.gold,   desc: 'işletme sahibi' },
        ].map(s => (
          <div key={s.label} style={{ background: C.card, borderRadius: 14, padding: '20px', border: `1px solid ${C.border}` }}>
            <div style={{ fontSize: 28, fontWeight: 600, color: s.color, lineHeight: 1, marginBottom: 6 }}>{s.value.toLocaleString('tr-TR')}</div>
            <div style={{ fontSize: 12, fontWeight: 600, color: C.muted }}>{s.label}</div>
            <div style={{ fontSize: 11, color: s.color, marginTop: 2, opacity: .7 }}>{s.desc}</div>
          </div>
        ))}
      </div>

      {/* Top işletmeler */}
      {topEntities.length > 0 && (
        <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, padding: '16px 20px', marginBottom: 24 }}>
          <div style={{ fontSize: 11, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.8px', marginBottom: 12 }}>En Fazla Abone Toplayan İşletmeler</div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {topEntities.map((e, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, background: C.soft, borderRadius: 10, padding: '8px 14px', border: `1px solid ${C.border}` }}>
                <div style={{ width: 24, height: 24, borderRadius: 7, background: C.navy + '66', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <span style={{ fontSize: 10, fontWeight: 600, color: C.gold }}>{i + 1}</span>
                </div>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: C.text }}>{e.name}</div>
                  <div style={{ fontSize: 10, color: C.muted }}>{e.type} · {e.count} abone</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filtre + Arama + Export */}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 16, flexWrap: 'wrap' }}>
        {/* Segment filtre */}
        <div style={{ display: 'flex', gap: 4, background: C.soft, borderRadius: 10, padding: 4 }}>
          {(['hepsi', 'hasta', 'isletme'] as const).map(t => (
            <button key={t} onClick={() => { setTipFilter(t); setPage(0); }}
              style={{ padding: '6px 14px', borderRadius: 8, border: 'none', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, fontWeight: tipFilter === t ? 600 : 500, background: tipFilter === t ? C.navy : 'transparent', color: tipFilter === t ? 'white' : C.muted, transition: 'all .15s' }}>
              {t === 'hepsi' ? 'Hepsi' : t === 'hasta' ? 'Hasta / Kullanıcı' : 'Doktor / İşletme'}
            </button>
          ))}
        </div>

        {/* Arama */}
        <div style={{ position: 'relative', flex: 1, minWidth: 200 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="2" strokeLinecap="round" style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)' }}>
            <path d={IC.search}/>
          </svg>
          <input value={search} onChange={e => { setSearch(e.target.value); setPage(0); }}
            placeholder="E-posta veya isim ara..."
            style={{ width: '100%', padding: '8px 12px 8px 32px', borderRadius: 10, border: `1px solid ${C.border}`, background: C.card, color: C.text, fontSize: 13, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box' }} />
        </div>

        {/* İşletme filtre */}
        <input value={entityFilter} onChange={e => { setEntityFilter(e.target.value); setPage(0); }}
          placeholder="İşletme adı filtrele..."
          style={{ padding: '8px 12px', borderRadius: 10, border: `1px solid ${C.border}`, background: C.card, color: C.text, fontSize: 13, fontFamily: 'inherit', outline: 'none', width: 180 }} />

        {/* Yenile */}
        <button onClick={loadData}
          style={{ padding: '8px 14px', borderRadius: 10, border: `1px solid ${C.border}`, background: 'transparent', color: C.muted, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
          <Ic d={IC.refresh} size={13} /> Yenile
        </button>

        {/* CSV Export */}
        <button onClick={exportCSV}
          style={{ padding: '8px 16px', borderRadius: 10, border: 'none', background: C.gold, color: '#111', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>
          </svg>
          CSV İndir ({filtered.length})
        </button>
      </div>

      {/* Liste */}
      <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, overflow: 'hidden' }}>
        {/* Header */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px 100px 100px 140px 80px', gap: 12, padding: '10px 18px', borderBottom: `1px solid ${C.border}`, fontSize: 10, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.8px' }}>
          <span>E-posta / İsim</span>
          <span>Segment</span>
          <span>Kaynak</span>
          <span>İşletme</span>
          <span>Tarih</span>
          <span>Durum</span>
        </div>

        {paged.length === 0 ? (
          <div style={{ padding: '48px', textAlign: 'center', color: C.muted, fontSize: 13 }}>
            {search || entityFilter ? 'Aramanızla eşleşen kayıt bulunamadı.' : 'Henüz abone yok.'}
          </div>
        ) : paged.map((a, i) => (
          <div key={a.id} style={{ display: 'grid', gridTemplateColumns: '1fr 120px 100px 100px 140px 80px', gap: 12, padding: '12px 18px', alignItems: 'center', borderBottom: i < paged.length - 1 ? `1px solid ${C.border}` : 'none', transition: 'background .12s' }}
            onMouseEnter={e => (e.currentTarget.style.background = C.soft)}
            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>

            {/* E-posta + isim */}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.email}</div>
              {a.isim && <div style={{ fontSize: 11, color: C.muted, marginTop: 1 }}>{a.isim}</div>}
            </div>

            {/* Segment */}
            <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 8,
              background: a.tip === 'isletme' ? 'rgba(184,137,47,.12)' : 'rgba(16,185,129,.12)',
              color:      a.tip === 'isletme' ? C.gold : C.green, whiteSpace: 'nowrap' }}>
              {a.tip === 'isletme' ? 'İşletme' : 'Hasta'}
            </span>

            {/* Kaynak */}
            <span style={{ fontSize: 11, color: C.muted }}>
              {KAYNAK_LABEL[a.kaynak || ''] || a.kaynak || '—'}
            </span>

            {/* İşletme */}
            <div style={{ fontSize: 11, color: C.blue, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={a.entity_name || ''}>
              {a.entity_name ? (
                <span title={`${a.entity_type} · ${a.entity_id}`}>{a.entity_name}</span>
              ) : <span style={{ color: C.muted }}>—</span>}
            </div>

            {/* Tarih */}
            <span style={{ fontSize: 11, color: C.muted }}>
              {new Date(a.created_at).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' })}
            </span>

            {/* Durum */}
            <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 8,
              background: a.aktif ? 'rgba(16,185,129,.12)' : 'rgba(239,68,68,.12)',
              color:      a.aktif ? C.green : C.red }}>
              {a.aktif ? 'Aktif' : 'Pasif'}
            </span>
          </div>
        ))}
      </div>

      {/* Sayfalama */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 16 }}>
          <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}
            style={{ padding: '6px 14px', borderRadius: 8, border: `1px solid ${C.border}`, background: 'transparent', color: page === 0 ? C.dim : C.text, cursor: page === 0 ? 'not-allowed' : 'pointer', fontSize: 12, fontFamily: 'inherit' }}>
            ← Önceki
          </button>
          <span style={{ fontSize: 12, color: C.muted }}>{page + 1} / {totalPages} · {filtered.length} kayıt</span>
          <button onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} disabled={page === totalPages - 1}
            style={{ padding: '6px 14px', borderRadius: 8, border: `1px solid ${C.border}`, background: 'transparent', color: page === totalPages - 1 ? C.dim : C.text, cursor: page === totalPages - 1 ? 'not-allowed' : 'pointer', fontSize: 12, fontFamily: 'inherit' }}>
            Sonraki →
          </button>
        </div>
      )}
    </div>
  );
}

function SistemTab() {
  const [checking, setChecking] = useState(false);
  const [result,   setResult]   = useState<{allOk:boolean; missing:{table:string;col:string}[]} | null>(null);
  const [copied,   setCopied]   = useState(false);

  async function checkCols() {
    setChecking(true); setResult(null);
    const res = await fetch('/api/admin/check-columns');
    const json = await res.json();
    setChecking(false);
    setResult(json);
  }

  function copySql() {
    navigator.clipboard.writeText(MIGRATION_SQL).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  }

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, color: C.text, letterSpacing: '-0.2px', margin: 0 }}>Sistem & Veritabanı</h2>
        <p style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>Kolon kontrolü ve migrasyon yönetimi</p>
      </div>

      {/* Kolon Kontrolü */}
      <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, padding: '20px 22px', marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>Veritabanı Kolon Kontrolü</div>
            <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>Gerekli kolonların DB&apos;de mevcut olup olmadığını kontrol eder</div>
          </div>
          <button onClick={checkCols} disabled={checking}
            style={{ padding: '9px 18px', borderRadius: 10, border: 'none', background: checking ? C.muted : C.gold, color: 'white', fontSize: 13, fontWeight: 600, cursor: checking ? 'not-allowed' : 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 6 }}>
            {checking
              ? <><svg width="13" height="13" viewBox="0 0 18 18" fill="none" style={{ animation: 'spin .9s linear infinite' }}><circle cx="9" cy="9" r="7" stroke="rgba(255,255,255,.3)" strokeWidth="2"/><path d="M9 2a7 7 0 0 1 7 7" stroke="white" strokeWidth="2" strokeLinecap="round"/></svg>Kontrol ediliyor...</>
              : <><Ic d={IC.refresh} size={13}/>Kontrol Et</>
            }
          </button>
        </div>

        {result && (
          <div style={{ marginTop: 10 }}>
            {result.allOk ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', background: 'rgba(16,185,129,.1)', border: '1px solid rgba(16,185,129,.25)', borderRadius: 10, fontSize: 13, fontWeight: 600, color: C.green }}>
                <Ic d={IC.check} size={14}/> Tüm kolonlar mevcut — migrasyon gerekmiyor!
              </div>
            ) : (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', background: 'rgba(239,68,68,.1)', border: '1px solid rgba(239,68,68,.25)', borderRadius: 10, fontSize: 13, fontWeight: 600, color: C.red, marginBottom: 10 }}>
                  <Ic d={IC.x} size={14}/> {result.missing.length} eksik kolon tespit edildi — migrasyon çalıştırılmalı
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {result.missing.map(m => (
                    <span key={`${m.table}-${m.col}`} style={{ fontSize: 11, fontWeight: 600, color: C.amber, background: 'rgba(245,158,11,.1)', border: '1px solid rgba(245,158,11,.2)', borderRadius: 6, padding: '3px 9px', fontFamily: 'monospace' }}>
                      {m.table}.{m.col}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Migrasyon SQL */}
      <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, padding: '20px 22px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>Migrasyon SQL</div>
            <div style={{ fontSize: 12, color: C.muted, marginTop: 2 }}>
              Supabase → SQL Editor&apos;a gidin → Yeni sorgu → Yapıştırın → Çalıştırın
            </div>
          </div>
          <button onClick={copySql}
            style={{ padding: '9px 18px', borderRadius: 10, border: `1px solid ${copied ? C.green : C.border}`, background: copied ? 'rgba(16,185,129,.1)' : C.soft, color: copied ? C.green : C.text, fontSize: 13, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 6, transition: 'all .2s' }}>
            {copied ? <><Ic d={IC.check} size={13}/>Kopyalandı!</> : <><Ic d={IC.link} size={13}/>SQL&apos;i Kopyala</>}
          </button>
        </div>
        <pre style={{ background: C.soft, borderRadius: 10, padding: '14px 16px', fontSize: 11.5, color: C.text, fontFamily: 'monospace', lineHeight: 1.7, overflow: 'auto', margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
          {MIGRATION_SQL}
        </pre>

        <div style={{ marginTop: 14, padding: '12px 14px', background: C.soft, borderRadius: 10, border: `1px solid ${C.border}` }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: C.gold, marginBottom: 6 }}>📋 Adım adım:</div>
          <ol style={{ margin: 0, padding: '0 0 0 16px', fontSize: 12, color: C.muted, lineHeight: 1.8 }}>
            <li><strong style={{ color: C.text }}>Supabase</strong> dashboard&apos;a gidin</li>
            <li>Sol menüden <strong style={{ color: C.text }}>SQL Editor</strong>&apos;ı açın</li>
            <li><strong style={{ color: C.text }}>+ New query</strong> butonuna tıklayın</li>
            <li>Yukarıdaki SQL&apos;i kopyalayıp yapıştırın</li>
            <li><strong style={{ color: C.gold }}>Run</strong> (▶) butonuna basın</li>
            <li>Başarılı olduktan sonra bu sayfadan <strong style={{ color: C.text }}>Kontrol Et</strong>&apos;e basın</li>
          </ol>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   GEOCODİNG SEKMESİ
═══════════════════════════════════════════════ */
function GeocodeTab() {
  type RunKey = 'klinikler' | 'klinikler_dis' | 'hastaneler' | 'doktorlar' | 'eczaneler';

  const [counts,    setCounts]    = useState<Record<string, number> | null>(null);
  const [loadingC,  setLoadingC]  = useState(false);
  const [activeKey, setActiveKey] = useState<RunKey | null>(null);
  const [log,       setLog]       = useState<{ name: string; ok: boolean; lat?: number; lng?: number }[]>([]);
  const [totalDone, setTotalDone] = useState(0);
  const [totalFail, setTotalFail] = useState(0);
  const [totalAll,  setTotalAll]  = useState(0);
  const [batchNum,  setBatchNum]  = useState(0);
  const [error,     setError]     = useState<string | null>(null);
  const [done,      setDone]      = useState(false);
  // "Durdur": döngü async çalıştığı için state bayat kalır — ref'ten okunur
  const stopRef = useRef(false);
  const [stopFlag, setStopFlag]   = useState(false); // yalnız buton görünümü için

  useEffect(() => { loadCounts(); }, []);

  async function loadCounts() {
    setLoadingC(true);
    const res  = await fetch('/api/admin/geocode');
    const json = await res.json();
    setCounts(json.counts || null);
    setLoadingC(false);
  }

  async function startGeocode(key: RunKey) {
    const table:      string = key === 'klinikler_dis' ? 'klinikler' : key;
    const typeFilter: string | null = key === 'klinikler_dis' ? 'diş' : null;

    setActiveKey(key);
    setLog([]); setTotalDone(0); setTotalFail(0); setTotalAll(counts?.[key] || 0);
    setBatchNum(0); setError(null); setDone(false); setStopFlag(false);
    stopRef.current = false;

    let cumDone = 0, cumFail = 0, batch = 0;
    let cursor: string | null = null;   // son işlenen id — sunucu buradan devam eder
    let keepGoing = true;

    while (keepGoing) {
      batch++;
      setBatchNum(batch);

      let res: Response;
      try {
        const body: Record<string, string> = { table };
        if (typeFilter) body.typeFilter = typeFilter;
        if (cursor)     body.cursor = cursor;
        res = await fetch('/api/admin/geocode', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      } catch (e) {
        setError('Ağ hatası — bağlantıyı kontrol edin.');
        break;
      }

      const json = await res.json();
      if (!res.ok) { setError(json.error || 'Sunucu hatası'); break; }

      const results: { name: string; ok: boolean; lat?: number; lng?: number }[] = json.results || [];
      cumDone += json.success || 0;
      cumFail += json.failed  || 0;
      cursor   = json.nextCursor || cursor;

      setLog(prev => [...results, ...prev]); // yeni sonuçlar üste
      setTotalDone(cumDone);
      setTotalFail(cumFail);

      // Bitiş: sunucu "bitti" dedi, sonuç gelmedi ya da kullanıcı durdurdu.
      // (Eski sürüm bulunamayan kayıtları her turda yeniden seçtiği için burası
      //  hiç bitmiyordu; stopFlag da closure'da bayat kaldığından Durdur çalışmıyordu.)
      if (json.done || results.length === 0 || stopRef.current) keepGoing = false;
    }

    setActiveKey(null);
    setDone(true);
    loadCounts();
  }

  const CARDS: { key: RunKey; label: string; sub?: string; color: string }[] = [
    { key: 'klinikler_dis', label: 'Diş Klinikleri', sub: 'Öncelikli', color: '#0891B2' },
    { key: 'klinikler',     label: 'Tüm Klinikler',  color: C.navy },
    { key: 'hastaneler',    label: 'Hastaneler',      color: '#7C3AED' },
    { key: 'doktorlar',     label: 'Doktorlar',       color: '#059669' },
    { key: 'eczaneler',     label: 'Eczaneler',       color: '#DC2626' },
  ];

  const isRunning = activeKey !== null;
  const progress  = totalAll > 0 ? Math.min(100, Math.round((totalDone + totalFail) / totalAll * 100)) : 0;

  return (
    <div>
      <h2 style={{ fontSize: 20, fontWeight: 600, color: C.text, marginBottom: 6 }}>Harita Koordinatları</h2>
      <p style={{ fontSize: 13, color: C.muted, marginBottom: 24 }}>
        Koordinatı eksik işletmeler OpenStreetMap Nominatim ile otomatik bulunur.
        Butona <strong>bir kez</strong> basın — tüm kayıtlar bitene kadar otomatik çalışır.
      </p>

      {/* Kartlar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 12, marginBottom: 28 }}>
        {CARDS.map(card => {
          const cnt   = counts?.[card.key] ?? null;
          const isMe  = activeKey === card.key;
          const isDone = cnt === 0;
          return (
            <div key={card.key} style={{ background: C.card, borderRadius: 14, border: `1px solid ${isMe ? card.color : C.border}`, padding: '16px 18px', transition: 'border-color .2s' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: isMe ? card.color : (isDone ? C.green : C.amber), flexShrink: 0 }} />
                <span style={{ fontSize: 11, fontWeight: 600, color: C.muted, letterSpacing: 0.8, textTransform: 'uppercase' }}>{card.label}</span>
                {card.sub && <span style={{ fontSize: 9, fontWeight: 600, color: card.color, background: `${card.color}22`, padding: '1px 5px', borderRadius: 4, letterSpacing: 0.5 }}>{card.sub}</span>}
              </div>
              <div style={{ fontSize: 30, fontWeight: 600, color: isDone ? C.green : C.text, marginBottom: 4 }}>
                {loadingC ? '…' : (cnt ?? '…')}
              </div>
              <div style={{ fontSize: 11, color: C.muted, marginBottom: 12 }}>koordinatsız kayıt</div>
              <button
                onClick={() => !isRunning && cnt && startGeocode(card.key)}
                disabled={isRunning || !cnt}
                style={{
                  width: '100%', padding: '8px 10px', borderRadius: 9, border: 'none',
                  background: isMe ? card.color : (isDone ? '#E6F4EC' : card.color),
                  color: 'white', fontSize: 12, fontWeight: 600,
                  cursor: (isRunning || !cnt) ? 'not-allowed' : 'pointer',
                  opacity: (!isRunning && !cnt) ? 0.4 : 1,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontFamily: 'inherit',
                  transition: 'opacity .2s',
                }}>
                {isMe
                  ? <><svg width="12" height="12" viewBox="0 0 18 18" fill="none" style={{ animation: 'spin .9s linear infinite' }}><circle cx="9" cy="9" r="7" stroke="rgba(255,255,255,.3)" strokeWidth="2"/><path d="M9 2a7 7 0 0 1 7 7" stroke="white" strokeWidth="2" strokeLinecap="round"/></svg>İşleniyor…</>
                  : isDone ? '✓ Tamamlandı' : '▶ Tümünü İşle'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Aktif İlerleme */}
      {isRunning && (
        <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, padding: '18px 20px', marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: C.text }}>
              Batch #{batchNum} işleniyor…
            </span>
            <div style={{ display: 'flex', gap: 16, fontSize: 13 }}>
              <span style={{ color: C.green, fontWeight: 600 }}>✓ {totalDone} eklendi</span>
              {totalFail > 0 && <span style={{ color: C.amber }}>⚠ {totalFail} bulunamadı</span>}
            </div>
          </div>
          {/* Progress bar */}
          <div style={{ height: 8, background: C.border, borderRadius: 6, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${progress}%`, background: `linear-gradient(90deg, ${C.blue}, ${C.cyan})`, borderRadius: 6, transition: 'width .4s' }} />
          </div>
          {totalAll > 0 && (
            <div style={{ fontSize: 11, color: C.muted, marginTop: 6 }}>{totalDone + totalFail} / {totalAll} kayıt işlendi ({progress}%)</div>
          )}
          <button
            onClick={() => { stopRef.current = true; setStopFlag(true); }}
            style={{ marginTop: 12, padding: '6px 14px', borderRadius: 8, border: '1px solid rgba(239,68,68,.4)', background: 'transparent', color: C.red, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
            Durdur
          </button>
        </div>
      )}

      {/* Tamamlandı mesajı */}
      {done && !isRunning && (
        <div style={{ padding: '14px 18px', background: 'rgba(16,185,129,.08)', border: '1px solid rgba(16,185,129,.3)', borderRadius: 12, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 14 }}>
          <span style={{ fontSize: 22 }}>🎉</span>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: C.green, marginBottom: 2 }}>İşlem Tamamlandı!</div>
            <div style={{ fontSize: 13, color: C.muted }}>
              <span style={{ color: C.green, fontWeight: 600 }}>{totalDone} koordinat</span> eklendi
              {totalFail > 0 && <>, <span style={{ color: C.amber, fontWeight: 600 }}>{totalFail} kayıt</span> adres ile bulunamadı</>}.
            </div>
          </div>
        </div>
      )}

      {/* Hata */}
      {error && (
        <div style={{ padding: '12px 16px', background: 'rgba(239,68,68,.08)', border: '1px solid rgba(239,68,68,.3)', borderRadius: 10, color: C.red, fontSize: 13, marginBottom: 16 }}>
          {error}
        </div>
      )}

      {/* Canlı Log */}
      {log.length > 0 && (
        <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, overflow: 'hidden' }}>
          <div style={{ padding: '12px 18px', borderBottom: `1px solid ${C.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.8 }}>Sonuçlar</span>
            <span style={{ fontSize: 12, color: C.muted }}>{log.length} kayıt gösteriliyor</span>
          </div>
          <div style={{ maxHeight: 420, overflowY: 'auto', fontFamily: 'monospace' }}>
            {log.map((r, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 18px', borderBottom: `1px solid ${C.soft}`, fontSize: 12 }}>
                <span style={{ color: r.ok ? C.green : C.amber, flexShrink: 0 }}>{r.ok ? '✓' : '✗'}</span>
                <span style={{ flex: 1, color: r.ok ? C.text : C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span>
                {r.ok && r.lat != null && (
                  <span style={{ fontSize: 11, color: C.dim, flexShrink: 0 }}>
                    {r.lat.toFixed(4)}, {r.lng?.toFixed(4)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <p style={{ fontSize: 11, color: C.dim, marginTop: 16, lineHeight: 1.6 }}>
        Nominatim kullanım koşulları: saniyede maksimum 1 istek. Her batch ~60 sn sürer. Sekmeyi açık tutun.
      </p>
    </div>
  );
}

/* ═══════════════════════════════════════════════
   KULLANICI SEKMESİ
═══════════════════════════════════════════════ */
function UsersTab() {
  const [users, setUsers]   = useState<Entity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const sb = createSupabaseBrowser();
    (sb as any).from('profiles').select('*').order('created_at', { ascending: false })
      .then(({ data }: any) => { setUsers(data || []); setLoading(false); });
  }, []);

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, color: C.text, letterSpacing: '-0.2px', margin: 0 }}>Kayıtlı Kullanıcılar</h2>
        <p style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>Hesap oluşturmuş işletme sahipleri</p>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 48, color: C.muted }}>Yükleniyor...</div>
      ) : users.length === 0 ? (
        <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, padding: 48, textAlign: 'center', color: C.muted }}>Henüz kayıtlı kullanıcı yok.</div>
      ) : (
        <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, overflow: 'hidden' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px 100px 100px', gap: 12, padding: '10px 18px', borderBottom: `1px solid ${C.border}`, background: C.soft }}>
            {['Kullanıcı', 'E-posta', 'İşletme Türü', 'Rol'].map(h => (
              <div key={h} style={{ fontSize: 10, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: '0.5px' }}>{h}</div>
            ))}
          </div>
          {users.map((u, i) => (
            <div key={u.id} style={{ display: 'grid', gridTemplateColumns: '1fr 140px 100px 100px', gap: 12, padding: '12px 18px', borderBottom: i < users.length - 1 ? `1px solid ${C.border}` : 'none', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: C.text }}>{u.full_name || '—'}</div>
                <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{new Date(u.created_at).toLocaleDateString('tr-TR')}</div>
              </div>
              <div style={{ fontSize: 12, color: C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.email || '—'}</div>
              <div>
                {u.entity_type ? <TypeBadge type={u.entity_type} /> : <span style={{ fontSize: 11, color: C.muted }}>—</span>}
              </div>
              <div>
                <span style={{ fontSize: 11, fontWeight: 600, color: u.role === 'admin' ? C.gold : C.muted, background: u.role === 'admin' ? 'rgba(184,137,47,.12)' : C.soft, padding: '2px 9px', borderRadius: 8 }}>
                  {u.role || 'owner'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   ANA BİLEŞEN
═══════════════════════════════════════════════ */
// ── Premium Üyeler ──────────────────────────────────────────────
interface PremiumSub {
  email: string | null;
  status: string;
  current_period_end: string | null;
  stripe_subscription_id: string | null;
  stripe_customer_id: string | null;
  cancel_at_period_end: boolean | null;   // yalnız Stripe'a ulaşıldığında dolu
  stripe_canli?: boolean;
}
interface PremiumItem { type: string; id: string; name: string; il: string; ilce: string; slug: string | null; spec: string | null; rat: number; rev: number; claimed: boolean; tel: string | null; premiumAktif: boolean; sub: PremiumSub | null; }
const TYPE_META: Record<string, { label: string; color: string }> = {
  klinik:  { label: 'Klinik',  color: C.cyan },
  hastane: { label: 'Hastane', color: C.purple },
  doktor:  { label: 'Doktor',  color: C.green },
  eczane:  { label: 'Eczane',  color: C.orange },
};

function PremiumTab() {
  const [items, setItems]   = useState<PremiumItem[]>([]);
  const [counts, setCounts] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');
  const [durum, setDurum] = useState<'all' | 'aktif' | 'gecmis'>('all');
  const [busy, setBusy] = useState<string | null>(null);        // işlem yapılan satır anahtarı
  const [stripeHata, setStripeHata] = useState<string | null>(null);

  async function load() {
    try {
      const res = await fetch('/api/admin/premium', { cache: 'no-store' });
      const j = await res.json();
      setItems(j.items || []); setCounts(j.counts || null); setStripeHata(j.stripeHata || null);
    } catch { /* noop */ }
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  /**
   * Abonelik işlemi — Stripe iptali/geri alması ve elle premium kapatma.
   * Her işlem onaylatılır; iptallerde aboneye mail gönderilip gönderilmeyeceği
   * ayrıca sorulur (claim onayındaki desenle aynı).
   */
  async function aksiyon(it: PremiumItem, action: 'cancel_period_end' | 'cancel_now' | 'resume' | 'premium_off') {
    const key = `${it.type}:${it.id}`;
    const ad = it.name || 'İşletme';
    const metin: Record<string, string> = {
      cancel_period_end: `"${ad}" aboneliği DÖNEM SONUNDA iptal edilecek.\n\nYeni ödeme alınmayacak; üyelik ödemesi yapılmış dönemin sonuna kadar açık kalacak.\n\nDevam edilsin mi?`,
      cancel_now:        `"${ad}" aboneliği HEMEN iptal edilecek.\n\nÜyelik anında kapanır ve Pro özellikleri hemen kalkar. Kalan günler için iade yapılmaz.\n\nDevam edilsin mi?`,
      resume:            `"${ad}" için dönem sonu iptali GERİ ALINACAK; abonelik normal şekilde yenilenmeye devam edecek.\n\nDevam edilsin mi?`,
      premium_off:       `"${ad}" için premium bayrağı ELLE kapatılacak.\n\nBu, Stripe aboneliği olmayan (elle açılmış) premiumlar içindir.\n\nDevam edilsin mi?`,
    };
    if (!window.confirm(metin[action])) return;

    const notify = action === 'resume' ? false : window.confirm(
      'İşletme sahibine bilgilendirme maili gönderilsin mi?\n\nTamam = İşlemi yap ve mail gönder\nİptal = Sadece işlemi yap'
    );

    setBusy(key);
    try {
      const res = await fetch('/api/admin/premium-action', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entity_type: it.type, entity_id: it.id, action, notify }),
      });
      const j = await res.json().catch(() => ({}));
      if (res.ok && j.success) {
        alert(`${j.mesaj}${notify ? `\n\nMail: ${j.mail}` : ''}`);
        await load();
      } else {
        alert(j.error || 'İşlem başarısız.');
      }
    } catch { alert('Bağlantı hatası.'); }
    setBusy(null);
  }

  const shown = items
    .filter(i => filter === 'all' || i.type === filter)
    .filter(i => durum === 'all' || (durum === 'aktif' ? i.premiumAktif : !i.premiumAktif))
    // Aktif üyeler üstte; geçmiş aboneler altta.
    .sort((a, b) => Number(b.premiumAktif) - Number(a.premiumAktif));
  const profilHref = (it: PremiumItem) => {
    if (!it.slug) return null;
    if (it.type === 'klinik')  return `/klinikler/${it.slug}`;
    if (it.type === 'hastane') return `/hastaneler/${it.slug}`;
    if (it.type === 'doktor')  return `/doktorlar/${it.slug}`;
    if (it.type === 'eczane')  return `/eczaneler/${it.slug}`;
    return null;
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 22, fontWeight: 600, color: C.text, letterSpacing: '-0.2px', margin: '0 0 4px' }}>Premium Üyeler</h1>
        <p style={{ fontSize: 13, color: C.muted, margin: 0 }}>Premium (👑) işletmeler, Stripe abonelik durumları ve iptal işlemleri.</p>
      </div>

      {stripeHata && (
        <div style={{ marginBottom: 16, padding: '12px 16px', borderRadius: 12, background: 'rgba(239,68,68,.1)', border: `1px solid ${C.red}55`, color: C.text, fontSize: 12.5, lineHeight: 1.6 }}>
          <strong style={{ color: C.red }}>Stripe’a ulaşılamadı.</strong> Abonelik durumları veritabanı kaydından gösteriliyor ve
          iptal işlemleri çalışmayabilir. Sebep: {stripeHata}
        </div>
      )}

      {/* Sayılar + filtre */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
        {[
          { k: 'all',     label: 'Tümü',    n: counts?.toplam },
          { k: 'klinik',  label: 'Klinik',  n: counts?.klinik },
          { k: 'hastane', label: 'Hastane', n: counts?.hastane },
          { k: 'doktor',  label: 'Doktor',  n: counts?.doktor },
          { k: 'eczane',  label: 'Eczane',  n: counts?.eczane },
        ].map(t => {
          const active = filter === t.k;
          return (
            <button key={t.k} onClick={() => setFilter(t.k)}
              style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '8px 14px', borderRadius: 10, border: `1px solid ${active ? C.gold : C.border}`, background: active ? 'rgba(184,137,47,.12)' : C.card, color: active ? C.gold : C.muted, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
              {t.label}
              <span style={{ background: active ? C.gold : C.border, color: active ? '#1B1B1F' : C.muted, borderRadius: 8, padding: '1px 7px', fontSize: 11, fontWeight: 600 }}>{t.n ?? '·'}</span>
            </button>
          );
        })}
      </div>

      {/* Durum filtresi — iptal edilen üyelikler listeden kaybolmasın diye
          geçmiş aboneler de çekiliyor; buradan ayrıştırılır. */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 20 }}>
        {([
          { k: 'all'    as const, label: 'Tüm kayıtlar', n: counts?.toplam },
          { k: 'aktif'  as const, label: 'Pro aktif',    n: counts?.aktif },
          { k: 'gecmis' as const, label: 'Sona ermiş',   n: counts?.gecmis },
        ]).map(t => {
          const active = durum === t.k;
          return (
            <button key={t.k} onClick={() => setDurum(t.k)}
              style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '7px 13px', borderRadius: 10, border: `1px solid ${active ? C.green : C.border}`, background: active ? 'rgba(16,185,129,.12)' : 'transparent', color: active ? C.green : C.muted, fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
              {t.label}
              <span style={{ background: active ? C.green : C.border, color: active ? '#0B1120' : C.muted, borderRadius: 8, padding: '1px 7px', fontSize: 11, fontWeight: 600 }}>{t.n ?? '·'}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div style={{ padding: 40, textAlign: 'center', color: C.muted, fontSize: 13 }}>Yükleniyor…</div>
      ) : shown.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: C.muted, fontSize: 13, background: C.card, border: `1px solid ${C.border}`, borderRadius: 14 }}>
          Bu filtrede kayıt yok. Premium, işletme sekmelerinden “👑 Premium Hesap” alanı true yapılarak veya self-servis abonelikle açılır.
        </div>
      ) : (
        <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, overflow: 'hidden' }}>
          {shown.map((it, i) => {
            const m = TYPE_META[it.type] || { label: it.type, color: C.muted };
            const href = profilHref(it);
            return (
              <div key={`${it.type}:${it.id}`} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 18px', flexWrap: 'wrap', borderBottom: i < shown.length - 1 ? `1px solid ${C.border}` : 'none' }}>
                <span style={{ fontSize: 10, fontWeight: 600, color: m.color, background: `${m.color}22`, border: `1px solid ${m.color}44`, borderRadius: 20, padding: '3px 9px', flexShrink: 0, minWidth: 58, textAlign: 'center' }}>{m.label}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600, color: it.premiumAktif ? C.text : C.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.name || '—'}</div>
                  <div style={{ fontSize: 11.5, color: C.muted }}>
                    {[it.ilce, it.il].filter(Boolean).join(', ')}{it.spec ? ` · ${it.spec}` : ''}{it.rat > 0 ? ` · ★ ${it.rat.toFixed(1)} (${it.rev})` : ''}
                  </div>
                </div>
                {(() => {
                  const sub = it.sub;
                  const key = `${it.type}:${it.id}`;
                  const calisiyor = busy === key;
                  const aktif = !!sub && ['active', 'trialing'].includes(sub.status);
                  const sorunlu = !!sub && ['past_due', 'unpaid', 'incomplete'].includes(sub.status);
                  const donemSonu = sub?.cancel_at_period_end === true;
                  // İptal edilebilir abonelik: Stripe'ta hâlâ yaşayan bir kayıt.
                  // Zaten 'canceled' olan abonelikte Stripe iptal çağrısı hata verir;
                  // o satırda yalnızca elle "Premium'u Kapat" gösterilir.
                  const yonetilebilir = !!sub?.stripe_subscription_id
                    && ['active', 'trialing', 'past_due', 'unpaid', 'incomplete'].includes(sub.status);
                  const gecmis = !it.premiumAktif;   // premium kapalı — eski abone
                  const bitis = sub?.current_period_end
                    ? new Date(sub.current_period_end).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' })
                    : null;

                  const btn = (renk: string, dolu: boolean): React.CSSProperties => ({
                    padding: '6px 11px', borderRadius: 8, fontSize: 11.5, fontWeight: 600, fontFamily: 'inherit',
                    border: `1px solid ${renk}${dolu ? '' : '66'}`, background: dolu ? renk : 'transparent',
                    color: dolu ? '#0B1120' : renk, cursor: calisiyor ? 'default' : 'pointer',
                    opacity: calisiyor ? .5 : 1, whiteSpace: 'nowrap',
                  });

                  return (
                    <>
                      {/* Abonelik durumu */}
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3, flexShrink: 0, minWidth: 132 }}>
                        {gecmis && (
                          <span style={{ fontSize: 10.5, fontWeight: 600, color: C.dim, background: C.border, borderRadius: 8, padding: '3px 9px' }}>PRO KAPALI</span>
                        )}
                        {sub ? (
                          <span style={{ fontSize: 10.5, fontWeight: 600, borderRadius: 8, padding: '3px 9px',
                            color: donemSonu ? C.amber : (aktif ? C.green : (sorunlu ? C.red : C.muted)),
                            background: donemSonu ? 'rgba(245,158,11,.12)' : (aktif ? 'rgba(16,185,129,.12)' : (sorunlu ? 'rgba(239,68,68,.12)' : C.border)) }}>
                            {donemSonu ? 'Dönem sonunda bitecek' : `Stripe: ${sub.status}`}
                          </span>
                        ) : (
                          <span style={{ fontSize: 10.5, fontWeight: 600, color: C.muted, background: C.border, borderRadius: 8, padding: '3px 9px' }}>Elle açılmış</span>
                        )}
                        {bitis && <span style={{ fontSize: 10.5, color: C.muted }}>{donemSonu ? 'Bitiş' : 'Yenileme'}: {bitis}</span>}
                        {sub?.email && <span style={{ fontSize: 10.5, color: C.dim, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub.email}</span>}
                      </div>

                      <span style={{ fontSize: 10.5, fontWeight: 600, color: it.claimed ? C.green : C.muted, flexShrink: 0 }}>{it.claimed ? '✓ Sahipli' : 'Sahipsiz'}</span>

                      {/* İşlemler */}
                      <div style={{ display: 'flex', gap: 6, flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {yonetilebilir ? (
                          donemSonu ? (
                            <button disabled={calisiyor} onClick={() => aksiyon(it, 'resume')} style={btn(C.green, false)}
                              title="Dönem sonu iptalini geri al, abonelik yenilenmeye devam etsin">
                              {calisiyor ? '…' : 'İptali Geri Al'}
                            </button>
                          ) : (
                            <button disabled={calisiyor} onClick={() => aksiyon(it, 'cancel_period_end')} style={btn(C.amber, false)}
                              title="Dönem sonunda iptal — yeni ödeme alınmaz, üyelik dönem sonuna kadar açık kalır">
                              {calisiyor ? '…' : 'İptal Et'}
                            </button>
                          )
                        ) : (!gecmis && (
                          <button disabled={calisiyor} onClick={() => aksiyon(it, 'premium_off')} style={btn(C.red, false)}
                            title="Stripe aboneliği olmayan elle premium'u kapat">
                            {calisiyor ? '…' : 'Premium’u Kapat'}
                          </button>
                        ))}
                        {yonetilebilir && (
                          <button disabled={calisiyor} onClick={() => aksiyon(it, 'cancel_now')} style={btn(C.red, false)}
                            title="Aboneliği hemen iptal et ve premium'u anında kapat">
                            {calisiyor ? '…' : 'Hemen İptal'}
                          </button>
                        )}
                        {href && <a href={href} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11.5, fontWeight: 600, color: C.gold, textDecoration: 'none', alignSelf: 'center', padding: '6px 4px' }}>Profil →</a>}
                      </div>
                    </>
                  );
                })()}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════
   ŞİKAYETLER SEKMESİ — istenmeyen yorum moderasyonu
═══════════════════════════════════════════════ */
interface ReportedReview {
  id: string;
  entity_type: string;
  entity_id: string;
  author: string;
  rating: number;
  text: string | null;
  date: string | null;
  hidden: boolean | null;
  report_status: string | null;
  report_reason: string | null;
  reported_by: string | null;
  reported_at: string | null;
  admin_note: string | null;
}

function ReportStars({ n }: { n: number }) {
  return (
    <span style={{ display: 'inline-flex', gap: 2 }}>
      {Array.from({ length: 5 }, (_, i) => (
        <svg key={i} width="13" height="13" viewBox="0 0 24 24" fill={i < n ? C.gold : 'none'} stroke={i < n ? C.gold : C.dim} strokeWidth="2">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
    </span>
  );
}

function SikayetlerTab({ onChanged }: { onChanged: () => void }) {
  const [reviews, setReviews] = useState<ReportedReview[]>([]);
  const [names,   setNames]   = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [needsMigration, setNeedsMigration] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [notlar, setNotlar]     = useState<Record<string, string>>({});   // yorumId → işletmeye not
  const [mailYok, setMailYok]   = useState<Record<string, boolean>>({});  // yorumId → e-posta gönderme
  const [sonuc, setSonuc]       = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/reported-yorumlar', { cache: 'no-store' });
      const data = res.ok ? await res.json() : { reviews: [], names: {} };
      setReviews(data.reviews || []);
      setNames(data.names || {});
      setNeedsMigration(data.error === 'migration');
    } catch {
      setReviews([]); setNames({});
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function act(id: string, action: 'hide' | 'delete' | 'dismiss' | 'unhide') {
    if (action === 'delete' && !window.confirm('Bu yorum KALICI olarak silinecek. Bu işlem geri alınamaz. Devam edilsin mi?')) return;
    setActionId(id);
    try {
      const res = await fetch('/api/admin/yorum-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ yorumId: id, action, note: notlar[id] || '', notify: !mailYok[id] }),
      });
      const data = await res.json();
      if (!res.ok) { alert(data.error || 'İşlem başarısız'); setActionId(null); return; }
      const KARAR_ADI: Record<string, string> = { hide: 'Yorum kaldırıldı', delete: 'Yorum silindi', dismiss: 'Şikayet reddedildi', unhide: 'Yorum yeniden yayında' };
      setSonuc(data.mail?.sent
        ? { ok: true,  text: `${KARAR_ADI[action]} · İşletmeye e-posta gönderildi: ${data.mail.to}` }
        : { ok: !mailYok[id] ? false : true, text: `${KARAR_ADI[action]}${mailYok[id] ? ' · e-posta gönderilmedi (seçiminiz)' : ` · e-posta GÖNDERİLEMEDİ: ${data.mail?.reason || 'bilinmeyen hata'}`}` });
      setNotlar(p => { const n = { ...p }; delete n[id]; return n; });
      await load();
      onChanged();
    } catch {
      alert('İşlem başarısız. Bağlantıyı kontrol edin.');
    }
    setActionId(null);
  }

  const pending = reviews.filter(r => r.report_status === 'pending');
  const resolved = reviews.filter(r => r.report_status !== 'pending');

  const card = (r: ReportedReview) => {
    const meta = ENTITY_META[r.entity_type] || { label: r.entity_type, color: C.muted, icon: IC.hastane };
    const name = names[`${r.entity_type}:${r.entity_id}`] || r.entity_id;
    const busy = actionId === r.id;
    return (
      <div key={r.id} style={{ background: C.card, borderRadius: 14, border: `1px solid ${r.report_status === 'pending' ? 'rgba(245,158,11,.28)' : C.border}`, overflow: 'hidden', marginBottom: 12 }}>
        {/* Üst — işletme + durum */}
        <div style={{ padding: '14px 18px', borderBottom: `1px solid ${C.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <TypeBadge type={r.entity_type} />
              <span style={{ fontSize: 13.5, fontWeight: 600, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
            </div>
            <div style={{ fontSize: 11.5, color: C.muted }}>
              Şikayet eden: {r.reported_by || '—'}
              {r.reported_at && ` · ${new Date(r.reported_at).toLocaleDateString('tr')}`}
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
            <ReportStars n={r.rating} />
            {r.report_status === 'pending'
              ? <span style={{ fontSize: 10.5, fontWeight: 600, color: C.amber, background: 'rgba(245,158,11,.12)', borderRadius: 8, padding: '3px 9px' }}>BEKLİYOR</span>
              : r.hidden
                ? <span style={{ fontSize: 10.5, fontWeight: 600, color: C.green, background: 'rgba(16,185,129,.12)', borderRadius: 8, padding: '3px 9px' }}>GİZLENDİ</span>
                : <span style={{ fontSize: 10.5, fontWeight: 600, color: C.muted, background: C.soft, borderRadius: 8, padding: '3px 9px' }}>REDDEDİLDİ</span>}
          </div>
        </div>

        {/* Yorum metni */}
        <div style={{ padding: '14px 18px' }}>
          <div style={{ fontSize: 12, color: C.muted, marginBottom: 4 }}>Yorum sahibi: <strong style={{ color: C.text }}>{r.author}</strong></div>
          {r.text && <p style={{ fontSize: 13.5, color: C.text, lineHeight: 1.6, margin: '0 0 12px' }}>“{r.text}”</p>}

          {/* Şikayet gerekçesi */}
          {r.report_reason && (
            <div style={{ background: 'rgba(239,68,68,.06)', border: '1px solid rgba(239,68,68,.18)', borderRadius: 10, padding: '10px 12px', marginBottom: 12 }}>
              <div style={{ fontSize: 10.5, fontWeight: 600, color: C.red, letterSpacing: '0.4px', marginBottom: 3 }}>ŞİKAYET GEREKÇESİ</div>
              <p style={{ fontSize: 13, color: C.text, margin: 0, lineHeight: 1.5 }}>{r.report_reason}</p>
            </div>
          )}

          {/* Önceki karar notu */}
          {r.report_status !== 'pending' && r.admin_note && (
            <div style={{ background: C.soft, border: `1px solid ${C.border}`, borderRadius: 10, padding: '9px 12px', marginBottom: 12 }}>
              <div style={{ fontSize: 10.5, fontWeight: 600, color: C.muted, letterSpacing: '0.4px', marginBottom: 3 }}>İŞLETMEYE NOTUNUZ</div>
              <p style={{ fontSize: 13, color: C.text, margin: 0, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{r.admin_note}</p>
            </div>
          )}

          {/* İşletmeye not + e-posta seçeneği — karar düğmelerinden önce */}
          <textarea value={notlar[r.id] || ''} onChange={e => setNotlar(p => ({ ...p, [r.id]: e.target.value }))} rows={2}
            placeholder="İşletmeye not (isteğe bağlı) — e-postada ve işletme panelinde görünür. Örn. “Yorum kişisel veri içerdiği için kaldırıldı.”"
            style={{ width: '100%', boxSizing: 'border-box', padding: '9px 11px', borderRadius: 9, border: `1px solid ${C.border}`, background: C.soft, color: C.text, fontSize: 13, fontFamily: 'inherit', lineHeight: 1.5, resize: 'vertical', outline: 'none', marginBottom: 8 }} />
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 12.5, color: C.muted, marginBottom: 10, cursor: 'pointer' }}>
            <input type="checkbox" checked={!mailYok[r.id]} onChange={e => setMailYok(p => ({ ...p, [r.id]: !e.target.checked }))} />
            İşletmeye karar e-postası gönder ({r.reported_by || 'onaylı sahip'})
          </label>

          {/* Aksiyonlar */}
          {r.report_status === 'pending' ? (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button disabled={busy} onClick={() => act(r.id, 'hide')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, padding: '8px 14px', borderRadius: 9, border: 'none', background: C.amber, color: '#1c1c1e', cursor: 'pointer', opacity: busy ? 0.6 : 1 }}>
                <Ic d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24 M1 1l22 22" size={13} /> Yorumu Kaldır
              </button>
              <button disabled={busy} onClick={() => act(r.id, 'delete')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, padding: '8px 14px', borderRadius: 9, border: 'none', background: C.red, color: 'white', cursor: 'pointer', opacity: busy ? 0.6 : 1 }}>
                <Ic d="M3 6h18 M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" size={13} /> Kalıcı Sil
              </button>
              <button disabled={busy} onClick={() => act(r.id, 'dismiss')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, padding: '8px 14px', borderRadius: 9, border: `1px solid ${C.border}`, background: 'transparent', color: C.text, cursor: 'pointer', opacity: busy ? 0.6 : 1 }}>
                <Ic d={IC.x} size={13} /> Reddet (görünür kalsın)
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {r.hidden && (
                <button disabled={busy} onClick={() => act(r.id, 'unhide')}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, padding: '7px 13px', borderRadius: 9, border: `1px solid ${C.border}`, background: 'transparent', color: C.text, cursor: 'pointer', opacity: busy ? 0.6 : 1 }}>
                  <Ic d={IC.eye} size={13} /> Tekrar Görünür Yap
                </button>
              )}
              <button disabled={busy} onClick={() => act(r.id, 'delete')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, padding: '7px 13px', borderRadius: 9, border: '1px solid rgba(239,68,68,.3)', background: 'transparent', color: C.red, cursor: 'pointer', opacity: busy ? 0.6 : 1 }}>
                <Ic d="M3 6h18 M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" size={13} /> Kalıcı Sil
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div>
      {/* Son kararın sonucu — işletmeye e-posta gitti mi */}
      {sonuc && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14, padding: '10px 14px', borderRadius: 10, fontSize: 13, fontWeight: 600,
          background: sonuc.ok ? 'rgba(16,185,129,.12)' : 'rgba(239,68,68,.12)', color: sonuc.ok ? C.green : C.red, border: `1px solid ${sonuc.ok ? 'rgba(16,185,129,.3)' : 'rgba(239,68,68,.3)'}` }}>
          <span>{sonuc.text}</span>
          <button onClick={() => setSonuc(null)} style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', fontSize: 16, lineHeight: 1 }} aria-label="Kapat">×</button>
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 600, color: C.text, margin: 0 }}>Yorum Şikayetleri</h1>
          <p style={{ fontSize: 13, color: C.muted, margin: '4px 0 0' }}>İşletme sahiplerinin şikayet ettiği yorumları inceleyip son kararı verin.</p>
        </div>
        <button onClick={load} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 600, padding: '8px 14px', borderRadius: 9, border: `1px solid ${C.border}`, background: 'transparent', color: C.muted, cursor: 'pointer' }}>
          <Ic d={IC.refresh} size={13} /> Yenile
        </button>
      </div>

      {needsMigration && (
        <div style={{ background: 'rgba(245,158,11,.1)', border: '1px solid rgba(245,158,11,.3)', borderRadius: 12, padding: '14px 16px', marginBottom: 16, color: C.amber, fontSize: 13 }}>
          Veritabanı şikayet kolonları bulunamadı. <strong>supabase/migrations/add_yorum_moderation.sql</strong> dosyasını Supabase SQL Editor&apos;da çalıştırın.
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60, color: C.muted, fontSize: 14 }}>Yükleniyor…</div>
      ) : reviews.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 60, color: C.muted, fontSize: 14, background: C.card, borderRadius: 14, border: `1px solid ${C.border}` }}>
          Henüz şikayet edilen yorum yok.
        </div>
      ) : (
        <>
          {pending.length > 0 && (
            <div style={{ marginBottom: 28 }}>
              <h2 style={{ fontSize: 13, fontWeight: 600, color: C.amber, margin: '0 0 12px', letterSpacing: '0.3px' }}>BEKLEYEN ({pending.length})</h2>
              {pending.map(card)}
            </div>
          )}
          {resolved.length > 0 && (
            <div>
              <h2 style={{ fontSize: 13, fontWeight: 600, color: C.muted, margin: '0 0 12px', letterSpacing: '0.3px' }}>SONUÇLANAN ({resolved.length})</h2>
              {resolved.map(card)}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function AdminPage() {
  const [user,    setUser]    = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);
  const [tab,     setTab]     = useState<TabKey>('dashboard');
  const [isMobile,       setIsMobile]       = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const [stats,        setStats]        = useState<Stats | null>(null);
  const [claims,       setClaims]       = useState<Claim[]>([]);
  const [claimsLoading,setClaimsLoading]= useState(false);
  const [actionId,     setActionId]     = useState<string | null>(null);
  // "Yeni işletme" onayında olası mükerrer → seçim penceresi (onaylanacak bağlamla birlikte)
  const [mukerrer,     setMukerrer]     = useState<(MukerrerDurumu & { yalnizKayit: boolean; notify: boolean }) | null>(null);
  const [toast,        setToast]        = useState('');
  const [pendingCount, setPendingCount] = useState(0);
  const [randevuPending, setRandevuPending] = useState(0);
  const [reportPending, setReportPending] = useState(0);
  const [yorumPending,  setYorumPending]  = useState(0);   // onay bekleyen + belge istenen yorumlar
  const [yolSizde, setYolSizde] = useState(0); // yol haritasında sizden beklenen iş
  const [kurumPending, setKurumPending] = useState(0); // bekleyen kurum talepleri (hekim kurumunu listede bulamadı)
  const [kaldirmaPending, setKaldirmaPending] = useState(0); // karar bekleyen + duraklatılmış kaldırma talepleri
  const [makalePending, setMakalePending] = useState(0);

  const loadMakaleCount = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/makale', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setMakalePending((data.makaleler || []).filter((m: any) => (m.status || (m.published ? 'published' : 'pending')) === 'pending').length);
    } catch {}
  }, []);

  const loadYorumCount = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/reported-yorumlar?tip=onay', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setYorumPending((data.reviews || []).filter((r: any) => r.report_status === 'onay-bekliyor' || r.report_status === 'onay-belge').length);
    } catch {}
  }, []);

  const loadKaldirmaCount = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/kaldirma', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setKaldirmaPending((data.talepler || []).filter((t: any) => t.status === 'bekliyor' || t.status === 'duraklatildi').length);
    } catch {}
  }, []);

  const loadKurumCount = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/kurum-talepleri', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setKurumPending((data.talepler || []).filter((t: any) => t.durum === 'bekliyor').length);
    } catch {}
  }, []);

  const loadYolCount = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/yol-haritasi?ozet=1', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setYolSizde(data.ozet?.sizde ?? 0);
    } catch {}
  }, []);

  const loadReportCount = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/reported-yorumlar', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setReportPending((data.reviews || []).filter((r: any) => r.report_status === 'pending').length);
    } catch {}
  }, []);

  useEffect(() => {
    const supabase = createSupabaseBrowser();
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        window.location.href = '/admin/giris';
        return;
      }
      const isAdmin = session.user.email === ADMIN_EMAIL;
      setUser(session.user);
      setAllowed(isAdmin);
      setLoading(false);
      if (isAdmin) {
        loadStats();
        loadClaims();
        loadReportCount();
        loadYorumCount();
        loadKaldirmaCount();
        loadKurumCount();
        loadMakaleCount();
        loadYolCount();
      }
    });
  }, []);

  async function loadStats() {
    try {
      const res = await fetch('/api/admin/stats', { cache: 'no-store' });
      if (res.ok) {
        const data: Stats = await res.json();
        setStats(data);
        setPendingCount(data.claims.pending);
        setRandevuPending(data.randevuPending ?? 0);
      }
    } catch {}
  }

  const loadClaims = useCallback(async () => {
    setClaimsLoading(true);
    try {
      // Service-role API — claim_requests RLS (profiles özyinelemesi) tarayıcı
      // client'ında sorguyu bozduğu için doğrudan Supabase yerine API kullanılır.
      const res = await fetch('/api/admin/claims', { cache: 'no-store' });
      const data = res.ok ? await res.json() : { claims: [] };
      setClaims(data.claims || []);
    } catch {
      setClaims([]);
    }
    setClaimsLoading(false);
  }, []);

  // Talepler sekmesi her açıldığında taze çek (yeni gelen talepler görünsün)
  useEffect(() => {
    if (tab === 'claims' && allowed) { loadClaims(); loadStats(); }
  }, [tab, allowed, loadClaims]);

  async function handleClaimAction(id: string, action: 'approve' | 'reject' | 'create') {
    // 'create': zaten onaylı "yeni işletme" talebi için listede kayıt oluştur
    // (eski onaylarda kayıt üretilmiyordu). Mail yok, bekleyen sayacı değişmez.
    if (action === 'create') {
      if (!window.confirm('Bu başvuru için listede işletme kaydı oluşturulacak ve talebe bağlanacak. Devam?')) return;
      await kayitOlustur(id);
      return;
    }
    // Onaylamadan önce: bu işletmeye zaten erişimi olan biri var mı? (itiraz ya da
    // ikinci başvuru). Onay eski erişimi kaldırmaz — iki kişi de tam erişir.
    if (action === 'approve') {
      const hedef = claims.find(c => c.id === id);
      const digerler = hedef?.entity_id && hedef.entity_id !== 'new'
        ? claims.filter(c => c.id !== id && c.status === 'approved' && c.entity_id === hedef.entity_id)
        : [];
      if (digerler.length && !window.confirm(
        `Bu işletmeye şu an erişimi olan hesap(lar):\n${digerler.map(d => '• ' + d.email).join('\n')}\n\n` +
        'Onaylarsanız başvuran da TAM erişim kazanır; mevcut erişim kaldırılmaz.\n' +
        'Sahipliği devretmek için onaydan sonra İşletmeler sekmesindeki "Sahip" düğmesinden eski erişimi kaldırın.\n\nDevam edilsin mi?',
      )) return;
    }
    // Kullanıcıya mail gönderilsin mi? (onayda hesap + giriş bilgisi maili,
    // redde bilgilendirme). Tamam = mail gönder, İptal = sadece işlem yap.
    const notify = action === 'approve'
      ? window.confirm('Talep ONAYLANACAK.\n\nKullanıcıya bilgilendirme + panel giriş bilgileri (e-posta ve geçici şifre) maili gönderilsin mi?\n\nTamam = Onayla ve mail gönder\nİptal = Sadece onayla (mail gönderme)')
      : window.confirm('Talep REDDEDİLECEK.\n\nKullanıcıya bilgilendirme maili gönderilsin mi?\n\nTamam = Reddet ve mail gönder\nİptal = Sadece reddet');
    await claimGonder(id, action, notify);
  }

  /** Olası mükerrer (409) → seçim penceresi; true dönerse istek bitmedi, pencere açıldı. */
  function mukerrerVarsaSor(id: string, res: Response, data: any, yalnizKayit: boolean, notify: boolean): boolean {
    if (res.status !== 409 || !Array.isArray(data?.mukerrer)) return false;
    setMukerrer({ claimId: id, basvuru: data.basvuru || {}, adaylar: data.mukerrer, yalnizKayit, notify });
    return true;
  }

  // Zaten onaylı "yeni işletme" talebi için listede kayıt oluştur (mail yok, sayaç değişmez)
  async function kayitOlustur(id: string, karar?: MukerrerKarar) {
    setActionId(id);
    try {
      const res = await fetch('/api/admin/claim-action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ claimId: id, action: 'approve', notify: false, mukerrerKarar: karar }) });
      const data = await res.json().catch(() => ({}));
      if (mukerrerVarsaSor(id, res, data, true, false)) { setActionId(null); return; }
      if (res.ok && karar?.tur === 'bagla') {
        setClaims(prev => prev.map(c => c.id === id ? { ...c, entity_id: karar.id, entity_type: karar.entityType } : c));
        showToast(`Başvuru mevcut kayda bağlandı: ${karar.id}`);
        if (data?.warning) setTimeout(() => window.alert(data.warning), 300);
      } else if (res.ok && data?.created?.id) {
        setClaims(prev => prev.map(c => c.id === id ? { ...c, entity_id: data.created.id, entity_type: data.created.entityType || c.entity_type } : c));
        showToast(`İşletme kaydı oluşturuldu: ${data.created.id}`);
        if (data?.warning) setTimeout(() => window.alert(data.warning), 300);
      } else showToast(data?.warning || data?.error || 'Kayıt oluşturulamadı');
    } catch { showToast('Bağlantı hatası'); }
    setActionId(null);
  }

  async function claimGonder(id: string, action: 'approve' | 'reject', notify: boolean, karar?: MukerrerKarar) {
    setActionId(id);
    try {
      const res = await fetch('/api/admin/claim-action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claimId: id, action, notify, mukerrerKarar: karar }),
      });
      if (!res.ok) {
        const hata = await res.json().catch(() => ({}));
        if (mukerrerVarsaSor(id, res, hata, false, notify)) { setActionId(null); return; }
        showToast(hata?.error || 'Hata oluştu, tekrar deneyin');
        setActionId(null);
        return;
      }
      {
        const data = await res.json().catch(() => ({}));
        const newStatus = action === 'approve' ? 'approved' : 'rejected';
        const yeniBag = karar?.tur === 'bagla' ? { entity_id: karar.id, entity_type: karar.entityType }
          : data?.created?.id ? { entity_id: data.created.id, entity_type: data.created.entityType || undefined } : {};
        setClaims(prev => prev.map(c => c.id === id ? { ...c, status: newStatus as any, ...Object.fromEntries(Object.entries(yeniBag).filter(([, v]) => v)) } : c));
        setPendingCount(prev => Math.max(0, prev - 1));
        const mailNote = data?.mail?.sent
          ? (data.mail.accountCreated ? ' · kullanıcıya hesap + mail gönderildi' : ' · kullanıcıya mail gönderildi')
          : '';
        const kayitNote = karar?.tur === 'bagla' ? ` · mevcut kayda bağlandı (${karar.id})`
          : data?.created?.id ? ` · işletme kaydı oluşturuldu (${data.created.id})` : '';
        const proNote = data?.erkenUye?.verildi ? ` · ${data.erkenUye.not}` : '';
        showToast((action === 'approve' ? 'Talep onaylandı' : 'Talep reddedildi') + kayitNote + proNote + mailNote);
        // Uyarı (eksik uzmanlık / şehir, silinmiş kayıt) toast'ta kaybolmasın
        if (data?.warning) setTimeout(() => window.alert(data.warning), 300);
        await loadStats();
      }
    } catch {
      showToast('Bağlantı hatası');
    }
    setActionId(null);
  }

  function mukerrerSec(karar: MukerrerKarar) {
    if (!mukerrer) return;
    const m = mukerrer;
    setMukerrer(null);
    if (m.yalnizKayit) void kayitOlustur(m.claimId, karar);
    else void claimGonder(m.claimId, 'approve', m.notify, karar);
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }

  async function handleLogout() {
    const supabase = createSupabaseBrowser();
    await supabase.auth.signOut();
    window.location.href = '/admin/giris';
  }

  /* ── Yükleniyor ── */
  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: C.bg }}>
        <svg width="32" height="32" viewBox="0 0 32 32" fill="none" style={{ animation: 'spin .9s linear infinite' }}>
          <circle cx="16" cy="16" r="13" stroke="${C.border}" strokeWidth="3"/>
          <path d="M16 3a13 13 0 0 1 13 13" stroke={C.gold} strokeWidth="3" strokeLinecap="round"/>
        </svg>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  /* ── Giriş yok ── */
  if (!user) {
    return null; // useEffect redirect to /admin/giris handles this
  }

  /* ── Yetkisiz ── */
  if (!allowed) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: C.bg, fontFamily: 'var(--font-system)' }}>
        <div style={{ background: C.card, borderRadius: 20, border: `1px solid ${C.border}`, padding: '48px', textAlign: 'center', maxWidth: 380 }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(239,68,68,.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', color: C.red }}>
            <Ic d={IC.shield} size={24} />
          </div>
          <h2 style={{ fontSize: 18, fontWeight: 600, color: C.text, marginBottom: 8 }}>Erişim Reddedildi</h2>
          <p style={{ fontSize: 13, color: C.muted, marginBottom: 6 }}>Bu sayfa yalnızca yetkili yöneticiler içindir.</p>
          <p style={{ fontSize: 12, color: C.muted, marginBottom: 20 }}>{user.email}</p>
          <a href="/" style={{ fontSize: 13, color: C.gold, fontWeight: 600, textDecoration: 'none' }}>← Ana Sayfaya Dön</a>
        </div>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  const name   = user.user_metadata?.full_name || user.user_metadata?.name || user.email || '';
  const avatar = user.user_metadata?.avatar_url;

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: C.bg, fontFamily: 'var(--font-system)' }}>

      {/* ── MOBİL ÜST BAR ── */}
      {isMobile && (
        <div style={{
          position: 'fixed', top: 64, left: 0, right: 0, height: 48, zIndex: 210,
          background: C.panel, borderBottom: `1px solid ${C.border}`, display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', padding: '0 16px'
        }}>
          <span style={{ color: C.text, fontWeight: 600, fontSize: 14 }}>Yönetim</span>
          <button onClick={() => setMobileMenuOpen(o => !o)} aria-label="Menü"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: C.soft, border: `1px solid ${C.border}`, borderRadius: 9, cursor: 'pointer', color: C.text, padding: '6px 11px', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 600 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              {mobileMenuOpen
                ? <><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></>
                : <><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></>
              }
            </svg>
            {mobileMenuOpen ? 'Kapat' : 'Menü'}
          </button>
        </div>
      )}

      {/* ── MOBİL BACKDROP ── */}
      {isMobile && mobileMenuOpen && (
        <div onClick={() => setMobileMenuOpen(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(29,29,31,.32)', zIndex: 190 }} />
      )}

      {/* ── SIDEBAR ── */}
      <aside style={{ position: 'fixed', top: isMobile ? 112 : 64, left: 0, bottom: 0, width: isMobile ? 264 : 236, background: C.panel, borderRight: `1px solid ${C.border}`, display: isMobile ? (mobileMenuOpen ? 'flex' : 'none') : 'flex', flexDirection: 'column', zIndex: isMobile ? 200 : 100 }}>

        {/* Marka */}
        <div style={{ padding: '22px 20px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
          <LogoMark size={30} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: 15, color: C.text, letterSpacing: '-0.3px', lineHeight: 1.1 }}>Hekimhane</div>
            <div style={{ fontSize: 11.5, color: C.muted, marginTop: 2 }}>Yönetim</div>
          </div>
        </div>

        {/* Nav — gruplu */}
        <nav style={{ flex: 1, padding: '4px 12px 16px', overflowY: 'auto' }}>
          {SIDEBAR_GROUPS.map((group, gi) => (
            <div key={gi} style={{ marginBottom: gi < SIDEBAR_GROUPS.length - 1 ? 14 : 0 }}>
              {group.title && (
                <div style={{ padding: '10px 10px 5px', fontSize: 11, fontWeight: 600, letterSpacing: '.5px', textTransform: 'uppercase', color: C.dim }}>
                  {group.title}
                </div>
              )}
              {group.items.map(item => {
                const active = tab === item.key;
                const badge = item.key === 'cekim' ? randevuPending
                  : item.key === 'claims' ? pendingCount
                  : item.key === 'sikayetler' ? reportPending
                  : item.key === 'yorumlar' ? yorumPending
                  : item.key === 'kaldirma' ? kaldirmaPending
                  : item.key === 'kurum' ? kurumPending
                  : item.key === 'yolharitasi' ? yolSizde
                  : item.key === 'blog' ? makalePending : 0;
                const badgeColor = item.key === 'cekim' ? C.green : item.key === 'yolharitasi' ? C.navy : (item.key === 'sikayetler' || item.key === 'kaldirma') ? C.red : C.amber;
                return (
                  <button key={item.key} onClick={() => { setTab(item.key as TabKey); setMobileMenuOpen(false); }}
                    className={active ? '' : 'adm-nav'}
                    style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '7px 10px', marginBottom: 1, borderRadius: 8, background: active ? 'rgba(26,51,94,.08)' : 'transparent', border: 'none', cursor: 'pointer', textAlign: 'left', color: active ? C.navy : C.text, fontSize: 13.5, fontWeight: active ? 600 : 500, fontFamily: 'inherit', transition: 'background .12s' }}>
                    <span style={{ flexShrink: 0, color: active ? C.navy : C.muted, display: 'flex' }}><Ic d={item.icon} size={16} /></span>
                    <span style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.label}</span>
                    {badge > 0 && (
                      <span style={{ flexShrink: 0, background: badgeColor, color: 'white', borderRadius: 20, minWidth: 18, height: 18, padding: '0 6px', fontSize: 10.5, fontWeight: 600, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontVariantNumeric: 'tabular-nums' }}>{badge}</span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Profil + Çıkış */}
        <div style={{ padding: '12px 14px 16px', borderTop: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', gap: 10 }}>
          {avatar
            ? <img src={avatar} alt="" style={{ width: 32, height: 32, borderRadius: '50%', flexShrink: 0 }} />
            : <div style={{ width: 32, height: 32, borderRadius: '50%', background: C.navy, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 600, fontSize: 13, flexShrink: 0 }}>{name.charAt(0).toLocaleUpperCase('tr')}</div>
          }
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name.split(' ')[0]}</div>
            <div style={{ fontSize: 11.5, color: C.muted }}>Yönetici</div>
          </div>
          <button onClick={handleLogout} title="Çıkış yap" aria-label="Çıkış yap" className="adm-nav"
            style={{ width: 32, height: 32, borderRadius: 8, border: 'none', background: 'transparent', color: C.muted, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Ic d={IC.logout} size={15} />
          </button>
        </div>
      </aside>

      {/* ── MAIN ── */}
      <main style={{ marginLeft: isMobile ? 0 : 236, flex: 1, minWidth: 0, padding: isMobile ? '128px 16px 48px' : '96px 40px 48px', minHeight: '100vh', overflowX: 'auto' }}>
        {tab === 'dashboard'  && <DashboardTab stats={stats} onTabChange={setTab} />}
        {tab === 'yolharitasi' && <YolHaritasiTab />}
        {tab === 'claims'     && <ClaimsTab claims={claims} loading={claimsLoading} onAction={handleClaimAction} actionId={actionId} />}
        {mukerrer && <MukerrerPenceresi durum={mukerrer} mesgul={!!actionId} onSec={mukerrerSec} onKapat={() => setMukerrer(null)} />}
        {tab === 'cekim'      && <CekimTalepleriTab />}
        {tab === 'yorumlar'   && <YorumlarTab onChanged={loadYorumCount} />}
        {tab === 'sikayetler' && <SikayetlerTab onChanged={loadReportCount} />}
        {tab === 'kaldirma'   && <KaldirmaTab onChanged={loadKaldirmaCount} />}
        {tab === 'kurum'      && <KurumTalepleriTab onChanged={loadKurumCount} />}
        {tab === 'pazarlama'  && <PazarlamaTab />}
        {tab === 'emailler'   && <EmailListesiTab />}
        {tab === 'premium'    && <PremiumTab />}
        {tab === 'booking'    && <BookingTab />}
        {tab === 'deneme'     && <DenemeHesabiTab />}
        {tab === 'klinikler'  && <EntityTab entityType="klinikler" />}
        {tab === 'hastaneler' && <EntityTab entityType="hastaneler" />}
        {tab === 'doktorlar'  && <EntityTab entityType="doktorlar" />}
        {tab === 'eczaneler'  && <EntityTab entityType="eczaneler" />}
        {tab === 'blog'       && <MakalelerTab onCount={setMakalePending} />}
        {tab === 'kullanici'  && <UsersTab />}
        {tab === 'sistem'     && <SistemTab />}
        {tab === 'geocode'    && <GeocodeTab />}
      </main>

      {/* ── TOAST ── */}
      <div style={{ position: 'fixed', bottom: 24, left: '50%', transform: `translateX(-50%) translateY(${toast ? '0' : '12px'})`, background: '#111C2E', color: 'white', padding: '10px 24px', borderRadius: 50, fontSize: 13, fontWeight: 600, opacity: toast ? 1 : 0, transition: 'all .3s', zIndex: 9999, pointerEvents: 'none', whiteSpace: 'nowrap' }}>
        {toast}
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } } * { box-sizing: border-box; } .adm-nav:hover { background: #F2F2F4 !important; } .adm-stat:hover, .adm-satir:hover { background: #FAFAFB !important; }`}</style>
    </div>
  );
}

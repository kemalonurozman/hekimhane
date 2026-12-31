'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import { createSupabaseBrowser } from '@/lib/supabase-browser';
import HkLogoAnim from '@/components/HkLogoAnim';
import GirisRozeti from '@/components/GirisRozeti';
import HkIcon, { type HkIkonAdi } from '@/components/HkIcon';
import type { User } from '@supabase/supabase-js';

// ── Üst menü (Eki 2026 sadeleştirme) ────────────────────────────────────────
// Üç öğe: Hekim Bul ▾ · Özellikler ▾ · Booking (Yeni).
// Eski düz bağlantılar (Diş Hekimleri, Neden Hekimhane?, Blog) açılır menülerin içine taşındı.
// Diş hekimleri "klinikler" tablosunda type='Diş Hekimi' olarak tutuluyor; /klinikler ikisini birlikte gösterir.
const NAV_LINKS: { href: string; base: string; label: string; mobilLabel?: string; yeni?: boolean; gorusme?: boolean }[] = [
  // Hekimhane Booking (Ozvelo ortaklığı) — "Yeni" rozetiyle öne çıkar
  { href: '/booking', base: '/booking', label: 'Booking', mobilLabel: 'Hekimhane Booking', yeni: true },
  // Ücretsiz görüşme / danışmanlık talebi (Kas 2026) — hekim ve kliniklerden talep toplar
  { href: '/ucretsiz-gorusme', base: '/ucretsiz-gorusme', label: 'Görüşme Talep Edin', mobilLabel: 'Ücretsiz Görüşme Talep Edin', gorusme: true },
];

/** "Görüşme Talep Edin" bağlantısının önündeki küçük yeşil nokta — ücretsiz, canlı hissi */
function GorusmeNokta() {
  return <span aria-hidden="true" className="nav-gorusme-nokta" style={{ width: 7, height: 7, borderRadius: '50%', background: '#1E8E5A', flexShrink: 0, marginRight: 7, display: 'inline-block' }} />;
}

// Menüdeki "Yeni" rozeti. Masaüstünde (`ust`) yazının sağ üstüne oturur ve genişlik eklemez.
function YeniRozet({ ust = false }: { ust?: boolean }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', borderRadius: 999, flexShrink: 0,
      background: '#0D7C79', color: '#fff', fontWeight: 600, letterSpacing: '.05em', textTransform: 'uppercase', lineHeight: 1,
      ...(ust
        ? { position: 'absolute', top: -9, left: 'calc(100% - 3px)', height: 14, padding: '0 5px', fontSize: 8.5 }
        : { height: 18, padding: '0 7px', marginLeft: 8, fontSize: 10.5 }),
    }}>Yeni</span>
  );
}

function ProRozet() {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', height: 17, padding: '0 6px', marginLeft: 7, borderRadius: 999, background: '#F7F0DE', boxShadow: 'inset 0 0 0 1px #EAD9AE', color: '#8A6A1F', fontSize: 9.5, fontWeight: 600, letterSpacing: '.04em', flexShrink: 0 }}>PRO</span>
  );
}

const uz = (u: string) => `/klinikler?uzmanlik=${encodeURIComponent(u)}`;
const sp = (s: string) => `/doktorlar?spec=${encodeURIComponent(s)}`;

type MenuOge = { ad: string; href: string; aciklama?: string; ikon?: HkIkonAdi; rozet?: 'yeni' | 'pro'; vurgu?: boolean };
type Menu = {
  id: 'bul' | 'rehber' | 'ozellik';
  label: string;
  genislik: number;
  sutunlar: { baslik: string; ogeler: MenuOge[] }[];
  alt?: { ad: string; href: string }[];
  aktif: string[];
};

const MENULER: Menu[] = [
  {
    id: 'bul', label: 'Hekim Bul', genislik: 540,
    aktif: ['/klinikler', '/dis-hekimleri', '/dis-tedavileri', '/doktorlar', '/bobath-terapistleri', '/hastaneler', '/eczaneler', '/devlet-dis-hastaneleri', '/yakin-eczane', '/karsilastir'],
    sutunlar: [
      { baslik: 'Diş hekimleri', ogeler: [
        { ad: 'Tüm Diş Hekimleri ve Klinikler', href: '/klinikler', vurgu: true },
        { ad: 'İmplant Tedavisi', href: uz('İmplantoloji (İmplant)') },
        { ad: 'Ortodonti (Diş Teli)', href: uz('Ortodonti (Diş Teli)') },
        { ad: 'Estetik Diş Hekimliği', href: uz('Estetik Diş Hekimliği') },
        { ad: 'Kanal Tedavisi', href: uz('Endodonti (Kanal Tedavisi)') },
        { ad: 'Çocuk Diş Hekimliği', href: uz('Pedodonti (Çocuk Diş Hekimliği)') },
        { ad: 'Ağız, Diş ve Çene Cerrahisi', href: uz('Ağız Diş ve Çene Cerrahisi') },
        { ad: 'Devlet Diş Hastaneleri', href: '/devlet-dis-hastaneleri' },
      ]},
      { baslik: 'Diğer sağlık hizmetleri', ogeler: [
        { ad: 'Tüm Doktorlar', href: '/doktorlar', vurgu: true },
        { ad: 'Fizyoterapistler (Bobath)', href: '/bobath-terapistleri' },
        { ad: 'Fizik Tedavi ve Rehabilitasyon', href: sp('Fiziksel Tıp ve Rehabilitasyon') },
        { ad: 'Psikiyatri Uzmanları', href: sp('Psikiyatri') },
        { ad: 'Psikologlar', href: sp('Psikoloji') },
        { ad: 'Hastaneler', href: '/hastaneler' },
        { ad: 'Eczaneler', href: '/eczaneler' },
        { ad: 'Yakınımdaki Eczane', href: '/yakin-eczane' },
      ]},
    ],
    alt: [{ ad: 'Hekimleri karşılaştır', href: '/karsilastir' }],
  },
  // "Sağlık Rehberi" menüsü Eki 2026'da üst menüden kaldırıldı; hastalık, ücret ve
  // blog sayfaları yayında kalıyor (alt bilgi ve iç bağlantılardan erişilir).
  {
    id: 'ozellik', label: 'Özellikler', genislik: 620,
    aktif: ['/neden-hekimhane', '/randevu-sistemi', '/randevu-modulu', '/hekimkart', '/degerlendirme-sistemi', '/mcp', '/makale-yayinla', '/pro'],
    sutunlar: [
      { baslik: 'Randevu ve iletişim', ogeler: [
        { ad: 'Hekimhane Booking', href: '/booking', ikon: 'phone', rozet: 'yeni', aciklama: 'Çağrıları 7/24 yanıtlayan yapay zekâ asistanı' },
        { ad: 'Randevu Takvimi', href: '/randevu-sistemi', ikon: 'appointment', rozet: 'pro', aciklama: 'Hastalar uygun saati profilinizden seçer' },
        { ad: 'Sitenize Randevu Modülü', href: '/randevu-modulu', ikon: 'clinic', rozet: 'pro', aciklama: 'Kendi web sitenizden randevu alın' },
        { ad: 'Yapay Zekâ ile Yönetim', href: '/mcp', ikon: 'message', rozet: 'pro', aciklama: 'Takviminizi yapay zekâ asistanınızla yönetin' },
      ]},
      { baslik: 'Profil ve görünürlük', ogeler: [
        { ad: 'HekimKart', href: '/hekimkart', ikon: 'hekimkart', aciklama: 'Tek bağlantıda dijital kartvizit' },
        { ad: 'Yorum Yönetimi', href: '/degerlendirme-sistemi', ikon: 'review', aciklama: 'Onaylı hasta yorumları ve yanıtlar' },
        { ad: 'Makale Yayınlama', href: '/makale-yayinla', ikon: 'blog', aciklama: 'Uzmanlığınızı blogda paylaşın' },
        { ad: 'Pro Üyelik', href: '/pro', ikon: 'premium', aciklama: 'Tüm özellikler tek pakette' },
      ]},
    ],
    alt: [{ ad: 'Neden Hekimhane?', href: '/neden-hekimhane' }, { ad: 'Ücretsiz görüşme', href: '/ucretsiz-gorusme' }, { ad: 'Kliniğinizi ekleyin', href: '/katil' }],
  },
];

const menuAktif = (m: Menu, pathname: string) => m.aktif.some(p => pathname.startsWith(p));

function MegaMenu({ menu, open, onToggle, innerRef, active }: {
  menu: Menu; open: boolean; onToggle: () => void; innerRef: React.RefObject<HTMLDivElement>; active: boolean;
}) {
  const hover = {
    onMouseEnter: (e: React.MouseEvent<HTMLAnchorElement>) => { e.currentTarget.style.background = '#F6F7F9'; },
    onMouseLeave: (e: React.MouseEvent<HTMLAnchorElement>) => { e.currentTarget.style.background = 'transparent'; },
  };
  return (
    <div ref={innerRef} style={{ position: 'relative' }}>
      <button onClick={onToggle} className="nav-ogesi" aria-expanded={open}
        style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '6px 11px', borderRadius: 8, border: 'none', cursor: 'pointer', fontFamily: 'inherit', whiteSpace: 'nowrap',
          fontSize: 15, fontWeight: active ? 600 : 500, letterSpacing: '-.1px', color: active || open ? 'var(--brand)' : 'var(--ink)',
          background: open ? 'rgba(26,51,94,.07)' : 'transparent', transition: 'background .15s, color .15s' }}>
        {menu.label}
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .18s', opacity: .6 }}><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="nav-acilir" style={{ position: 'absolute', top: 'calc(100% + 10px)', width: menu.genislik,
          // İlk menü düğmeden sola yaslanır, diğerleri düğmenin ortasına — 961px'te de ekrandan taşmaz
          ...(menu.id === 'bul' ? { left: 0 } : { left: '50%', transform: 'translateX(-50%)' }), maxWidth: 'calc(100vw - 32px)', background: '#fff', borderRadius: 18, boxShadow: '0 18px 50px rgba(20,30,50,.16)', border: '1px solid #ECECEC', overflow: 'hidden', zIndex: 300 }}>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${menu.sutunlar.length}, minmax(0, 1fr))`, gap: 4, padding: 10 }}>
            {menu.sutunlar.map(s => (
              <div key={s.baslik}>
                <div style={{ padding: '8px 12px 6px', fontSize: 11, fontWeight: 600, letterSpacing: '.6px', textTransform: 'uppercase', color: '#8E8E93' }}>{s.baslik}</div>
                {s.ogeler.map(o => o.ikon ? (
                  <Link key={o.href} href={o.href} onClick={onToggle} {...hover}
                    style={{ display: 'flex', alignItems: 'flex-start', gap: 11, padding: '9px 10px', borderRadius: 12, textDecoration: 'none', transition: 'background .12s' }}>
                    <span style={{ display: 'grid', placeItems: 'center', width: 36, height: 36, borderRadius: 10, background: o.rozet === 'yeni' ? '#E1F2EE' : '#EEF3FA', flexShrink: 0 }}>
                      <HkIcon name={o.ikon} size={20} color="#12294D" />
                    </span>
                    <span style={{ minWidth: 0 }}>
                      <span style={{ display: 'flex', alignItems: 'center', fontSize: 14, fontWeight: 600, color: '#1D1D1F' }}>
                        {o.ad}{o.rozet === 'yeni' && <YeniRozet />}{o.rozet === 'pro' && <ProRozet />}
                      </span>
                      {o.aciklama && <span style={{ display: 'block', marginTop: 2, fontSize: 12.5, lineHeight: 1.4, color: '#6E6E73' }}>{o.aciklama}</span>}
                    </span>
                  </Link>
                ) : (
                  <Link key={o.href} href={o.href} onClick={onToggle} {...hover}
                    style={{ display: 'block', padding: '8px 12px', borderRadius: 10, fontSize: 13.5, fontWeight: o.vurgu ? 600 : 500, color: o.vurgu ? '#1A335E' : '#3A3A3C', textDecoration: 'none', transition: 'background .12s' }}>
                    {o.ad}
                  </Link>
                ))}
              </div>
            ))}
          </div>
          {menu.alt && (
            <div style={{ display: 'flex', gap: 4, padding: '8px 10px', background: '#F8F9FB', borderTop: '1px solid #F0F0F0' }}>
              {menu.alt.map(a => (
                <Link key={a.href} href={a.href} onClick={onToggle}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 12px', borderRadius: 10, fontSize: 13.5, fontWeight: 600, color: '#1A335E', textDecoration: 'none' }}
                  onMouseEnter={e => { e.currentTarget.style.background = '#EEF1F6'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}>
                  {a.ad}
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ChevronDown({ size = 10 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}
function ChevronUp({ size = 10 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="m18 15-6-6-6 6" />
    </svg>
  );
}
function IconDashboard() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  );
}
function IconFlag() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" /><line x1="4" y1="22" x2="4" y2="15" />
    </svg>
  );
}
function IconChat() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}
function IconSignOut() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}
function IconGoogle() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  );
}

// Hamburger icon — 3 horizontal lines
function IconHamburger() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <line x1="3" y1="6"  x2="21" y2="6"  />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  );
}

// Close (X) icon
function IconClose() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <line x1="18" y1="6"  x2="6"  y2="18" />
      <line x1="6"  y1="6"  x2="18" y2="18" />
    </svg>
  );
}

export default function Navbar() {
  const pathname  = usePathname();
  const router    = useRouter();
  const [user, setUser]               = useState<User | null>(null);
  const [dropOpen, setDropOpen]       = useState(false);
  const [regOpen, setRegOpen]         = useState(false);
  const [loginOpen, setLoginOpen]     = useState(false);   // Giriş: Doktor / Hasta seçimi
  const [authLoading, setAuthLoading] = useState(true);
  const [mobileOpen, setMobileOpen]   = useState(false);
  const [mobGrp, setMobGrp]           = useState<string | null>(null); // mobil akordeon: açık grup
  const dropRef = useRef<HTMLDivElement>(null);
  const regRef = useRef<HTMLDivElement>(null);
  const loginRef = useRef<HTMLDivElement>(null);
  const [svcOpen, setSvcOpen] = useState(false);
  const [digOpen, setDigOpen] = useState(false);
  const [disOpen, setDisOpen] = useState(false);
  const svcRef = useRef<HTMLDivElement>(null);
  const disRef = useRef<HTMLDivElement>(null);
  const digRef = useRef<HTMLDivElement>(null);

  const isActive = (link: { base: string }) => pathname.startsWith(link.base);

  // Giriş yapan kişinin ONAYLI işletmeleri (+ profil slug'ları) — "Profili Düzenle" kısayolu için.
  // Kendi işletmesinin sayfasındaysa düğme doğrudan o işletmenin düzenleme ekranını açar.
  const [sahipOlunan, setSahipOlunan] = useState<{ id: string; slug: string }[]>([]);
  useEffect(() => {
    if (!user) { setSahipOlunan([]); return; }
    let iptal = false;
    (async () => {
      try {
        const res = await fetch('/api/panel/my-claims', { cache: 'no-store' });
        if (!res.ok) return;
        const { claims } = await res.json();
        const onayli = ((claims || []) as any[]).filter(c => c.status === 'approved' && c.entity_id && c.entity_id !== 'new').slice(0, 20);
        if (!onayli.length) { if (!iptal) setSahipOlunan([]); return; }
        const TBL: Record<string, string> = { klinik: 'klinikler', hastane: 'hastaneler', doktor: 'doktorlar', eczane: 'eczaneler' };
        const sb = createSupabaseBrowser();
        const out: { id: string; slug: string }[] = [];
        for (const tur of Object.keys(TBL)) {
          const ids = onayli.filter(c => c.entity_type === tur).map(c => String(c.entity_id));
          if (!ids.length) continue;
          const { data } = await (sb as any).from(TBL[tur]).select('id,slug').in('id', ids);
          (data || []).forEach((d: any) => out.push({ id: String(d.id), slug: String(d.slug || '') }));
        }
        if (!iptal) setSahipOlunan(out.length ? out : onayli.map(c => ({ id: String(c.entity_id), slug: '' })));
      } catch { /* kısayol isteğe bağlı — sessiz geç */ }
    })();
    return () => { iptal = true; };
  }, [user]);
  const sonSegment = pathname.split('/').filter(Boolean).pop() || '';
  const buSayfa = sahipOlunan.find(s => s.slug && s.slug === sonSegment) || null;
  const duzenleHref = buSayfa ? `/panel?sekme=duzenle&isletme=${encodeURIComponent(buSayfa.id)}` : '/panel?sekme=duzenle';
  const duzenleEtiket = buSayfa ? 'Bu Profili Düzenle' : 'Profili Düzenle';
  const kalemIkon = (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
  );

  useEffect(() => {
    const supabase = createSupabaseBrowser();
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (dropRef.current && !dropRef.current.contains(e.target as Node)) {
        setDropOpen(false);
      }
      if (regRef.current && !regRef.current.contains(e.target as Node)) {
        setRegOpen(false);
      }
      if (loginRef.current && !loginRef.current.contains(e.target as Node)) setLoginOpen(false);
      if (svcRef.current && !svcRef.current.contains(e.target as Node)) setSvcOpen(false);
      if (disRef.current && !disRef.current.contains(e.target as Node)) setDisOpen(false);
      if (digRef.current && !digRef.current.contains(e.target as Node)) setDigOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  async function handleSignOut() {
    const supabase = createSupabaseBrowser();
    await supabase.auth.signOut();
    setDropOpen(false);
    setMobileOpen(false);
    router.push('/');
    router.refresh();
  }

  const avatar   = user?.user_metadata?.avatar_url;
  const name     = user?.user_metadata?.full_name || user?.user_metadata?.name || user?.email || '';
  const initials = name.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase();

  // Başka sitelere gömülen sayfalar (/embed/...) kendi çerçevesini çizer
  if (pathname?.startsWith('/embed')) return null;

  return (
    <>
      <nav className="site-nav" style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 1000,
        height: 64,
        background: 'rgba(255,255,255,0.88)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(0,0,0,.07)',
        fontFamily: 'var(--font-system)',
      }}>
        <div className="container" style={{
          height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>

          {/* ── Logo ─────────────────────────────────────────────────── */}
          <Link href="/" className="nav-logo" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none' }}>
            <HkLogoAnim size={34} />
          </Link>

          {/* ── Desktop nav ──────────────────────────────────────────── */}
          <div style={{ display: 'flex', gap: 2, alignItems: 'center' }} className="nav-links-desktop">
            {(() => {
              const navLink = (link: typeof NAV_LINKS[number]) => {
                const active = isActive(link);
                return (
                  <Link key={link.href} href={link.href} className="nav-ogesi" style={{
                    whiteSpace: 'nowrap', padding: '6px 11px', borderRadius: 8, fontSize: 15, fontWeight: active ? 600 : 500, letterSpacing: '-.1px',
                    color: active ? 'var(--brand)' : 'var(--ink)', background: 'transparent',
                    textDecoration: 'none', transition: 'color .15s',
                    ...(link.yeni ? { marginRight: 14 } : null),
                    ...(link.gorusme ? { display: 'inline-flex', alignItems: 'center' } : null),
                  }}>{link.yeni
                    ? <span style={{ position: 'relative', display: 'inline-block' }}>{link.label}<YeniRozet ust /></span>
                    : link.gorusme ? <><GorusmeNokta />Görüşme<span className="nav-gorusme-uzun">&nbsp;Talep Edin</span></>
                    : link.label}</Link>
                );
              };
              return (
                <>
                  {MENULER.map(m => {
                    const [acik, ac, ref] = m.id === 'bul' ? [svcOpen, setSvcOpen, svcRef] as const
                      : m.id === 'rehber' ? [disOpen, setDisOpen, disRef] as const
                      : [digOpen, setDigOpen, digRef] as const;
                    return (
                      <MegaMenu key={m.id} menu={m} open={acik} innerRef={ref} active={menuAktif(m, pathname)}
                        onToggle={() => { const yeni = !acik; setSvcOpen(false); setDisOpen(false); setDigOpen(false); ac(yeni); }} />
                    );
                  })}
                  {NAV_LINKS.map(navLink)}
                </>
              );
            })()}
          </div>

          {/* ── Right section: Auth + Hamburger ──────────────────────── */}
          <div className="nav-sag" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {/* Onaylı işletmesi olan kullanıcıya hesap düğmesinin hemen yanında belirgin kısayol */}
            {!authLoading && user && sahipOlunan.length > 0 && (
              <Link href={duzenleHref} className="nav-user-desktop" title={buSayfa ? 'Bu işletmenin profilini düzenle' : 'İşletme profilini düzenle'}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '8px 14px', borderRadius: 50, background: '#1A335E', color: 'white', fontSize: 13, fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap', boxShadow: '0 2px 8px rgba(26,51,94,.25)' }}>
                {kalemIkon}{duzenleEtiket}
              </Link>
            )}
            {authLoading ? (
              <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#F2F2F7' }} />
            ) : user ? (
              /* Giriş yapılmış */
              <div ref={dropRef} className="nav-user-desktop" style={{ position: 'relative' }}>
                <button
                  onClick={() => setDropOpen(o => !o)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    height: 44, padding: '0 12px 0 6px', borderRadius: 999,
                    border: '1px solid var(--border)',
                    background: 'var(--surface)',
                    cursor: 'pointer',
                  }}
                >
                  {avatar ? (
                    <img src={avatar} alt="avatar" style={{ width: 32, height: 32, borderRadius: '50%' }} />
                  ) : (
                    <div style={{
                      width: 32, height: 32, borderRadius: '50%',
                      background: 'var(--tint-50)', color: 'var(--brand)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontFamily: 'var(--font-display)', fontSize: 12, fontWeight: 600,
                    }}>
                      {initials}
                    </div>
                  )}
                  <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--ink)', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {name.includes('@') ? name.split('@')[0] : name.split(' ')[0]}
                  </span>
                  <span style={{ color: '#8E8E93' }}>
                    {dropOpen ? <ChevronUp /> : <ChevronDown />}
                  </span>
                </button>

                {/* Dropdown */}
                {dropOpen && (
                  <div style={{
                    position: 'absolute', top: 'calc(100% + 10px)', right: 0,
                    minWidth: 210,
                    background: 'rgba(255,255,255,.96)',
                    backdropFilter: 'blur(20px)',
                    WebkitBackdropFilter: 'blur(20px)',
                    borderRadius: 16,
                    border: '1px solid rgba(0,0,0,.08)',
                    boxShadow: '0 12px 40px rgba(0,0,0,.12)',
                    overflow: 'hidden', zIndex: 100,
                  }}>
                    <div style={{ padding: '14px 16px', borderBottom: '1px solid #F2F2F7' }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: '#1D1D1F', letterSpacing: '-.1px' }}>{name}</div>
                      <div style={{ fontSize: 11.5, color: '#8E8E93', marginTop: 2 }}>{user.email}</div>
                    </div>

                    {[
                      { href: '/panel',          icon: <IconDashboard />, label: 'İşletme Paneli' },
                      { href: '/panel/talepler',  icon: <IconFlag />,      label: 'Sahiplenme Taleplerim' },
                      { href: '/panel/yorumlar',  icon: <IconChat />,      label: 'Yorum Gelen Kutusu' },
                    ].map(item => (
                      <Link key={item.href} href={item.href}
                        onClick={() => setDropOpen(false)}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 10,
                          padding: '10px 16px', fontSize: 13,
                          color: '#3A3A3C', fontWeight: 500, textDecoration: 'none',
                          letterSpacing: '-.1px',
                        }}
                        onMouseEnter={e => (e.currentTarget.style.background = '#F5F5F7')}
                        onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                      >
                        <span style={{ color: '#1A335E', display: 'flex' }}>{item.icon}</span>
                        {item.label}
                      </Link>
                    ))}

                    <div style={{ borderTop: '1px solid #F2F2F7' }}>
                      <button
                        onClick={handleSignOut}
                        style={{
                          width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                          padding: '10px 16px', fontSize: 13, color: '#DC2626',
                          fontWeight: 500, background: 'none', border: 'none',
                          cursor: 'pointer', textAlign: 'left', letterSpacing: '-.1px',
                        }}
                        onMouseEnter={e => ((e.currentTarget as HTMLButtonElement).style.background = '#FFF1F0')}
                        onMouseLeave={e => ((e.currentTarget as HTMLButtonElement).style.background = 'transparent')}
                      >
                        <span style={{ display: 'flex' }}><IconSignOut /></span>
                        Çıkış Yap
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Giriş yapılmamış */
              <>
                {/* Giriş Yap — kim olduğunu seçtiren dropdown (doktor önce) */}
                <div ref={loginRef} className="nav-user-desktop" style={{ position: 'relative' }}>
                  <button onClick={() => setLoginOpen(o => !o)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 6,
                      padding: '7px 15px', borderRadius: 9,
                      border: '1px solid rgba(0,0,0,.1)', background: 'white',
                      fontSize: 13, fontWeight: 600, color: '#3A3A3C',
                      cursor: 'pointer', fontFamily: 'inherit', letterSpacing: '-.1px',
                      boxShadow: '0 1px 3px rgba(0,0,0,.05)',
                    }}>
                    Giriş Yap {loginOpen ? <ChevronUp /> : <ChevronDown />}
                  </button>
                  {loginOpen && (
                    <div style={{ position: 'absolute', top: 'calc(100% + 10px)', right: 0, width: 300, background: '#fff', borderRadius: 16, boxShadow: '0 16px 44px rgba(20,30,50,.16)', border: '1px solid #ECECEC', overflow: 'hidden', zIndex: 300 }}>
                      <Link href="/giris?tip=isletme" onClick={() => setLoginOpen(false)}
                        style={{ display: 'flex', alignItems: 'center', gap: 13, padding: '15px 17px', textDecoration: 'none', transition: 'background .12s' }}
                        onMouseEnter={e => (e.currentTarget as HTMLAnchorElement).style.background = '#F6F7F9'}
                        onMouseLeave={e => (e.currentTarget as HTMLAnchorElement).style.background = 'transparent'}>
                        <GirisRozeti tip="isletme" size={44} />
                        <div>
                          <div style={{ fontSize: 14.5, fontWeight: 600, color: '#12294D', letterSpacing: '-.1px' }}>Doktor / İşletme Girişi</div>
                          <div style={{ fontSize: 12, color: '#4A5568', marginTop: 2, lineHeight: 1.4 }}>Randevu, hasta ve profil yönetimi</div>
                        </div>
                      </Link>
                      <div style={{ height: 1, background: '#F0F0F0' }} />
                      <Link href="/giris?tip=hasta" onClick={() => setLoginOpen(false)}
                        style={{ display: 'flex', alignItems: 'center', gap: 13, padding: '15px 17px', textDecoration: 'none', transition: 'background .12s' }}
                        onMouseEnter={e => (e.currentTarget as HTMLAnchorElement).style.background = '#F6F7F9'}
                        onMouseLeave={e => (e.currentTarget as HTMLAnchorElement).style.background = 'transparent'}>
                        <GirisRozeti tip="hasta" size={44} />
                        <div>
                          <div style={{ fontSize: 14.5, fontWeight: 600, color: '#12294D', letterSpacing: '-.1px' }}>Hasta / Ziyaretçi Girişi</div>
                          <div style={{ fontSize: 12, color: '#4A5568', marginTop: 2, lineHeight: 1.4 }}>Randevularınızı ve yorumlarınızı görün</div>
                        </div>
                      </Link>
                    </div>
                  )}
                </div>

                {/* Prominent CTA */}
                <Link href="/katil" className="nav-cta-desktop hk-cta-isik" style={{
                  display: 'flex', alignItems: 'center', gap: 7,
                  height: 40, padding: '0 16px', borderRadius: 'var(--radius-md)',
                  fontSize: 14, fontWeight: 600, color: 'var(--on-gold)',
                  textDecoration: 'none', whiteSpace: 'nowrap',
                }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                  Kliniğinizi ekleyin
                </Link>
              </>
            )}

            {/* ── Hamburger button — mobile only ───────────────────── */}
            <button
              className="hamburger-btn"
              onClick={() => setMobileOpen(o => !o)}
              aria-label="Menüyü aç"
              aria-expanded={mobileOpen}
              style={{
                display: 'none', /* shown via media query */
                alignItems: 'center', justifyContent: 'center',
                width: 40, height: 40,
                borderRadius: 10,
                border: '1px solid rgba(0,0,0,.1)',
                background: 'white',
                cursor: 'pointer',
                color: '#1A335E',
                boxShadow: '0 1px 3px rgba(0,0,0,.06)',
                flexShrink: 0,
              }}
            >
              {mobileOpen ? <IconClose /> : <IconHamburger />}
            </button>
          </div>
        </div>
      </nav>

      {/* ── Mobile full-screen overlay ───────────────────────────────── */}
      <div
        className="mobile-menu-overlay"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 999,
          background: 'rgba(255,255,255,0.97)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          display: 'flex',
          flexDirection: 'column',
          fontFamily: 'var(--font-system)',
          // Slide-in from right animation via class
          transform: mobileOpen ? 'translateX(0)' : 'translateX(100%)',
          opacity: mobileOpen ? 1 : 0,
          transition: 'transform 0.28s cubic-bezier(0.4,0,0.2,1), opacity 0.22s ease',
          pointerEvents: mobileOpen ? 'auto' : 'none',
        }}
        aria-hidden={!mobileOpen}
      >
        {/* ── Overlay header ── */}
        <div style={{
          height: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 20px',
          borderBottom: '1px solid rgba(0,0,0,.07)',
          flexShrink: 0,
        }}>
          {/* Logo inside overlay */}
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            style={{ display: 'flex', alignItems: 'center', textDecoration: 'none' }}
          >
            <HkLogoAnim size={34} autoplay={false} />
          </Link>

          {/* Close button */}
          <button
            onClick={() => setMobileOpen(false)}
            aria-label="Menüyü kapat"
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              width: 40, height: 40, borderRadius: 10,
              border: '1px solid rgba(0,0,0,.1)',
              background: 'white',
              cursor: 'pointer',
              color: '#1A335E',
              boxShadow: '0 1px 3px rgba(0,0,0,.06)',
            }}
          >
            <IconClose />
          </button>
        </div>

        {/* ── Nav links ── */}
        <nav style={{ flex: 1, overflowY: 'auto', padding: '12px 16px' }}>
          {NAV_LINKS.map(link => {
            const active = isActive(link);
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  minHeight: 52,
                  padding: '0 16px',
                  borderRadius: 12,
                  fontSize: 17,
                  fontWeight: active ? 600 : 500,
                  letterSpacing: '-.2px',
                  color: active ? '#1A335E' : '#1D1D1F',
                  background: active ? 'rgba(26,51,94,.07)' : 'transparent',
                  textDecoration: 'none',
                  marginBottom: 4,
                  transition: 'background .15s',
                  borderLeft: active ? '3px solid #1A335E' : '3px solid transparent',
                }}
              >
                {link.gorusme && <GorusmeNokta />}{link.mobilLabel || link.label}{link.yeni && <YeniRozet />}
              </Link>
            );
          })}

          {/* Mobil: masaüstüyle aynı üç açılır menü (akordeon) */}
          {MENULER.map(m => ({ baslik: m.label, sutunlar: m.sutunlar, alt: m.alt || [] })).map(grp => {
            const acik = mobGrp === grp.baslik;
            return (
              <div key={grp.baslik} style={{ marginBottom: 4 }}>
                <button type="button" onClick={() => setMobGrp(acik ? null : grp.baslik)} aria-expanded={acik}
                  style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, padding: '0 16px', borderRadius: 12, fontSize: 17, fontWeight: acik ? 600 : 500, letterSpacing: '-.2px', color: acik ? '#1A335E' : '#1D1D1F', background: acik ? 'rgba(26,51,94,.07)' : 'transparent', border: 'none', cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left' }}>
                  {grp.baslik}
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={acik ? '#1A335E' : '#86868B'} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: acik ? 'rotate(180deg)' : 'rotate(0)', transition: 'transform .2s', flexShrink: 0 }}><path d="m6 9 6 6 6-6" /></svg>
                </button>
                {acik && (
                  <div style={{ padding: '2px 0 6px' }}>
                    {grp.sutunlar.map(s => (
                      <div key={s.baslik}>
                        <div style={{ padding: '10px 16px 4px 28px', fontSize: 11.5, fontWeight: 600, letterSpacing: '.5px', textTransform: 'uppercase', color: '#8E8E93' }}>{s.baslik}</div>
                        {s.ogeler.map(o => (
                          <Link key={o.href} href={o.href} onClick={() => setMobileOpen(false)}
                            style={{ display: 'flex', alignItems: 'center', minHeight: 44, padding: '0 16px 0 28px', borderRadius: 12, fontSize: 15, fontWeight: o.vurgu ? 600 : 500, color: o.vurgu ? '#1A335E' : '#3A3A3C', textDecoration: 'none' }}>
                            {o.ad}{o.rozet === 'yeni' && <YeniRozet />}{o.rozet === 'pro' && <ProRozet />}
                          </Link>
                        ))}
                      </div>
                    ))}
                    {grp.alt.map(a => (
                      <Link key={a.href} href={a.href} onClick={() => setMobileOpen(false)}
                        style={{ display: 'flex', alignItems: 'center', minHeight: 44, padding: '0 16px 0 28px', borderRadius: 12, fontSize: 15, fontWeight: 600, color: '#1A335E', textDecoration: 'none' }}>
                        {a.ad} →
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* ── Auth section at bottom ── */}
        <div style={{
          padding: '16px 16px 32px',
          borderTop: '1px solid rgba(0,0,0,.07)',
          flexShrink: 0,
        }}>
          {authLoading ? (
            <div style={{ height: 48, borderRadius: 12, background: '#F2F2F7' }} />
          ) : user ? (
            /* Logged-in state inside mobile menu */
            <div>
              {/* User identity row */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '12px 16px', marginBottom: 8,
                background: '#F5F5F7', borderRadius: 12,
              }}>
                {avatar ? (
                  <img src={avatar} alt="avatar" style={{ width: 38, height: 38, borderRadius: '50%', flexShrink: 0 }} />
                ) : (
                  <div style={{
                    width: 38, height: 38, borderRadius: '50%', flexShrink: 0,
                    background: '#1A335E', color: 'white',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 14, fontWeight: 600,
                  }}>
                    {initials}
                  </div>
                )}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: '#1D1D1F', letterSpacing: '-.1px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</div>
                  <div style={{ fontSize: 12, color: '#8E8E93', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.email}</div>
                </div>
              </div>

              {/* Profili Düzenle — mobil menünün en üstünde, belirgin */}
              {sahipOlunan.length > 0 && (
                <Link href={duzenleHref} onClick={() => setMobileOpen(false)}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 12, background: '#1A335E', color: 'white', fontSize: 15, fontWeight: 600, textDecoration: 'none', marginBottom: 8 }}>
                  {kalemIkon}{duzenleEtiket}
                </Link>
              )}

              {/* Panel links */}
              {[
                { href: '/panel',          icon: <IconDashboard />, label: 'İşletme Paneli' },
                { href: '/panel/talepler',  icon: <IconFlag />,      label: 'Sahiplenme Taleplerim' },
                { href: '/panel/yorumlar',  icon: <IconChat />,      label: 'Yorum Gelen Kutusu' },
              ].map(item => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 12,
                    minHeight: 48, padding: '0 16px', borderRadius: 10,
                    fontSize: 15, color: '#3A3A3C', fontWeight: 500,
                    textDecoration: 'none', letterSpacing: '-.1px', marginBottom: 2,
                  }}
                >
                  <span style={{ color: '#1A335E', display: 'flex' }}>{item.icon}</span>
                  {item.label}
                </Link>
              ))}

              {/* Sign out */}
              <button
                onClick={handleSignOut}
                style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  width: '100%', minHeight: 48, padding: '0 16px', borderRadius: 10,
                  fontSize: 15, color: '#DC2626', fontWeight: 500,
                  background: 'none', border: 'none', cursor: 'pointer',
                  textAlign: 'left', letterSpacing: '-.1px', marginTop: 4,
                }}
              >
                <span style={{ display: 'flex' }}><IconSignOut /></span>
                Çıkış Yap
              </button>
            </div>
          ) : (
            /* Logged-out state inside mobile menu */
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <Link
                href="/katil"
                onClick={() => setMobileOpen(false)}
                className="hk-cta-isik"
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  minHeight: 48, borderRadius: 12,
                  fontSize: 15, fontWeight: 600, color: 'var(--on-gold)',
                  textDecoration: 'none',
                }}
              >
                Kliniğinizi ekleyin
              </Link>
              <Link
                href="/giris?tip=isletme"
                onClick={() => setMobileOpen(false)}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  minHeight: 48, borderRadius: 12,
                  border: '1.5px solid #1A335E',
                  background: 'white',
                  fontSize: 15, fontWeight: 600, color: '#1A335E',
                  textDecoration: 'none', letterSpacing: '-.1px',
                }}
              >
                <GirisRozeti tip="isletme" size={28} />
                Doktor / İşletme Girişi
              </Link>
              <Link
                href="/giris?tip=hasta"
                onClick={() => setMobileOpen(false)}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  minHeight: 48, borderRadius: 12,
                  border: '1px solid rgba(0,0,0,.12)',
                  background: 'white',
                  fontSize: 15, fontWeight: 600, color: '#3A3A3C',
                  textDecoration: 'none', letterSpacing: '-.1px',
                  boxShadow: '0 1px 3px rgba(0,0,0,.05)',
                }}
              >
                <GirisRozeti tip="hasta" size={28} />
                Hasta / Ziyaretçi Girişi
              </Link>
            </div>
          )}
        </div>
      </div>

      <style jsx global>{`
        /* Menü öğeleri tek satırda kalır; sığmayan genişlikte (≤960px) hamburger menüye geçilir.
           Eki 2026: menü 4 öğeye indi (Hekim Bul, Sağlık Rehberi, Özellikler, Booking) → 15px her genişlikte sığar.
           Menüye öğe eklerken 961px ve 1440px'te ölç; "Giriş Yap" düğmesi tek satırda kalmalı. */
        @media (max-width: 1060px) {
          .nav-ogesi { font-size: 14px !important; padding-left: 8px !important; padding-right: 8px !important; }
        }
        .nav-gorusme-nokta { box-shadow: 0 0 0 0 rgba(30,142,90,.45); animation: nav-gorusme-nabiz 2.4s ease-out infinite; }
        @keyframes nav-gorusme-nabiz { 0% { box-shadow: 0 0 0 0 rgba(30,142,90,.45); } 70%, 100% { box-shadow: 0 0 0 6px rgba(30,142,90,0); } }
        @media (prefers-reduced-motion: reduce) { .nav-gorusme-nokta { animation: none; } }
        /* Giriş yapmış (işletme sahibi) kullanıcıda sağ taraf genişler → dar masaüstünde yazı "Görüşme"ye kısalır */
        @media (max-width: 1180px) { .nav-gorusme-uzun { display: none; } }
        @media (max-width: 960px) {
          .nav-links-desktop { display: none !important; }
          .nav-cta-desktop   { display: none !important; }
          .nav-user-desktop  { display: none !important; }
          .hamburger-btn     { display: flex !important; }
        }
        /* Yönetim paneli (/admin): kenar çubuğu sayfanın tepesinden başlar ve logoyu taşır →
           üst çubuk onun sağına çekilir, kendi logosu gizlenir, menü içerikle aynı hizadan başlar.
           236px = kenar çubuğu genişliği (app/admin/page.tsx). */
        @media (min-width: 768px) {
          body:has(.adm-kenar) .site-nav { left: 236px !important; }
          body:has(.adm-kenar) .site-nav > .container { max-width: none; padding: 0 40px; }
          body:has(.adm-kenar) .nav-logo { display: none !important; }
          body:has(.adm-kenar) .nav-links-desktop { margin-left: -11px; }
          body:has(.adm-kenar) .nav-sag { margin-left: auto; }
          body:has(.adm-kenar) .nav-acilir { left: 0 !important; transform: none !important; }
        }
        /* Ensure hamburger is hidden on desktop */
        @media (min-width: 961px) {
          .hamburger-btn { display: none !important; }
        }
      `}</style>
    </>
  );
}

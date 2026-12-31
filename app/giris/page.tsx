'use client';

import GirisRozeti from '@/components/GirisRozeti';
import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { createSupabaseBrowser } from '@/lib/supabase-browser';
import { guvenliYol } from '@/lib/guvenli-yol';
import { LogoMark } from '@/components/Logo';

/* ── SVG ikonlar ─────────────────────────────────────────── */
function IcMail() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="16" height="12" rx="2"/>
      <path d="M2 7l8 5 8-5"/>
    </svg>
  );
}
function IcCheck() {
  return (
    <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
      <circle cx="24" cy="24" r="22" fill="#DCFCE7" stroke="#86EFAC" strokeWidth="2"/>
      <path d="M14 24l7 7 13-14" stroke="#16A34A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
function IcInfo() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="7" stroke="#D97706" strokeWidth="1.4"/>
      <path d="M8 7v4M8 5.5v.5" stroke="#D97706" strokeWidth="1.4" strokeLinecap="round"/>
    </svg>
  );
}
function IcWarning() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="7" stroke="#DC2626" strokeWidth="1.4"/>
      <path d="M8 5v4M8 10.5v.5" stroke="#DC2626" strokeWidth="1.4" strokeLinecap="round"/>
    </svg>
  );
}
function IcLock() {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="9" width="14" height="10" rx="2"/>
      <path d="M7 9V6a3 3 0 0 1 6 0v3"/>
    </svg>
  );
}
function EyeIcon({ open }: { open: boolean }) {
  return open ? (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

/* ── Google SVG ──────────────────────────────────────────── */
function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" fill="none">
      <path d="M47.5 24.5c0-1.6-.1-3.2-.4-4.7H24v8.9h13.2c-.6 3-2.3 5.5-4.9 7.2v6h7.9c4.6-4.3 7.3-10.6 7.3-17.4z" fill="#4285F4"/>
      <path d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.9-6c-2.1 1.4-4.9 2.3-8 2.3-6.1 0-11.3-4.1-13.2-9.7H2.7v6.2C6.6 42.5 14.7 48 24 48z" fill="#34A853"/>
      <path d="M10.8 28.8c-.5-1.4-.7-2.8-.7-4.3s.3-2.9.7-4.3v-6.2H2.7C1 17.2 0 20.5 0 24s1 6.8 2.7 9.9l8.1-5.1z" fill="#FBBC04"/>
      <path d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.9 2.5 30.5 0 24 0 14.7 0 6.6 5.5 2.7 14.1l8.1 6.2C12.7 14.6 17.9 9.5 24 9.5z" fill="#EA4335"/>
    </svg>
  );
}

/* ─────────────────────────────────────────────────────────── */
function GirisContent() {
  const router       = useRouter();
  const searchParams = useSearchParams();
  const redirect     = guvenliYol(searchParams.get('redirect'));
  const urlError     = searchParams.get('error');

  // Mod: 'password' | 'signup' (magic link kaldırıldı — SMTP gerektirir)
  const [mod,        setMod]        = useState<'magic' | 'password' | 'signup' | 'reset'>('password');
  const [resetSent,  setResetSent]  = useState(false);
  // Hangi girişte olduğumuz ilk bakışta belli olmalı; üst menü ?tip= ile buraya yönlendirir.
  const [kullaniciTip, setKullaniciTip] = useState<'hasta' | 'isletme'>(
    searchParams.get('tip') === 'hasta' ? 'hasta' : 'isletme');
  // Üst menüden Doktor / Hasta seçimi sayfa açıkken de değişebilir (aynı sayfada ?tip= güncellenir)
  //  → seçim adres çubuğunu izler; yalnız ilk açılışta okumak yetmez.
  const tipParam = searchParams.get('tip');
  useEffect(() => {
    if (tipParam === 'hasta' || tipParam === 'isletme') setKullaniciTip(tipParam);
  }, [tipParam]);
  const [email,      setEmail]      = useState(searchParams.get('email') || '');
  const [password,   setPassword]   = useState('');
  const [password2,  setPassword2]  = useState('');
  const [showPw,     setShowPw]     = useState(false);
  const [showPw2,    setShowPw2]    = useState(false);
  const [sending,    setSending]    = useState(false);
  const [magicSent,  setMagicSent]  = useState(false);
  const [signupDone, setSignupDone] = useState(false);
  const [emailError, setEmailError] = useState('');

  /** E-posta listesine kaydet (arka planda, hata bastırılır) */
  async function saveToAboneList(emailAddr: string, tip: 'hasta' | 'isletme', kaynak: string) {
    try {
      await fetch('/api/abone', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailAddr, tip, kaynak }),
      });
    } catch {}
  }

  /* Google — kendi adresimizden (lib/google-giris.ts) */
  function handleGoogleGiris() {
    window.location.href = `/api/auth/google?redirect=${encodeURIComponent(redirect)}`;
  }

  /* Magic Link */
  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) { setEmailError('Lütfen e-posta adresinizi girin.'); return; }
    setSending(true);
    setEmailError('');
    const supabase = createSupabaseBrowser();
    const callbackUrl = `${window.location.origin}/api/auth/callback?redirect=${encodeURIComponent(redirect)}`;
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: callbackUrl },
    });
    setSending(false);
    if (error) {
      if (error.message?.toLowerCase().includes('rate limit') || error.message?.toLowerCase().includes('email rate')) {
        setEmailError('Çok fazla deneme yapıldı. Lütfen 1 saat bekleyin.');
      } else {
        setEmailError(error.message || 'Bir hata oluştu.');
      }
    } else {
      setMagicSent(true);
      saveToAboneList(email.trim(), kullaniciTip, 'giris');
    }
  }

  /* Şifre ile giriş */
  async function handlePasswordGiris(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) { setEmailError('E-posta ve şifre gerekli.'); return; }
    setSending(true);
    setEmailError('');
    try {
      const supabase = createSupabaseBrowser();
      const { data, error: err } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      setSending(false);
      if (err) {
        const msg = err.message?.toLowerCase() ?? '';
        if (msg.includes('invalid login') || msg.includes('invalid credentials') || msg.includes('credentials')) {
          setEmailError('E-posta veya şifre hatalı. Şifrenizi doğru girdiğinizden emin olun.');
        } else if (msg.includes('email not confirmed')) {
          setEmailError('E-posta adresi henüz doğrulanmamış. Gelen kutunuzu kontrol edin.');
        } else if (msg.includes('load failed') || msg.includes('failed to fetch') || msg.includes('network')) {
          setEmailError('Bağlantı hatası. İnternet bağlantınızı kontrol edip tekrar deneyin.');
        } else {
          setEmailError(err.message || 'Giriş başarısız. Lütfen tekrar deneyin.');
        }
        return;
      }
      if (data?.session) {
        saveToAboneList(email.trim(), kullaniciTip, 'giris');
        router.replace(redirect);
      }
    } catch {
      setSending(false);
      setEmailError('Bağlantı hatası. İnternet bağlantınızı kontrol edip tekrar deneyin.');
    }
  }

  /* Şifre sıfırlama bağlantısı gönder */
  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) { setEmailError('Lütfen e-posta adresinizi girin.'); return; }
    setSending(true); setEmailError('');
    try {
      const res = await fetch('/api/hesap/sifre-sifirlama', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const j = await res.json();
      setSending(false);
      if (res.ok) setResetSent(true);
      else setEmailError(j.error || 'İşlem tamamlanamadı. Lütfen tekrar deneyin.');
    } catch {
      setSending(false);
      setEmailError('Bağlantı hatası. İnternet bağlantınızı kontrol edip tekrar deneyin.');
    }
  }

  /* Hesap oluştur */
  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) { setEmailError('E-posta ve şifre gerekli.'); return; }
    if (password.length < 6) { setEmailError('Şifre en az 6 karakter olmalıdır.'); return; }
    if (password !== password2) { setEmailError('Şifreler eşleşmiyor.'); return; }
    setSending(true); setEmailError('');
    try {
      const supabase = createSupabaseBrowser();
      const callbackUrl = `${window.location.origin}/api/auth/callback?redirect=${encodeURIComponent(redirect)}`;
      const { error: err } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: callbackUrl },
      });
      setSending(false);
      if (err) {
        const msg = err.message?.toLowerCase() ?? '';
        if (msg.includes('already registered') || msg.includes('user already exists')) {
          setEmailError('Bu e-posta adresi zaten kayıtlı. Giriş yapmayı deneyin.');
        } else if (msg.includes('password')) {
          setEmailError('Şifre en az 6 karakter olmalıdır.');
        } else {
          setEmailError(err.message || 'Kayıt başarısız. Lütfen tekrar deneyin.');
        }
      } else {
        setSignupDone(true);
        saveToAboneList(email.trim(), kullaniciTip, 'kayit');
      }
    } catch {
      setSending(false);
      setEmailError('Bağlantı hatası. İnternet bağlantınızı kontrol edip tekrar deneyin.');
    }
  }

  /* Ortak stil nesneleri */
  const card: React.CSSProperties = {
    background: 'white', borderRadius: 28,
    boxShadow: '0 1px 2px rgba(0,0,0,.04), 0 12px 44px rgba(26,51,94,.13)',
    padding: '40px 34px', width: '100%', maxWidth: 400,
    textAlign: 'center',
  };
  const btn: React.CSSProperties = {
    width: '100%', padding: '13px 20px', borderRadius: 13,
    border: '1px solid #E2E8F0', background: 'white',
    cursor: 'pointer', display: 'flex', alignItems: 'center',
    justifyContent: 'center', gap: 10,
    fontSize: 15, fontWeight: 600, color: '#111C2E',
    transition: 'all .15s',
  };
  // Apple-tarzı segmented control
  // Giriş Yap / Kayıt Ol — belirgin: seçili sekme lacivert dolgu, diğeri koyu metin
  const segTrack: React.CSSProperties = { display: 'flex', background: '#EEF1F6', border: '1px solid #DDE3EC', borderRadius: 14, padding: 5, gap: 5 };
  const segBtn = (active: boolean): React.CSSProperties => ({
    flex: 1, minHeight: 46, padding: '10px 8px', borderRadius: 10, border: 'none', cursor: 'pointer', fontFamily: 'inherit',
    fontSize: 15, fontWeight: 600, letterSpacing: '-0.1px',
    background: active ? '#12294D' : 'transparent',
    color: active ? '#FFFFFF' : '#3C4A61',
    boxShadow: active ? '0 1px 2px rgba(14,26,44,.2), 0 6px 14px -8px rgba(18,41,77,.55)' : 'none',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
    transition: 'all .18s cubic-bezier(.4,0,.2,1)',
  });
  // Apple-tarzı input (açık gri dolgu; odakta beyaz + mavi halka)
  const inpStyle = (err?: boolean): React.CSSProperties => ({
    width: '100%', padding: '13px 42px', borderRadius: 12, fontSize: 15, fontFamily: 'inherit', color: 'var(--text)',
    background: '#F5F5F7', border: `1px solid ${err ? '#FF8080' : 'transparent'}`,
    outline: 'none', boxSizing: 'border-box', transition: 'background .15s, border-color .15s, box-shadow .15s',
  });
  const inpFocus = (e: React.FocusEvent<HTMLInputElement>) => { e.currentTarget.style.background = '#fff'; e.currentTarget.style.borderColor = '#1A335E'; e.currentTarget.style.boxShadow = '0 0 0 4px rgba(26,51,94,.10)'; };
  const inpBlur = (err?: boolean) => (e: React.FocusEvent<HTMLInputElement>) => { e.currentTarget.style.background = '#F5F5F7'; e.currentTarget.style.borderColor = err ? '#FF8080' : 'transparent'; e.currentTarget.style.boxShadow = 'none'; };
  const primaryBtn: React.CSSProperties = {
    width: '100%', padding: '15px 20px', borderRadius: 14, border: 'none',
    background: 'linear-gradient(180deg,#234A80,#1A335E)', color: 'white',
    fontSize: 16, fontWeight: 600, letterSpacing: '-0.2px', fontFamily: 'inherit',
    cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 9,
    boxShadow: '0 8px 20px rgba(26,51,94,.28)', transition: 'transform .1s, box-shadow .15s, opacity .15s',
  };

  return (
    <div style={{
      minHeight: '100vh', paddingTop: 66,
      background: 'radial-gradient(1100px 520px at 50% -8%, #EAF1FD 0%, rgba(234,241,253,0) 62%), linear-gradient(180deg, #F4F6FB 0%, #EBEEF6 100%)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '80px 16px', fontFamily: 'var(--font-system)',
    }}>
      <div style={card}>

        {/* Logo */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 24 }}>
          <LogoMark size={34} />
          <span style={{ fontFamily: 'var(--font-manrope), Manrope, system-ui, sans-serif', fontWeight: 700, fontSize: 23, color: '#12294D', letterSpacing: '-0.035em', lineHeight: 1 }}>hekimhane</span>
        </div>

        {/* --- Hesap oluşturma başarılı --- */}
        {signupDone ? (
          <div style={{ textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
              <IcCheck />
            </div>
            <h2 style={{ fontWeight: 600, fontSize: 22, color: 'var(--text)', marginBottom: 10 }}>
              Hesabınız Oluşturuldu!
            </h2>
            <p style={{ color: 'var(--muted)', fontSize: 14, lineHeight: 1.7, marginBottom: 24 }}>
              <strong style={{ color: 'var(--navy)' }}>{email}</strong> adresine doğrulama bağlantısı gönderdik.
              Lütfen gelen kutunuzu kontrol edin ve bağlantıya tıklayarak hesabınızı onaylayın.
            </p>
            <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 12, padding: '12px 16px', display: 'flex', alignItems: 'flex-start', gap: 10, textAlign: 'left', marginBottom: 20 }}>
              <span style={{ flexShrink: 0, marginTop: 1 }}><IcInfo /></span>
              <p style={{ fontSize: 12, color: '#92400E', lineHeight: 1.6, margin: 0 }}>
                E-posta birkaç dakika sürebilir. Spam/Junk klasörünü de kontrol etmeyi unutmayın.
              </p>
            </div>
            <button onClick={() => { setSignupDone(false); setEmail(''); setPassword(''); setPassword2(''); setMod('password'); }}
              style={{ ...btn, color: 'var(--muted)', fontSize: 13, border: '1px solid var(--border)' }}>
              Giriş sayfasına dön
            </button>
          </div>
        ) :

        /* --- Magic link gönderildi durumu --- */
        magicSent ? (
          <div style={{ textAlign: 'center' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
              <IcCheck />
            </div>
            <h2 style={{ fontWeight: 600, fontSize: 22, color: 'var(--text)', marginBottom: 10 }}>
              E-posta Gönderildi
            </h2>
            <p style={{ color: 'var(--muted)', fontSize: 14, lineHeight: 1.7, marginBottom: 24 }}>
              <strong style={{ color: 'var(--navy)' }}>{email}</strong> adresine giriş bağlantısı gönderdik.
              Gelen kutunuzu kontrol edin ve bağlantıya tıklayın.
            </p>
            <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 12, padding: '12px 16px', display: 'flex', alignItems: 'flex-start', gap: 10, textAlign: 'left', marginBottom: 20 }}>
              <span style={{ flexShrink: 0, marginTop: 1 }}><IcInfo /></span>
              <p style={{ fontSize: 12, color: '#92400E', lineHeight: 1.6, margin: 0 }}>
                E-posta birkaç dakika sürebilir. Spam/Junk klasörünü de kontrol etmeyi unutmayın.
              </p>
            </div>
            <button
              onClick={() => { setMagicSent(false); setEmail(''); }}
              style={{ ...btn, color: 'var(--muted)', fontSize: 13, border: '1px solid var(--border)' }}
            >
              Farklı e-posta dene
            </button>
          </div>
        ) : (
          <>
            <h1 style={{ fontSize: 27, fontWeight: 600, color: 'var(--text)', marginBottom: 8, letterSpacing: '-0.35px' }}>
              {kullaniciTip === 'isletme' ? 'Doktor / İşletme Girişi' : 'Hasta Girişi'}
            </h1>
            <p style={{ color: '#86868B', fontSize: 14.5, marginBottom: 20, lineHeight: 1.5, letterSpacing: '-0.1px' }}>
              {kullaniciTip === 'isletme'
                ? 'İşletmenizi sahiplenin, randevularınızı ve yorumlarınızı yönetin.'
                : 'Randevu taleplerinizi takip edin, yorumlarınızı yönetin.'}
            </p>

            {/* Hata (URL'den gelen) */}
            {urlError && (
              <div style={{ background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: 12, padding: '11px 14px', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20, textAlign: 'left' }}>
                <IcWarning />
                <span style={{ color: '#DC2626', fontSize: 13 }}>Giriş yapılırken bir hata oluştu. Lütfen tekrar deneyin.</span>
              </div>
            )}

            {/* Kullanıcı tipi seçici — hangi girişte olduğu ilk bakışta anlaşılmalı */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 9 }}>
              <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '1px', color: '#8A8A8E', textTransform: 'uppercase' }}>
                Kim olarak giriyorsunuz?
              </span>
              <span style={{ flex: 1, height: 1, background: '#EDEDF0' }} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 18 }}>
              {([
                { key: 'isletme', baslik: 'Doktor / İşletme', alt: 'Panel, randevu, profil' },
                { key: 'hasta', baslik: 'Hasta / Ziyaretçi', alt: 'Randevu ve yorumlar' },
              ] as const).map(t => {
                const aktif = kullaniciTip === t.key;
                return (
                  <button key={t.key} type="button" onClick={() => setKullaniciTip(t.key)}
                    aria-pressed={aktif}
                    style={{
                      position: 'relative', padding: '15px 10px 13px', borderRadius: 15, cursor: 'pointer',
                      fontFamily: 'inherit', textAlign: 'center',
                      border: aktif ? `2px solid ${t.key === 'hasta' ? '#C9A04A' : '#12294D'}` : '1.5px solid #E4E6EC',
                      background: aktif ? (t.key === 'hasta' ? '#FDFAF1' : '#F3F6FB') : '#FBFBFD',
                      boxShadow: aktif ? (t.key === 'hasta' ? '0 6px 18px rgba(184,137,47,.18)' : '0 6px 18px rgba(18,41,77,.16)') : 'none',
                      transition: 'all .16s cubic-bezier(.4,0,.2,1)',
                    }}>
                    {aktif && (
                      <span style={{ position: 'absolute', top: 7, right: 7, width: 17, height: 17, borderRadius: 999, background: t.key === 'hasta' ? '#B8892F' : '#12294D', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                      </span>
                    )}
                    {/* Üst menüdeki açılır listeyle aynı rozet — seçili olmayan soluk */}
                    <span style={{ display: 'flex', justifyContent: 'center', marginBottom: 9 }}>
                      <GirisRozeti tip={t.key} size={46} soluk={!aktif} />
                    </span>
                    <span style={{ display: 'block', fontSize: 13.5, fontWeight: 600, letterSpacing: '-0.2px', color: aktif ? 'var(--navy)' : '#4B5565' }}>
                      {t.baslik}
                    </span>
                    <span style={{ display: 'block', fontSize: 11, marginTop: 3, lineHeight: 1.35, color: aktif ? '#5B7099' : '#98A2B3' }}>
                      {t.alt}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Mod seçici: Giriş Yap / Kayıt Ol — Apple segmented */}
            <div style={{ ...segTrack, marginBottom: 20 }}>
              {([
                { key: 'password', label: 'Giriş Yap' },
                { key: 'signup',   label: 'Kayıt Ol' },
              ] as const).map(m => (
                <button key={m.key} onClick={() => { setMod(m.key); setEmailError(''); setPassword(''); setPassword2(''); setResetSent(false); }}
                  style={segBtn(mod === m.key)}>
                  {m.label}
                </button>
              ))}
            </div>

            {/* Google — istemci kimliği tanımlı değilse düğme hiç gösterilmez */}
            {process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID && mod !== 'reset' && (
              <>
                <button type="button" onClick={handleGoogleGiris} style={{ ...btn, minHeight: 48, fontFamily: 'inherit' }}>
                  <GoogleIcon /> Google ile devam et
                </button>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '16px 0' }}>
                  <span style={{ flex: 1, height: 1, background: '#EDEDF0' }} />
                  <span style={{ fontSize: 12, color: '#6E6E73' }}>veya e-posta ile</span>
                  <span style={{ flex: 1, height: 1, background: '#EDEDF0' }} />
                </div>
              </>
            )}

            {/* Form */}
            {/* Şifre sıfırlama modu — açıklama veya "gönderildi" onayı */}
            {mod === 'reset' && (
              resetSent ? (
                <div style={{ background: '#F0FDF4', border: '1px solid #86EFAC', borderRadius: 12, padding: '13px 15px', display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 18, textAlign: 'left' }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#166534" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: 1 }}><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                  <span style={{ color: '#166534', fontSize: 13, lineHeight: 1.55 }}>
                    Bu adres kayıtlıysa sıfırlama bağlantısı gönderildi. Gelen kutunuzu
                    (ve spam klasörünü) kontrol edin — bağlantı tek kullanımlıktır.
                  </span>
                </div>
              ) : (
                <p style={{ color: '#86868B', fontSize: 13.5, lineHeight: 1.6, margin: '0 0 18px', textAlign: 'left' }}>
                  E-posta adresinizi girin; kayıtlıysa size yeni şifre belirlemeniz
                  için tek kullanımlık bir bağlantı gönderelim.
                </p>
              )
            )}

            <form onSubmit={mod === 'magic' ? handleMagicLink : mod === 'signup' ? handleSignup : mod === 'reset' ? handleReset : handlePasswordGiris} style={{ textAlign: 'left' }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#48484A', marginBottom: 8, letterSpacing: '-0.1px' }}>
                E-posta Adresi
              </label>
              <div style={{ position: 'relative', marginBottom: 12 }}>
                <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF', display: 'flex', pointerEvents: 'none' }}>
                  <IcMail />
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={e => { setEmail(e.target.value); setEmailError(''); }}
                  placeholder="ornek@email.com"
                  style={inpStyle(!!emailError)}
                  onFocus={inpFocus}
                  onBlur={inpBlur(!!emailError)}
                />
              </div>

              {/* Şifre alanı — password veya signup modunda */}
              {(mod === 'password' || mod === 'signup') && (
                <>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#48484A', marginBottom: 8, letterSpacing: '-0.1px' }}>
                    Şifre {mod === 'signup' && <span style={{ color: '#9CA3AF', fontWeight: 400 }}>(en az 6 karakter)</span>}
                  </label>
                  <div style={{ position: 'relative', marginBottom: 12 }}>
                    <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF', display: 'flex', pointerEvents: 'none' }}>
                      <IcLock />
                    </span>
                    <input
                      type={showPw ? 'text' : 'password'}
                      value={password}
                      onChange={e => { setPassword(e.target.value); setEmailError(''); }}
                      placeholder="••••••••"
                      style={inpStyle(!!emailError)}
                      onFocus={inpFocus}
                      onBlur={inpBlur(!!emailError)}
                    />
                    <button type="button" onClick={() => setShowPw(!showPw)}
                      style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', padding: 0, display: 'flex' }}>
                      <EyeIcon open={showPw} />
                    </button>
                  </div>
                  {mod === 'password' && (
                    <div style={{ textAlign: 'right', marginTop: -4, marginBottom: 12 }}>
                      <button type="button"
                        onClick={() => { setMod('reset'); setEmailError(''); setPassword(''); setResetSent(false); }}
                        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 12.5, fontWeight: 600, color: '#1A335E', fontFamily: 'inherit' }}>
                        Şifremi unuttum
                      </button>
                    </div>
                  )}
                </>
              )}

              {/* Şifre tekrar — yalnızca signup modunda */}
              {mod === 'signup' && (
                <>
                  <label style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#48484A', marginBottom: 8, letterSpacing: '-0.1px' }}>
                    Şifre Tekrar
                  </label>
                  <div style={{ position: 'relative', marginBottom: 12 }}>
                    <span style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#9CA3AF', display: 'flex', pointerEvents: 'none' }}>
                      <IcLock />
                    </span>
                    <input
                      type={showPw2 ? 'text' : 'password'}
                      value={password2}
                      onChange={e => { setPassword2(e.target.value); setEmailError(''); }}
                      placeholder="••••••••"
                      style={inpStyle(!!(emailError && password2 && password !== password2))}
                      onFocus={inpFocus}
                      onBlur={inpBlur(!!(emailError && password2 && password !== password2))}
                    />
                    <button type="button" onClick={() => setShowPw2(!showPw2)}
                      style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', padding: 0, display: 'flex' }}>
                      <EyeIcon open={showPw2} />
                    </button>
                  </div>
                </>
              )}

              {emailError && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                  <IcWarning />
                  <span style={{ fontSize: 12, color: '#DC2626' }}>{emailError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={sending}
                style={{ ...primaryBtn, cursor: sending ? 'not-allowed' : 'pointer', opacity: sending ? 0.65 : 1, marginTop: 4 }}
                onMouseDown={e => { if (!sending) e.currentTarget.style.transform = 'scale(.98)'; }}
                onMouseUp={e => (e.currentTarget.style.transform = 'scale(1)')}
                onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
              >
                {sending ? (
                  <>
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ animation: 'spin 1s linear infinite' }}>
                      <circle cx="8" cy="8" r="6" stroke="rgba(255,255,255,.3)" strokeWidth="2"/>
                      <path d="M8 2a6 6 0 0 1 6 6" stroke="white" strokeWidth="2" strokeLinecap="round"/>
                    </svg>
                    {mod === 'magic' || mod === 'reset' ? 'Gönderiliyor...' : mod === 'signup' ? 'Hesap oluşturuluyor...' : 'Giriş yapılıyor...'}
                  </>
                ) : mod === 'reset' ? (
                  <>
                    <IcMail />
                    Sıfırlama Bağlantısı Gönder
                  </>
                ) : mod === 'magic' ? (
                  <>
                    <IcMail />
                    Giriş Bağlantısı Gönder
                  </>
                ) : mod === 'signup' ? (
                  <>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/></svg>
                    Hesap Oluştur
                  </>
                ) : (
                  <>
                    <IcLock />
                    Giriş Yap
                  </>
                )}
              </button>
            </form>

            {mod === 'reset' && (
              <button type="button"
                onClick={() => { setMod('password'); setEmailError(''); setResetSent(false); }}
                style={{ background: 'none', border: 'none', padding: 0, marginTop: 16, cursor: 'pointer', fontSize: 13, fontWeight: 600, color: '#1A335E', fontFamily: 'inherit' }}>
                ← Girişe geri dön
              </button>
            )}

            <p style={{ fontSize: 11, color: 'var(--muted)', marginTop: 20, lineHeight: 1.7 }}>
              Devam ederek{' '}
              <a href="/gizlilik" style={{ color: 'var(--navy)' }}>Gizlilik Politikası</a>{'\''}nı ve{' '}
              <a href="/kullanim" style={{ color: 'var(--navy)' }}>Kullanım Koşulları</a>{'\''}nı
              kabul etmiş olursunuz.
            </p>
          </>
        )}
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

export default function GirisPage() {
  return (
    <Suspense fallback={null}>
      <GirisContent />
    </Suspense>
  );
}

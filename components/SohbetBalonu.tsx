'use client';

// Ozvelo sohbet balonu (site sahibinin kendi destek aracı). Yönetim ekranlarında,
// gömülü randevu modülünde ve kart önizlemesinde yüklenmez.
import { useEffect } from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';

const GIZLI = ['/admin', '/panel', '/embed', '/giris', '/hesap-aktivasyon', '/sifre-yenile'];

/** Balonun kutusu: gövdeye doğrudan eklenir, kimliği yoktur; gölge kökü + sabit z-index ile tanınır. */
const balonlar = () => Array.from(document.body.children)
  .filter((e): e is HTMLElement => e instanceof HTMLElement && !!e.shadowRoot && e.style.zIndex === '2147483000');

export default function SohbetBalonu() {
  const yol = usePathname() || '/';
  const gizli = GIZLI.some(p => yol === p || yol.startsWith(p + '/'));

  // Siteden panele sayfa yenilenmeden geçilince balon ekranda kalıyordu: burada gizlenir,
  // siteye dönünce geri gelir. Balon kendini yeniden çizebildiği için gövde izlenir.
  useEffect(() => {
    if (!gizli) return;
    const gizle = () => balonlar().forEach(e => { e.style.display = 'none'; });
    gizle();
    const izleyici = new MutationObserver(gizle);
    izleyici.observe(document.body, { childList: true });
    return () => { izleyici.disconnect(); balonlar().forEach(e => { e.style.display = ''; }); };
  }, [gizli]);

  if (gizli) return null;
  return <Script src="https://ozvelo.com/widget.js?k=6260b3249dec6f9aee5669ea" strategy="lazyOnload" />;
}

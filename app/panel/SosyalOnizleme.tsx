'use client';
import { sosyalLink, kisaAdres, SOSYAL_AD, type SosyalPlatform } from '@/lib/sosyal-link';

/** Sosyal medya kutusunun altı: linkin gideceği adres (tıklayıp denenir) ya da uyarı. */
export default function SosyalOnizleme({ platform, deger, tur }: { platform: SosyalPlatform; deger: string; tur?: string | null }) {
  if (!deger.trim()) return null;
  const url = sosyalLink(platform, deger, tur);
  if (!url) {
    return (
      <p role="alert" style={{ margin: '6px 0 0', fontSize: 12, lineHeight: 1.5, color: '#B42318' }}>
        Bu bir {SOSYAL_AD[platform]} adresi gibi görünmüyor. Yalnızca hesap adınızı ya da {platform}.com ile başlayan adresi yazın.
      </p>
    );
  }
  return (
    <p style={{ margin: '6px 0 0', fontSize: 12, lineHeight: 1.5, color: '#586273', overflowWrap: 'anywhere' }}>
      Şuraya gidecek:{' '}
      <a href={url} target="_blank" rel="noopener noreferrer" style={{ color: '#1B3A69', fontWeight: 600, textDecoration: 'underline' }}>{kisaAdres(url)}</a>
      {' '}· Tıklayıp deneyin
    </p>
  );
}

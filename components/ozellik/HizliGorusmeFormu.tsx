'use client';

// /ucretsiz-gorusme — sayfanın en üstündeki iki alanlı form: işletme adı + telefon → "Sizi arayalım".
// Ayrıntı telefonda konuşulur; e-posta, branş, konu sorulmaz. /api/booking-bekleme'ye `hizli: true` ile gider.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import HkIcon from '@/components/HkIcon';
import { telefonRakam } from '@/lib/booking';

export default function HizliGorusmeFormu() {
  const baslangic = useRef(0);
  useEffect(() => { baslangic.current = Date.now(); }, []);
  const [kurum, setKurum] = useState('');
  const [tel, setTel] = useState('');
  const [website, setWebsite] = useState('');
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [hata, setHata] = useState('');
  const [tamam, setTamam] = useState(false);

  async function gonder(e: React.FormEvent) {
    e.preventDefault();
    setHata('');
    if (kurum.trim().length < 2) { setHata('İşletmenizin adını yazın.'); return; }
    if (!telefonRakam(tel)) { setHata('Telefon numaranızı alan koduyla yazın. Örneğin 0532 123 45 67.'); return; }
    setGonderiliyor(true);
    try {
      const r = await fetch('/api/booking-bekleme', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hizli: true, urun: 'danismanlik', kurum_adi: kurum, tel, website, izin: true, t: baslangic.current }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'Talebiniz alınamadı. Lütfen tekrar deneyin.');
      setTamam(true);
    } catch (err) {
      setHata(err instanceof TypeError ? 'Bağlantı kurulamadı. Lütfen tekrar deneyin.' : (err as Error).message);
    } finally {
      setGonderiliyor(false);
    }
  }

  return (
    <div id="basvuru" className="oz-hizli">
      <span id="demo" className="oz-capa" aria-hidden="true" />
      {tamam ? (
        <div className="oz-form oz-form--tamam" role="status">
          <span className="oz-tamam-ikon"><HkIcon name="success" size={34} /></span>
          <h2>Talebinizi aldık</h2>
          <p><strong>{tel}</strong> numaralı telefonunuzu arayacağız. Ayrıntılı bilgiyi telefonda vereceğiz.</p>
          <button type="button" className="oz-hizli__duzelt" onClick={() => setTamam(false)}>Numarayı düzelt</button>
        </div>
      ) : (
        <form className="oz-form" onSubmit={gonder} noValidate>
          <h2 className="oz-form__baslik">Sizi arayalım</h2>
          <p className="oz-form__aciklama">Ayrıntılı bilgiyi telefonda verelim.</p>
          <div className="oz-hizli__alanlar">
            <label className="oz-alan">
              <span>İşletme adı</span>
              <input required autoComplete="organization" placeholder="Klinik ya da muayenehane adı" value={kurum} onChange={e => setKurum(e.target.value)} maxLength={160} />
            </label>
            <label className="oz-alan">
              <span>Telefon numarası</span>
              <input required type="tel" autoComplete="tel" inputMode="tel" placeholder="05xx xxx xx xx" value={tel} onChange={e => setTel(e.target.value)} maxLength={30} />
            </label>
            {/* Bot tuzağı — insanlar görmez */}
            <label className="oz-tuzak" aria-hidden="true">
              Web sitesi<input tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} />
            </label>
          </div>
          {hata && <p className="oz-hata" role="alert">{hata}</p>}
          <button type="submit" className="oz-gonder hk-cta-isik" disabled={gonderiliyor}>
            {gonderiliyor ? 'Gönderiliyor…' : 'Beni arayın'}
          </button>
          <p className="oz-form__alt">
            Ücretsizdir, yükümlülüğü yoktur. Göndererek bu görüşme için aranmayı istemiş olursunuz. <Link href="/kvkk" target="_blank">KVKK Aydınlatma Metni</Link>
          </p>
        </form>
      )}
    </div>
  );
}

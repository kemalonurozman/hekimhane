// ================================================================
// HEKİMHANE — TypeScript Tipleri
// ================================================================

export type Database = {
  public: {
    Tables: {
      klinikler:        { Row: Klinik;       Insert: Partial<Klinik>;       Update: Partial<Klinik> };
      hastaneler:       { Row: Hastane;      Insert: Partial<Hastane>;      Update: Partial<Hastane> };
      doktorlar:        { Row: Doktor;       Insert: Partial<Doktor>;       Update: Partial<Doktor> };
      eczaneler:        { Row: Eczane;       Insert: Partial<Eczane>;       Update: Partial<Eczane> };
      yorumlar:         { Row: Yorum;        Insert: Partial<Yorum>;        Update: Partial<Yorum> };
      blog_posts:       { Row: BlogPost;     Insert: Partial<BlogPost>;     Update: Partial<BlogPost> };
      cekim_talepleri:  { Row: CekimTalebi;    Insert: Partial<CekimTalebi>;    Update: Partial<CekimTalebi> };
      email_aboneleri:  { Row: EmailAbone;    Insert: Partial<EmailAbone>;    Update: Partial<EmailAbone> };
    };
  };
};

export interface Klinik {
  id: string;
  name: string;
  type: string | null;
  kurum: string | null; // 'ozel' | 'devlet' | 'universite'
  il: string | null;
  ilce: string | null;
  adres: string | null;
  lat: number;
  lng: number;
  tel: string | null;
  whatsapp: string | null;
  website: string | null;
  website2?: string | null;   // ikinci bağlantı (ör. kurum randevu sayfası) — Pro
  maps_url: string | null;
  specs: string[] | null;
  rat: number;
  rev: number;
  online: boolean;
  acil: boolean;
  claimed: boolean;
  slug: string | null;
  logo: string | null;
  cover: string | null;
  photos: string[] | null;
  photo360: string | null;
  tour360url: string | null;
  video_url: string | null;
  instagram_url: string | null;
  facebook_url: string | null;
  linkedin_url: string | null;
  calisma_saatleri: string | null;
  acik_24_saat: boolean;
  premium: boolean;
  created_at: string;
  updated_at: string;
}

export interface Hastane {
  id: string;
  name: string;
  type: string | null;
  il: string | null;
  ilce: string | null;
  adres: string | null;
  lat: number;
  lng: number;
  tel: string | null;
  whatsapp: string | null;
  website: string | null;
  website2?: string | null;   // ikinci bağlantı (ör. kurum randevu sayfası) — Pro
  maps_url: string | null;
  specs: string[] | null;
  rat: number;
  rev: number;
  docs: number;
  beds: number;
  founded: number | null;
  claimed: boolean;
  slug: string | null;
  logo: string | null;
  cover: string | null;
  photos: string[] | null;
  photo360: string | null;
  tour360url: string | null;
  video_url: string | null;
  instagram_url: string | null;
  facebook_url: string | null;
  linkedin_url: string | null;
  calisma_saatleri: string | null;
  acik_24_saat: boolean;
  premium: boolean;
  created_at: string;
  updated_at: string;
}

export interface Doktor {
  id: string;
  ad: string;
  soyad: string;
  spec: string | null;
  il: string | null;
  ilce: string | null;
  clinic_name: string | null;
  /** Çalıştığı kurumun türü ve kimliği (lib/kurum.ts). Migration öncesi alan yoktur. */
  kurum_tipi?: string | null;
  kurum_id?: string | null;
  rat: number;
  rev: number;
  fee: number;
  premium: boolean;
  online: boolean;
  /** İçe aktarılan kaynaktaki "Onaylı" bilgisi — sahiplik DEĞİL (bkz. lib/sahiplik.ts). */
  verified: boolean;
  /** Sahiplik önbelleği (add_eczaneler_updated_at_doktorlar_claimed.sql); kolon yoksa undefined. */
  claimed?: boolean | null;
  tel: string | null;
  email: string | null;
  contact_hidden: boolean | null;
  whatsapp: string | null;
  tags: string[] | null;
  exp: number;
  lat: number;
  lng: number;
  slug: string | null;
  photo: string | null;
  unvan: string | null;
  bio: string | null;
  okul: string | null;
  uzmanlik_kurum: string | null;
  deneyim_baslangic: number | null;
  deneyimler: { kurum: string; baslangic: string; bitis: string }[] | null;
  sertifikalar: { ad: string; url: string }[] | null;
  sigorta: string[] | null;
  conditions: string[] | null;
  photos: string[] | null;
  photo360: string | null;
  tour360url: string | null;
  video_url: string | null;
  website?: string | null;    // Pro — migration: 2026-10-25_web_baglantilari.sql
  website2?: string | null;   // Pro — ikinci bağlantı (ör. kurumun randevu sayfası)
  instagram_url: string | null;
  facebook_url: string | null;
  linkedin_url: string | null;
  calisma_saatleri: string | null;
  acik_24_saat: boolean;
  created_at: string;
  updated_at: string;
}

export interface Eczane {
  id: string;
  name: string;
  pharmacist: string | null;
  il: string | null;
  ilce: string | null;
  address: string | null;
  tel: string | null;
  whatsapp: string | null;
  nobetci: boolean;
  nobetci_bilgi: string | null;
  chamber: string | null;
  slug: string | null;
  lat: number;
  lng: number;
  rat: number;
  rev: number;
  claimed: boolean;
  photos: string[] | null;
  photo360: string | null;
  tour360url: string | null;
  video_url: string | null;
  instagram_url: string | null;
  facebook_url: string | null;
  linkedin_url: string | null;
  calisma_saatleri: string | null;
  acik_24_saat: boolean;
  premium: boolean;
  created_at: string;
}

export interface Yorum {
  id: string;
  entity_type: string;
  entity_id: string;
  author: string;
  rating: number;
  text: string | null;
  date: string | null;
  helpful: number;
  verified: boolean;
  created_at: string;
  reply_text: string | null;
  reply_at: string | null;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  content: string | null;
  category: string | null;
  tags: string[] | null;
  author: string;
  cover_image: string | null;
  published: boolean;
  views: number;
  created_at: string;
  updated_at: string;
}

// ================================================================
// Filter tipleri
// ================================================================
export interface KlinikFilters {
  il?: string;
  ilce?: string;
  uzmanlik?: string;
  tip?: string;
  kurum?: string;
  minRat?: number;
  dil?: string;
  q?: string;
  page?: number;
  limit?: number;
}

export interface HastaneFilters {
  il?: string;
  ilce?: string;
  tip?: string;
  minRat?: number;
  q?: string;
  page?: number;
  limit?: number;
}

export interface EmailAbone {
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

export interface CekimTalebi {
  id: string;
  isletme_adi: string;
  isletme_turu: string | null;
  entity_id: string | null;
  il: string | null;
  ilce: string | null;
  ad_soyad: string;
  tel: string;
  email: string | null;
  notlar: string | null;
  durum: string;
  created_at: string;
}

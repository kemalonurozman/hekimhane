-- ============================================================================
-- Hekim ↔ kurum bağı (2026-11-27)
--
-- Sorun: hekimin çalıştığı yer yalnız serbest metindi (doktorlar.clinic_name) ve
-- hastane/klinik kadrosu bu metnin kurum adıyla BİREBİR aynı olmasıyla kuruluyordu.
-- Adı biraz farklı yazan hekim kadrodan düşüyor (Koru vakası), kayıtlı bir kurumun
-- adını aynen yazan herkes onaysız o kadroya giriyordu.
--
-- Yeni model: doktorlar.kurum_tipi ('hastane'|'klinik') + doktorlar.kurum_id.
-- Kadro kimliğe bakar. Hekim kurumu panelde listeden seçer; listede yoksa
-- kurum_talepleri'ne talep düşer, yönetici eşleştirir / oluşturur / reddeder.
--
-- Supabase SQL Editor'da bir kez çalıştırın. Yeniden çalıştırmak güvenlidir.
-- Sonundaki iki SELECT: kaç hekim bağlandı + elle bakılması gerekenler.
-- ============================================================================

-- 1) Kolonlar
alter table doktorlar add column if not exists kurum_tipi text;
alter table doktorlar add column if not exists kurum_id   text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'doktorlar_kurum_tipi_chk') then
    alter table doktorlar add constraint doktorlar_kurum_tipi_chk check (kurum_tipi in ('hastane','klinik'));
  end if;
end $$;
create index if not exists doktorlar_kurum_idx on doktorlar (kurum_tipi, kurum_id);

-- 2) Kurum talepleri (yalnız service-role: RLS açık, politika yok)
create table if not exists kurum_talepleri (
  id          uuid primary key default gen_random_uuid(),
  doktor_id   text not null,
  ad          text not null,            -- hekimin yazdığı kurum adı
  il          text,
  ilce        text,
  web         text,
  talep_eden  text,                     -- panel kullanıcısının e-postası
  durum       text not null default 'bekliyor'
              check (durum in ('bekliyor','eslesti','olusturuldu','reddedildi')),
  sonuc_tipi  text,                     -- eşleşen / oluşturulan kurum
  sonuc_id    text,
  admin_notu  text,
  created_at  timestamptz not null default now(),
  karar_at    timestamptz
);
alter table kurum_talepleri enable row level security;
create index if not exists kurum_talepleri_durum_idx  on kurum_talepleri (durum, created_at desc);
create index if not exists kurum_talepleri_doktor_idx on kurum_talepleri (doktor_id);

-- 3) Var olan hekimleri bağla — bugünkü kadroyla aynı sonuç (ad birebir).
--    Belirsiz ad (aynı ad birden çok kurumda) → yalnız aynı ilde tek kurum varsa bağlanır.
--    Hiç bağlanamayanlar aşağıdaki teşhis listesinde çıkar.

-- 3a) Ad tüm hastanelerde tek ve hiçbir klinikte yok
update doktorlar d set kurum_tipi = 'hastane', kurum_id = h.id
from hastaneler h
where d.kurum_id is null and d.clinic_name is not null and h.name = d.clinic_name
  and (select count(*) from hastaneler x where x.name = d.clinic_name) = 1
  and not exists (select 1 from klinikler k where k.name = d.clinic_name);

-- 3b) Ad tüm kliniklerde tek ve hiçbir hastanede yok
update doktorlar d set kurum_tipi = 'klinik', kurum_id = k.id
from klinikler k
where d.kurum_id is null and d.clinic_name is not null and k.name = d.clinic_name
  and (select count(*) from klinikler x where x.name = d.clinic_name) = 1
  and not exists (select 1 from hastaneler h where h.name = d.clinic_name);

-- 3c) Belirsiz ad: hekimin ilinde tek hastane, o ilde aynı adlı klinik yok
update doktorlar d set kurum_tipi = 'hastane', kurum_id = h.id
from hastaneler h
where d.kurum_id is null and d.clinic_name is not null and h.name = d.clinic_name and h.il = d.il
  and (select count(*) from hastaneler x where x.name = d.clinic_name and x.il = d.il) = 1
  and not exists (select 1 from klinikler k where k.name = d.clinic_name and k.il = d.il);

-- 3d) Belirsiz ad: hekimin ilinde tek klinik, o ilde aynı adlı hastane yok
update doktorlar d set kurum_tipi = 'klinik', kurum_id = k.id
from klinikler k
where d.kurum_id is null and d.clinic_name is not null and k.name = d.clinic_name and k.il = d.il
  and (select count(*) from klinikler x where x.name = d.clinic_name and x.il = d.il) = 1
  and not exists (select 1 from hastaneler h where h.name = d.clinic_name and h.il = d.il);

notify pgrst, 'reload schema';

-- 4) Sonuç
select kurum_tipi, count(*) as hekim from doktorlar group by kurum_tipi order by 1;

-- 5) Elle bakılacaklar: adı bir kurumla birebir aynı ama bağlanamamış hekimler
--    (aynı ad birden çok kurumda ve il ayırt etmiyor). Yönetici → Doktorlar →
--    Düzenle'den kurum adını yazınca tek eşleşme varsa bağlanır.
select d.id, d.ad, d.soyad, d.il, d.clinic_name
from doktorlar d
where d.kurum_id is null and d.clinic_name is not null
  and (exists (select 1 from hastaneler h where h.name = d.clinic_name)
       or exists (select 1 from klinikler k where k.name = d.clinic_name))
order by d.clinic_name, d.soyad;

-- ============================================================================
-- Koru hastanelerinin mükerrer kayıtlarını birleştir (2026-11-27)
--
-- ÖNCE supabase/migrations/2026-11-27_hekim_kurum_bagi.sql çalışmış olmalı.
--
-- Aynı adreste iki kayıt vardı:
--   h7   "Özel Koru Hastanesi"         (Çankaya)  ← asıl, 75 hekim
--   h792 "Koru Ankara Hastanesi"       (Çankaya)  ← mükerrer; Osman Alper Arslan (d463) panelde
--                                                   bu adı yazınca kadrodan buraya düşmüştü
--   h196 "Özel Koru Sincan Hastanesi"  (Sincan)   ← asıl, 25 hekim
--   h793 "Koru Sincan Hastanesi"       (Sincan)   ← mükerrer, hekimsiz
--
-- Mükerrere bağlı hekimler asıl kayda taşınır; mükerrer kayıt yalnız ona bağlı yorum,
-- sahiplenme, randevu ya da HekimKart yoksa silinir (varsa NOTICE verir, silmez).
-- Eski adresler next.config.js'te asıl kayda 308 ile yönlenir. Yeniden çalıştırmak güvenli.
-- ============================================================================

do $$
declare
  cift record;
  ad_asil text;
  bagli int;
begin
  for cift in select * from (values ('h792','h7'), ('h793','h196')) as v(mukerrer, asil) loop
    select name into ad_asil from hastaneler where id = cift.asil;
    if ad_asil is null then
      raise notice 'Asıl kayıt % yok, atlandı', cift.asil;
      continue;
    end if;

    -- 1) Hekimleri asıl kayda taşı (kimlikle ya da eski adla bağlı olanlar)
    update doktorlar set kurum_tipi = 'hastane', kurum_id = cift.asil, clinic_name = ad_asil
    where (kurum_tipi = 'hastane' and kurum_id = cift.mukerrer)
       or (kurum_id is null and clinic_name = (select name from hastaneler where id = cift.mukerrer));
    get diagnostics bagli = row_count;
    raise notice '% → %: % hekim taşındı', cift.mukerrer, cift.asil, bagli;

    -- 2) Mükerrer kaydı yalnız başka bir şeye bağlı değilse sil
    if exists (select 1 from yorumlar where entity_type = 'hastane' and entity_id = cift.mukerrer)
       or exists (select 1 from claim_requests where entity_id = cift.mukerrer)
       or exists (select 1 from randevu_talepleri where entity_id = cift.mukerrer)
       or exists (select 1 from hekimkartlar where entity_id = cift.mukerrer) then
      raise notice '% silinmedi: yorum / sahiplenme / randevu / HekimKart kaydı var — elle bakın', cift.mukerrer;
    else
      delete from hastaneler where id = cift.mukerrer;
      raise notice '% silindi', cift.mukerrer;
    end if;
  end loop;
end $$;

-- İSTEĞE BAĞLI: hastanenin bugünkü adı "Koru Ankara Hastanesi" ise asıl kaydı yeniden adlandırın
-- (adres/slug değişmez; bağlı hekimlerin görünen adı da birlikte güncellenir). Kullanmak için
-- aşağıdaki iki satırın başındaki "--" işaretini kaldırın.
-- update hastaneler set name = 'Koru Ankara Hastanesi' where id = 'h7';
-- update doktorlar  set clinic_name = 'Koru Ankara Hastanesi' where kurum_tipi = 'hastane' and kurum_id = 'h7';

-- Kontrol
select h.id, h.name, count(d.id) as hekim
from hastaneler h left join doktorlar d on d.kurum_tipi = 'hastane' and d.kurum_id = h.id
where h.id in ('h7','h792','h196','h793')
group by h.id, h.name order by h.id;

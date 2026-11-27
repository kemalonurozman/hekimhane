-- ============================================================================
-- Niğde "DİŞHEKİMİ ÇETİN BENDER" mükerrer profilini birleştir (2026-11-27)
--
-- Aynı kişinin iki "yeni işletme" başvurusu iki ayrı admin onayıyla iki profil açtı:
--   k1795444072179  …/nigde-merkez-dishekimi-cetin-bender    (23.11.2026 17:27, adresli)  ← ASIL
--   k1795529715918  …/nigde-merkez-dishekimi-cetin-bender-2  (24.11.2026 17:15, adressiz) ← MÜKERRER
-- İkisi de sahipli ve ilk kullanıcı Pro'su almış (kontenjandan 2 yer).
--
-- Ne yapar:
--   1) Sahiplik: mükerrerdeki onaylı/bekleyen başvurular asıla taşınır; aynı e-postanın
--      asılda zaten aynı durumda satırı varsa mükerrerdeki kopya silinir.
--   2) İlk kullanıcı Pro'su: asılda kayıt varsa mükerrerin kaydı silinir (kontenjana 1 yer döner),
--      yoksa asıla taşınır.
--   3) entity_id taşıyan diğer tüm tablolar (yorum, randevu, hasta, HekimKart, Ozvelo…) asıla
--      taşınır. Bir tabloda çakışma olursa o tablo atlanır, NOTICE verilir ve mükerrer SİLİNMEZ.
--   4) Hiçbir şey kalmadıysa mükerrer klinik satırı silinir.
-- Eski adres next.config.js'te asıl profile 308 ile yönlenir. Yeniden çalıştırmak güvenli.
--
-- ÖNCE aşağıdaki "Teşhis" sorgusunu çalıştırıp başka çift olup olmadığına bakabilirsiniz.
-- ============================================================================

do $$
declare
  asil     constant text := 'k1795444072179';
  mukerrer constant text := 'k1795529715918';
  t record;
  n int;
  engel boolean := false;
begin
  if not exists (select 1 from klinikler where id = asil) then
    raise notice 'Asıl kayıt % yok — hiçbir şey yapılmadı', asil; return;
  end if;
  if not exists (select 1 from klinikler where id = mukerrer) then
    raise notice 'Mükerrer % zaten yok — yapılacak bir şey yok', mukerrer; return;
  end if;

  -- 1) Sahiplik başvuruları
  delete from claim_requests m
  where m.entity_id = mukerrer
    and exists (select 1 from claim_requests a
                where a.entity_id = asil and a.status = m.status and lower(a.email) = lower(m.email));
  get diagnostics n = row_count; raise notice 'claim_requests: % kopya silindi', n;
  update claim_requests set entity_id = asil, entity_type = 'klinik' where entity_id = mukerrer;
  get diagnostics n = row_count; raise notice 'claim_requests: % satır asıla taşındı', n;

  -- 2) İlk kullanıcı Pro'su (entity başına tek kayıt)
  if to_regclass('public.erken_uye_pro') is not null then
    if exists (select 1 from erken_uye_pro where entity_id = asil) then
      delete from erken_uye_pro where entity_id = mukerrer;
      get diagnostics n = row_count; raise notice 'erken_uye_pro: mükerrerin % kaydı silindi (kontenjana döner)', n;
    else
      update erken_uye_pro set entity_id = asil where entity_id = mukerrer;
    end if;
  end if;

  -- 3) entity_id taşıyan diğer tablolar
  for t in
    select c.table_name from information_schema.columns c
    join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name and tb.table_type = 'BASE TABLE'
    where c.table_schema = 'public' and c.column_name = 'entity_id'
      and c.table_name not in ('claim_requests', 'erken_uye_pro')
  loop
    begin
      execute format('update %I set entity_id = $1 where entity_id = $2', t.table_name) using asil, mukerrer;
      get diagnostics n = row_count;
      if n > 0 then raise notice '%: % satır asıla taşındı', t.table_name, n; end if;
    exception when unique_violation then
      engel := true;
      raise notice '% atlandı: asılda çakışan kayıt var — elle bakın (mükerrer silinmeyecek)', t.table_name;
    end;
  end loop;

  -- 4) Mükerrer klinik satırı
  if engel then
    raise notice '% silinmedi: yukarıdaki çakışmayı çözüp yeniden çalıştırın', mukerrer;
  else
    update klinikler set claimed = true, premium = true where id = asil;
    delete from klinikler where id = mukerrer;
    raise notice '% silindi, % kaldı', mukerrer, asil;
  end if;
end $$;

-- Kontrol
select id, name, il, ilce, slug, claimed, premium from klinikler
where id in ('k1795444072179', 'k1795529715918');
select id, entity_id, email, status, created_at from claim_requests
where entity_id in ('k1795444072179', 'k1795529715918') order by created_at;

-- ----------------------------------------------------------------------------
-- Teşhis (yalnız okuma): "yeni işletme" onayıyla açılmış kayıtlardan (kimlik: harf + 13 haneli
-- zaman damgası) adı ve ili aynı olan başka bir kayıt var mı? Her satır bir olası çift.
-- ----------------------------------------------------------------------------
with hepsi as (
  select 'klinik' tur, id, name ad, il, slug, claimed from klinikler
  union all select 'hastane', id, name, il, slug, claimed from hastaneler
  union all select 'eczane', id, name, il, slug, claimed from eczaneler
  union all select 'doktor', id, trim(coalesce(ad,'') || ' ' || coalesce(soyad,'')), il, slug, null from doktorlar
), anahtar as (
  select *, regexp_replace(lower(translate(ad, 'İIıŞşĞğÜüÖöÇç', 'iiissgguuoocc')),
           '(dishekimi|dis hekimi|\mdt\.?|\mdr\.?|\muzm\.?|klinigi|poliklinigi|eczanesi|[^a-z0-9]+)', '', 'g') k
  from hepsi
)
select y.tur, y.id yeni_id, y.ad yeni_ad, y.slug yeni_slug, e.tur esi_tur, e.id esi_id, e.ad esi_ad, e.slug esi_slug, y.il
from anahtar y
join anahtar e on e.k = y.k and e.k <> '' and coalesce(e.il,'') = coalesce(y.il,'') and e.id <> y.id
where y.id ~ '^[khde]1[0-9]{12}$'
  and (e.id !~ '^[khde]1[0-9]{12}$' or e.id < y.id)   -- iki yeni kayıt çiftini bir kez listele
order by y.il, y.ad;

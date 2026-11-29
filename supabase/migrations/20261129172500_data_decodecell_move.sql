-- 2026-11-29 디코드셀 이전: 가산디지털1로 128, STX V타워 1106호 (준희님 확인)
update public.companies
   set location = '서울특별시 금천구 가산디지털1로 128, STX V타워 1106호',
       site_building = 'STX V타워', lat = 37.4772556, lng = 126.883671, geo_approx = false
 where name = '주식회사 디코드셀' and status = 'active';

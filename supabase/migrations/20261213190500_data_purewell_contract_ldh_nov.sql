-- 2026-12-13 준희님 확인
-- 1) 퓨어웰니스 계약금 240,000 (실제 청구액과 맞춤), 10월분부터 재무 반영
update public.contracts set monthly_amount = 240000 where id = 'e2e1e12f-6e6c-428f-8340-0492f2c2fe30';
update public.company_financials set contract_amount = 240000
 where company_id = (select company_id from public.contracts where id = 'e2e1e12f-6e6c-428f-8340-0492f2c2fe30')
   and month >= '2026-10';
-- 2) 이돈혁 11월분도 니즈커머스 220,000 · 태라건축 198,000 으로 정정 (차액은 준희님이 별도 지급)
update public.company_workers set pay_amount = 220000 where id = '8ea10b7e-5fed-4807-b1cb-d28c72103c99';
update public.company_workers set pay_amount = 198000 where id = '132d6cef-622a-4320-a654-6290b47953bc';

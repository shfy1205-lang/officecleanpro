-- 2026-11-29 뉴로다임 11/27 입금 110,000은 8월분 (준희님 정정) → 10월 반영 되돌리고 8월로
update public.billing_records set paid_amount = 0, paid_at = null, status = 'billed'
 where id = 'cfabf03e-da3a-4541-9e17-f656edb5c4a8' and paid_at = '2026-11-27';   -- 10월
update public.billing_records set paid_amount = 110000, paid_at = '2026-11-27', status = 'paid'
 where id = 'ec6f44c9-a355-4b1f-b29a-e578d2736317' and coalesce(paid_amount,0) = 0; -- 8월 (청구 121,000)
-- 퓨어웰니스 12월: 자동작업이 198,000으로 되돌려 놓았던 것 → 240,000 (잠금 유지)
update public.billing_records set billed_amount = 240000
 where company_id = (select company_id from public.billing_records where id = '6470452d-6f32-42dc-b966-1db877264f0c')
   and month = '2026-12' and coalesce(paid_amount,0) = 0;

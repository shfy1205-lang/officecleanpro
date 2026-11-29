-- 2026-11-29 옴니로지스틱스 11/25 입금 242,000은 9월분 (준희님 정정) → 10월 반영 되돌리고 9월로
update public.billing_records set paid_amount = 0, paid_at = null, status = 'billed'
 where id = '3e922300-4339-43ca-87f0-750f0fe9c082' and paid_at = '2026-11-25';   -- 10월
update public.billing_records set paid_amount = 242000, paid_at = '2026-11-25', status = 'paid'
 where id = 'c48e6060-bf2b-4c28-96f8-aef1f3284189' and coalesce(paid_amount,0) = 0; -- 9월

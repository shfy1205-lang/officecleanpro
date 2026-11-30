-- 2026-11-30 준희님 확인: 르엘 7월분(7/30 입금), 미래비즈코리아 6월분 입금완료
update public.billing_records set paid_amount = billed_amount, status = 'paid', paid_at = '2026-07-30'::date
 where id = 'bb066340-4ea5-4ce3-a373-eb58d50bcf47' and coalesce(paid_amount,0) = 0;  -- 르엘 7월 165,000
update public.billing_records set paid_amount = billed_amount, status = 'paid'
 where id = 'ec1d05a6-29a7-495b-b214-27e2bac90eae' and coalesce(paid_amount,0) = 0;  -- 미래비즈 6월 330,000 (입금일 6/30 유지)

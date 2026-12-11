-- 2026-12-11 준희님 확인: 12/10 입금 2건 + 11월 급여 5명 지급완료(12/10 15:27 이체)
update public.billing_records set paid_amount = billed_amount, status = 'paid', paid_at = '2026-12-10'::date
where id in ('5d24d3bf-7292-424a-9b47-f01ea1d6e3f1',   -- 메가인포에셋 187,000
             'b8808bd7-3cb7-406b-8d95-265cea1af709')   -- 퓨어약국 명동점 418,000
  and coalesce(paid_amount,0) = 0;
update public.pay_confirmations set paid_at = '2026-12-10 15:27+09'::timestamptz
where id in ('17b8f3d4-55c8-4181-9d0a-71749c84e306',  -- 이정의
             'df4c7aea-8e79-4c2d-960a-0db591f993cd',  -- 이돈혁
             '7b9bf250-8dd4-49a1-b4db-5d4cfebfcca2',  -- 장성진
             '67d8757d-526e-466d-a814-647100e23315',  -- 윤대영
             'a7d083ff-4799-46d5-9867-1e509995c553')  -- 신준영
  and paid_at is null;

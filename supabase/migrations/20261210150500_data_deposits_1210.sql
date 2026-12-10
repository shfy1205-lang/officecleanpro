-- 2026-12-10 기업은행 입금 대조(12/9 오후~12/10) 반영 — 준희님 확인. 페이앱 635,316은 별건.
update public.billing_records set paid_amount = billed_amount, status = 'paid', paid_at = '2026-12-10'::date
where id in ('5d380fe5-8f1c-4d8c-82a7-96b25987cd57',  -- 에스앤디그래픽 286,000
             '374c717b-2afd-4967-81aa-ee414003539a',  -- 경창산업 220,000
             '5924030e-5615-439f-b9c9-dd1306ff766c',  -- 영일오엔씨 198,000
             '40e4c133-48cc-454f-8b69-ec6df7065295',  -- 디더블유아이 176,000
             '8ab14541-633c-4d45-97ab-91f5c2fae755')  -- 어니스트캄 165,000
  and coalesce(paid_amount,0) = 0;

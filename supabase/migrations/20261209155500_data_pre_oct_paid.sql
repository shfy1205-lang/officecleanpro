-- 2026-12-09 준희님 확인: 옴니로지스틱스 제외 10월 이전 미수금 모두 입금됨 (입금일 미상)
update public.billing_records set paid_amount = billed_amount, status = 'paid'
where id in ('64b7104d-311a-4e4a-a1a8-a1cb6bb650f7',  -- 에스디구영 6월 880,000
             '8a9e865a-4115-43f0-9988-b463c5d9256a',  -- 에스디구영 10월 760,000
             'bade3a0f-5c39-4dc9-814e-c9dc334b9656',  -- 씨딘 7월 198,000
             'c9cf7b45-2259-4421-9273-2f7c06e23b37',  -- 뉴로다임 9월 121,000
             'cfabf03e-da3a-4541-9e17-f656edb5c4a8')  -- 뉴로다임 10월 121,000
  and coalesce(paid_amount,0) = 0;

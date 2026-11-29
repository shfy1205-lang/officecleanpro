-- 2026-11-29 기업은행 입금 대조(11/23~11/29) 반영 — 준희님 확인
-- 11월분 13건 (금액 일치)
update public.billing_records set paid_amount = billed_amount, status = 'paid', paid_at = v.d::date
from (values
 ('91b19802-94ac-416b-b51f-bc9755a583f8','2026-11-24'), -- 자이언트코리아 99,000
 ('14b7df4f-0c50-4db2-9ad4-159f6a17c4d8','2026-11-24'), -- 제이와이네트워크 275,000
 ('5c1ba30c-ec2e-4514-b655-a454cf7d84b0','2026-11-25'), -- 스타지오소프트 95,000
 ('055d3b58-3302-4d34-ac05-61c7b8ca28e6','2026-11-25'), -- 세종화재해상 1,815,000
 ('c38fff1e-b2ae-453c-a1f7-af56f6839347','2026-11-25'), -- 무브맥스시스템 440,000
 ('9146e568-91e2-474d-921e-4765f2a0fdc0','2026-11-25'), -- 인포유금융서비스 275,000
 ('33471be0-2375-4b63-8d52-f1e1ff8096bd','2026-11-26'), -- 에이치엠티 209,000
 ('aaa5b0d6-96b5-4aa4-8647-d5223a5f0601','2026-11-26'), -- 우리봄 264,000
 ('6c8d262c-9a0a-48ce-8826-7b27f0d547c7','2026-11-27'), -- 프라임상담소 110,000
 ('248aef23-a115-4d3d-ae25-84cd8caeb807','2026-11-27'), -- 원진에이티 198,000
 ('7c7fb163-7c9a-40bb-9054-d84ed54c1bcc','2026-11-27'), -- 아이홀릭 198,000
 ('b3b537ca-0a91-48b5-ade8-c2192ba6b358','2026-11-27'), -- 좋은효소 253,000
 ('f50138c1-b83b-4b97-8a59-2415d30fabec','2026-11-27')  -- 천우로지스틱스 187,000
) as v(id,d)
where billing_records.id = v.id::uuid and coalesce(billing_records.paid_amount,0) = 0;

-- 10월분 3건
update public.billing_records set paid_amount = 242000, status = 'paid', paid_at = '2026-11-25'
 where id = '3e922300-4339-43ca-87f0-750f0fe9c082' and coalesce(paid_amount,0) = 0; -- 옴니로지스틱스 10월
update public.billing_records set paid_amount = 240000, status = 'paid', paid_at = '2026-11-23'
 where id = 'ce87fbd0-485d-404f-aef0-d71fd9c2d7a6' and coalesce(paid_amount,0) = 0; -- 퓨어웰니스 10월
update public.billing_records set paid_amount = 110000, status = 'paid', paid_at = '2026-11-27'
 where id = 'cfabf03e-da3a-4541-9e17-f656edb5c4a8' and coalesce(paid_amount,0) = 0; -- 뉴로다임 10월 (청구 121,000)

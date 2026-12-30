-- 주식회사 우리봄 (562fc705-112d-4ad9-8cff-ab6f850c12f5): 선납 거래처, 2026-11-04 시작.
-- 입금 2건(11/6, 11/26)이 한 달씩 앞당겨 기록돼 있던 것을 바로잡고, 2026-12-30 해지 처리.
-- (2027-01 선납분 세금계산서는 2026-12-30 계약의 해제로 수정발급: 20261230-10261230-81701922)

-- 1) 10월 청구 삭제 (청소 시작 전)
delete from public.billing_records where id = 'f0385f8c-2cda-4f1c-b59e-608631d2215c' and month = '2026-10';
-- 2) 11월 청구: 입금일 11/6, 발행일 11/4
update public.billing_records set paid_at = '2026-11-06', billed_at = '2026-11-04'
 where id = 'aaa5b0d6-96b5-4aa4-8647-d5223a5f0601' and month = '2026-11';
-- 3) 12월 청구: 입금완료 (11/26 입금, 11/30 발행)
update public.billing_records set status = 'paid', paid_amount = 264000, paid_at = '2026-11-26', billed_at = '2026-11-30'
 where id = 'a854cca4-4998-41df-8f74-6a0224bb1596' and month = '2026-12';
-- 4) 해지 (1월 청구·정산·배정 삭제, 일정 비활성, 12/30 이후 예정 청소 취소)
select public.terminate_company('562fc705-112d-4ad9-8cff-ab6f850c12f5', '2026-12-30');

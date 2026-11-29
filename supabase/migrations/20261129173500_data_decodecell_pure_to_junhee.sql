-- 2026-11-29 준희님 확인
-- 디코드셀: 11/21·11/28 김준희 대신근무, 12월부터 담당 김준희 (장성진 종료)
-- 퓨어웰니스: 11월 이정의 1회(54,000)·김준희 3회(162,000), 12월부터 담당 김준희 (이정의 종료)
-- 회사: 디코드셀 17acd70d-737b-49a3-9abe-4a8c43743cf3 / 퓨어웰니스 835d2f94-b547-46bd-a06d-d556f4d4a986
-- 직원: 김준희 f0fe6eff-54fe-4761-afa6-1b617175cbd0 / 장성진 d2776fc3-2b2a-49a3-ab56-f1611753b236 / 이정의 caf53d79-213c-4e5c-bb10-706d439cc8ac

-- 디코드셀 11월 대신근무 2건 (1회 59,400 = 237,600 ÷ 토요일 4회, 급여 화면에서 자동 차감/가산)
insert into public.substitutions (company_id, work_date, original_worker_id, substitute_worker_id, memo)
select '17acd70d-737b-49a3-9abe-4a8c43743cf3', d::date, 'd2776fc3-2b2a-49a3-ab56-f1611753b236', 'f0fe6eff-54fe-4761-afa6-1b617175cbd0', '김준희 대신근무'
from (values ('2026-11-21'), ('2026-11-28')) v(d)
where not exists (select 1 from public.substitutions s where s.company_id = '17acd70d-737b-49a3-9abe-4a8c43743cf3' and s.work_date = v.d::date);

-- 퓨어웰니스 11월: 이정의 1회 54,000 / 김준희 3회 162,000
update public.company_workers set pay_amount = 54000 where id = 'eb0f15dc-24f8-46f8-aa4c-f7ea0c031d59';
insert into public.company_workers (company_id, worker_id, month, pay_amount, share, is_primary)
values ('835d2f94-b547-46bd-a06d-d556f4d4a986', 'f0fe6eff-54fe-4761-afa6-1b617175cbd0', '2026-11', 162000, null, false)
on conflict (company_id, worker_id, month) do update set pay_amount = excluded.pay_amount;

-- 12월부터 담당 변경 (배정 기간)
update public.worker_assignments set effective_to = '2026-11-30'
 where company_id = '17acd70d-737b-49a3-9abe-4a8c43743cf3' and worker_id = 'd2776fc3-2b2a-49a3-ab56-f1611753b236' and effective_to is null;
update public.worker_assignments set effective_to = '2026-11-30'
 where id = '3dd922a1-a2ef-4e65-bc9d-2cadab3cf580' and effective_to is null;
insert into public.worker_assignments (company_id, worker_id, pay_amount, share, is_primary, effective_from)
select x.c::uuid, 'f0fe6eff-54fe-4761-afa6-1b617175cbd0', x.p, null, false, '2026-12-01'
from (values ('17acd70d-737b-49a3-9abe-4a8c43743cf3', 237600), ('835d2f94-b547-46bd-a06d-d556f4d4a986', 216000)) x(c, p)
where not exists (select 1 from public.worker_assignments w where w.company_id = x.c::uuid and w.worker_id = 'f0fe6eff-54fe-4761-afa6-1b617175cbd0' and w.effective_from = '2026-12-01');

-- 12월 월 배정 줄: 장성진·이정의 줄 삭제 → 김준희 줄
delete from public.company_workers where id in ('1e37c777-bd3e-4b71-bad6-13dbabd2a767', '86be17b9-5d34-44b2-9c89-e3154a0a8e6a');
insert into public.company_workers (company_id, worker_id, month, pay_amount, share, is_primary) values
 ('17acd70d-737b-49a3-9abe-4a8c43743cf3', 'f0fe6eff-54fe-4761-afa6-1b617175cbd0', '2026-12', 237600, 100, false),
 ('835d2f94-b547-46bd-a06d-d556f4d4a986', 'f0fe6eff-54fe-4761-afa6-1b617175cbd0', '2026-12', 216000, null, false)
on conflict (company_id, worker_id, month) do update set pay_amount = excluded.pay_amount;

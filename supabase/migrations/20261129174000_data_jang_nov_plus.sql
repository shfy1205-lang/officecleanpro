-- 2026-11-29 장성진 11월 급여 +252,000 (준희님 요청)
insert into public.pay_adjustments (worker_id, month, amount, note)
select 'd2776fc3-2b2a-49a3-ab56-f1611753b236', '2026-11', 252000, '추가 지급 (준희님 요청)'
where not exists (select 1 from public.pay_adjustments where worker_id = 'd2776fc3-2b2a-49a3-ab56-f1611753b236' and month = '2026-11' and amount = 252000);

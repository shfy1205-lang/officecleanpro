-- 2026-11-30 준희님 확인: 국제손해사정 11월 5회 중 1회 김준희, 4회 김성원 (1회 70,400 = 352,000 ÷ 5)
insert into public.pay_adjustments (worker_id, month, amount, note)
select x.w::uuid, '2026-11', x.a, x.n
from (values
 ('212434fa-5114-44eb-9dbb-949503c05879', -70400, '국제손해사정 11월 1회 김준희 대신 (352,000÷5)'),
 ('f0fe6eff-54fe-4761-afa6-1b617175cbd0',  70400, '국제손해사정 11월 1회 대신근무 (352,000÷5)')
) x(w, a, n)
where not exists (select 1 from public.pay_adjustments p where p.worker_id = x.w::uuid and p.month = '2026-11' and p.note = x.n);

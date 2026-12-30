-- 주식회사 우리봄: 해지일 당일(2026-12-30) 예정 청소 1건 취소
update public.tasks set status = 'cancelled', updated_at = now()
 where id = 'a03750d5-457c-4b0e-b486-406436796b10' and task_date = '2026-12-30' and status = 'scheduled';

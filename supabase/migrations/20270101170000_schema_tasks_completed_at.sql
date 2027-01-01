-- 작업 완료 시각 기록
--  tasks.completed_at : 상태가 'completed'로 바뀐 순간의 시각 (서버가 자동 기록)
--  완료가 풀리면(예정·취소로 되돌리면) 비운다. 이미 완료된 과거 작업은 채우지 않는다(정확한 시각을 모름).
alter table public.tasks add column if not exists completed_at timestamptz;

create or replace function public.tasks_set_completed_at()
returns trigger language plpgsql set search_path to 'public' as $$
begin
  if new.status = 'completed' then
    if tg_op = 'INSERT' or old.status is distinct from 'completed' then
      if new.completed_at is null or (tg_op = 'UPDATE' and new.completed_at is not distinct from old.completed_at) then
        new.completed_at := now();
      end if;
    end if;
  else
    new.completed_at := null;
  end if;
  return new;
end $$;

drop trigger if exists trg_tasks_completed_at on public.tasks;
create trigger trg_tasks_completed_at
  before insert or update on public.tasks
  for each row execute function public.tasks_set_completed_at();

notify pgrst, 'reload schema';

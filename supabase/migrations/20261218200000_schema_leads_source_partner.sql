-- 고쏠(큐브온코드) 제휴: 견적 유입경로와 제휴 정산 정보
--  source  : 유입경로 ('gosol' = 고쏠 회원 소개 건)
--  partner : 제휴 정산 정보 { first_work_date, normal_amount, paid_at, fee_paid_at, memo }
alter table public.leads add column if not exists source text;
alter table public.leads add column if not exists partner jsonb;

create index if not exists leads_source_idx on public.leads (source) where source is not null;

notify pgrst, 'reload schema';

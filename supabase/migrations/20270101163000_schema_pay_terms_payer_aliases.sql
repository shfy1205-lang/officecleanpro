-- 거래처별 결제 조건 + 입금자 이름(별칭) 등록
--  companies.pay_terms : 입금 기한 규칙
--    null/'next_month' = 청구월 다음 달 10일 (기존 규칙)
--    'month_end'       = 청구월 말일
--    'prepaid'         = 선납 (청구월 1일)
--    'net90'           = 3개월 후 입금 (청구월 + 3개월 말일)
--  company_payer_aliases : 은행 입금자명이 업체명과 다를 때 연결 (관리자만 조회/수정)
alter table public.companies add column if not exists pay_terms text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'companies_pay_terms_check') then
    alter table public.companies add constraint companies_pay_terms_check
      check (pay_terms is null or pay_terms in ('next_month','month_end','prepaid','net90'));
  end if;
end $$;

create table if not exists public.company_payer_aliases (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  alias text not null,
  created_at timestamptz not null default now(),
  unique (company_id, alias)
);
alter table public.company_payer_aliases enable row level security;
drop policy if exists company_payer_aliases_admin_all on public.company_payer_aliases;
create policy company_payer_aliases_admin_all on public.company_payer_aliases
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

notify pgrst, 'reload schema';

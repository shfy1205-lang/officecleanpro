-- 2026-11-29 손으로 고친 청구액을 매일 자동작업(materialize_month)이 계약금액으로 덮어쓰던 문제 수정
-- (예: 뉴로다임 11월 110,000 → 다음날 121,000으로 되돌아감)
-- 자동작업 밖에서 billed_amount가 바뀌면 amount_locked = true, 자동작업은 잠긴 행을 건드리지 않음
alter table public.billing_records add column if not exists amount_locked boolean not null default false;

create or replace function public.billing_lock_manual_amount()
 returns trigger language plpgsql set search_path to 'public' as $$
begin
  if new.billed_amount is distinct from old.billed_amount
     and coalesce(current_setting('app.materialize', true), '') <> 'on' then
    new.amount_locked := true;
  end if;
  return new;
end $$;

drop trigger if exists trg_billing_lock_manual_amount on public.billing_records;
create trigger trg_billing_lock_manual_amount before update on public.billing_records
  for each row execute function public.billing_lock_manual_amount();

create or replace function public.materialize_month(p_month text)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_start date; v_end date; v_cur text; v_prev text; v_cw int := 0; v_fin int := 0; v_bill int := 0;
begin
  if auth.uid() is not null and not is_admin() then raise exception 'admin only'; end if;
  if p_month !~ '^[0-9]{4}-[0-9]{2}$' then raise exception 'month must be YYYY-MM'; end if;
  v_cur := to_char((now() at time zone 'Asia/Seoul')::date, 'YYYY-MM');
  if p_month < v_cur then raise exception 'past months are read-only (%)', p_month; end if;
  v_start := to_date(p_month || '-01', 'YYYY-MM-DD');
  v_end := (v_start + interval '1 month' - interval '1 day')::date;
  v_prev := to_char(v_start - interval '1 month', 'YYYY-MM');
  perform set_config('app.materialize', 'on', true);

  insert into company_workers (company_id, worker_id, month, pay_amount, share, is_primary)
  select wa.company_id, wa.worker_id, p_month, wa.pay_amount, wa.share, wa.is_primary
  from worker_assignments wa
  join companies c on c.id = wa.company_id
  where c.status = 'active'
    and wa.effective_from <= v_end
    and (wa.effective_to is null or wa.effective_to >= v_start)
  on conflict (company_id, worker_id, month) do nothing;
  get diagnostics v_cw = row_count;

  insert into company_financials (company_id, month, contract_amount, eco_amount, ocp_amount, worker_pay_total,
                                  eco_contract_override, eco_fee_override)
  select k.company_id, p_month, k.monthly_amount,
         coalesce(p.eco_amount, 0), coalesce(p.ocp_amount, 0), 0,
         p.eco_contract_override, p.eco_fee_override
  from (
    select distinct on (company_id) company_id, monthly_amount
    from contracts
    where start_date <= v_end and (end_date is null or end_date >= v_start) and status <> 'ended'
    order by company_id, start_date desc
  ) k
  join companies c on c.id = k.company_id and c.status = 'active'
  left join company_financials p on p.company_id = k.company_id and p.month = v_prev
  on conflict (company_id, month) do update set contract_amount = excluded.contract_amount;
  get diagnostics v_fin = row_count;

  update company_financials f
  set worker_pay_total = coalesce((select sum(cw.pay_amount) from company_workers cw where cw.company_id = f.company_id and cw.month = p_month), 0)
  where f.month = p_month;

  insert into billing_records (company_id, month, billed_amount, paid_amount, status)
  select k.company_id, p_month, k.monthly_amount, 0, 'pending'
  from (
    select distinct on (company_id) company_id, monthly_amount
    from contracts
    where start_date <= v_end and (end_date is null or end_date >= v_start) and status <> 'ended'
    order by company_id, start_date desc
  ) k
  join companies c on c.id = k.company_id and c.status = 'active'
  on conflict (company_id, month) do update set billed_amount = excluded.billed_amount
    where billing_records.status = 'pending' and billing_records.paid_amount = 0
      and not billing_records.amount_locked;
  get diagnostics v_bill = row_count;

  perform set_config('app.materialize', 'off', true);
  return jsonb_build_object('month', p_month, 'workers_inserted', v_cw, 'financials_upserted', v_fin, 'billing_upserted', v_bill);
end; $function$;

-- 뉴로다임 11·12월을 다시 110,000으로 (이 update로 잠금도 걸림)
update public.billing_records set billed_amount = 110000
 where company_id = (select company_id from public.billing_records where id = 'f0510fcd-1a29-4681-8b96-ceb87c7aafea')
   and month in ('2026-11','2026-12') and coalesce(paid_amount,0) = 0;
-- 퓨어웰니스 11·12월 240,000도 수동값이므로 잠금
update public.billing_records set amount_locked = true
 where company_id = (select company_id from public.billing_records where id = '6470452d-6f32-42dc-b966-1db877264f0c')
   and month >= '2026-11';

-- 새 견적 문의를 관리 화면에 실시간으로 알리기 위해 leads를 실시간 발행 목록에 추가
-- (조회 권한은 기존 RLS 그대로: 관리자만 받는다)
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'leads') then
    alter publication supabase_realtime add table public.leads;
  end if;
end $$;

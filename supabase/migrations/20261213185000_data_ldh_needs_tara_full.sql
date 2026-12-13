-- 2026-12-13 준희님 확인: 이돈혁 니즈커머스·태라건축 수수료 없이 전액 지급이 맞음 (12월부터 정정)
-- 10·11월 차액 76,000원은 준희님이 별도로 바로 지급 (pay_adjustments 사용 안 함)
update public.company_workers set pay_amount = 220000
 where id in ('18e01438-8e1c-49e9-bf46-851a6077b4bc','bdb4be29-b0b6-481e-a8d9-39ca79143812'); -- 니즈커머스 12·1월
update public.company_workers set pay_amount = 198000
 where id in ('e2e616b6-40ee-4458-809d-41197e669002','34338b39-d303-4123-b597-82b8f47b0fdb'); -- 태라건축 12·1월
update public.worker_assignments set pay_amount = 220000 where id = 'ac2b7380-0724-4659-9782-8b482e99a9a1'; -- 니즈커머스
update public.worker_assignments set pay_amount = 198000 where id = 'e28c6d46-d05c-4742-be3a-54be2434bd20'; -- 태라건축

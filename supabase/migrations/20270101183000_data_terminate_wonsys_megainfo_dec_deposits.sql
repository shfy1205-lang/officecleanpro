-- 원시스(2026-11-30)·메가인포에셋(2026-12-31) 해지, 12/18~12/31 입금 37건 입금 처리
-- 은행 입금내역(기업은행, 2026-12-01~12-31 조회)과 대조한 건. 이미 입금완료인 행은 건드리지 않는다.
select public.terminate_company('505f42ce-4ee8-4584-8636-0cf6de8b654a', '2026-11-30');
select public.terminate_company('971ce500-fe36-491f-9f04-84c953b7af36', '2026-12-31');

update public.billing_records set status='paid', paid_amount=363000, paid_at='2026-12-31' where id='b156472c-ce0a-465d-a773-c5ee862cc15d' and status<>'paid' and billed_amount=363000; -- 12월분
update public.billing_records set status='paid', paid_amount=308000, paid_at='2026-12-31' where id='6a43b41c-6c4b-4791-bc18-3b0e0dfe8bde' and status<>'paid' and billed_amount=308000; -- 12월분
update public.billing_records set status='paid', paid_amount=220000, paid_at='2026-12-31' where id='43cae8fc-f725-414b-b5d1-dedf3ac3af8a' and status<>'paid' and billed_amount=220000; -- 12월분
update public.billing_records set status='paid', paid_amount=198000, paid_at='2026-12-31' where id='a1d273ae-ed9f-43c9-bb2f-0f464bc7b9f5' and status<>'paid' and billed_amount=198000; -- 12월분
update public.billing_records set status='paid', paid_amount=253000, paid_at='2026-12-31' where id='8935ac9f-1a1a-462c-8048-0896975a35d5' and status<>'paid' and billed_amount=253000; -- 12월분
update public.billing_records set status='paid', paid_amount=330000, paid_at='2026-12-31' where id='208c0694-d90c-41cb-80ae-77a26aeca4c3' and status<>'paid' and billed_amount=330000; -- 12월분
update public.billing_records set status='paid', paid_amount=308000, paid_at='2026-12-31' where id='2faaa2da-9ccf-4a1d-a0bc-dfcae0cfc74b' and status<>'paid' and billed_amount=308000; -- 12월분
update public.billing_records set status='paid', paid_amount=297000, paid_at='2026-12-31' where id='a1ef84e4-44ea-47ad-8047-a005082f72ba' and status<>'paid' and billed_amount=297000; -- 12월분
update public.billing_records set status='paid', paid_amount=198000, paid_at='2026-12-31' where id='9c270b98-2bdf-4b4b-b772-77c4720a0760' and status<>'paid' and billed_amount=198000; -- 12월분
update public.billing_records set status='paid', paid_amount=2695000, paid_at='2026-12-31' where id='02a0f140-8f77-474c-831c-6af16c44abf9' and status<>'paid' and billed_amount=2695000; -- 12월분
update public.billing_records set status='paid', paid_amount=198000, paid_at='2026-12-31' where id='9846872f-4776-4d57-8a09-172069bb4bf7' and status<>'paid' and billed_amount=198000; -- 12월분
update public.billing_records set status='paid', paid_amount=220000, paid_at='2026-12-31' where id='e7a0cffa-95af-4075-9348-f97f92f5a442' and status<>'paid' and billed_amount=220000; -- 12월분
update public.billing_records set status='paid', paid_amount=187000, paid_at='2026-12-31' where id='170698bd-c3ec-400e-ace6-6d721dba844d' and status<>'paid' and billed_amount=187000; -- 12월분
update public.billing_records set status='paid', paid_amount=297000, paid_at='2026-12-31' where id='784a4612-565b-4ae9-ab50-b2be359f41f8' and status<>'paid' and billed_amount=297000; -- 12월분
update public.billing_records set status='paid', paid_amount=220000, paid_at='2026-12-31' where id='f83e3c90-b2ff-4cca-9bed-e865917a22b6' and status<>'paid' and billed_amount=220000; -- 12월분
update public.billing_records set status='paid', paid_amount=198000, paid_at='2026-12-31' where id='035028f0-fec5-416f-a77c-a65098b4ce41' and status<>'paid' and billed_amount=198000; -- 12월분
update public.billing_records set status='paid', paid_amount=220000, paid_at='2026-12-31' where id='cfcb108b-4806-4046-b67e-2c30571d04ad' and status<>'paid' and billed_amount=220000; -- 12월분
update public.billing_records set status='paid', paid_amount=165000, paid_at='2026-12-30' where id='9dc81176-9d6b-40ad-917e-e84d7db20a16' and status<>'paid' and billed_amount=165000; -- 12월분
update public.billing_records set status='paid', paid_amount=253000, paid_at='2026-12-30' where id='1b7dd31d-9d9b-4903-b5ba-0cbc37682c12' and status<>'paid' and billed_amount=253000; -- 12월분
update public.billing_records set status='paid', paid_amount=220000, paid_at='2026-12-30' where id='5f4475f3-9a18-4ba7-b92c-2e8c60d8f672' and status<>'paid' and billed_amount=220000; -- 12월분
update public.billing_records set status='paid', paid_amount=198000, paid_at='2026-12-30' where id='348a3271-6e84-44fb-aeaa-5db85df45425' and status<>'paid' and billed_amount=198000; -- 12월분
update public.billing_records set status='paid', paid_amount=220000, paid_at='2026-12-30' where id='fad6e212-ae24-45b6-b141-dedf1160ce59' and status<>'paid' and billed_amount=220000; -- 12월분
update public.billing_records set status='paid', paid_amount=220000, paid_at='2026-12-30' where id='ce9ee6a3-f0e0-45df-ac10-ee3100f6edd7' and status<>'paid' and billed_amount=220000; -- 12월분
update public.billing_records set status='paid', paid_amount=220000, paid_at='2026-12-30' where id='ba7d7381-509b-49c6-8a7d-7095d4eb451e' and status<>'paid' and billed_amount=220000; -- 12월분
update public.billing_records set status='paid', paid_amount=143000, paid_at='2026-12-30' where id='4ba2d7d2-286e-48de-b5c3-d6302fab04e9' and status<>'paid' and billed_amount=143000; -- 12월분
update public.billing_records set status='paid', paid_amount=198000, paid_at='2026-12-30' where id='4c7b339a-23b9-4371-836a-83f51fc5bbed' and status<>'paid' and billed_amount=198000; -- 12월분
update public.billing_records set status='paid', paid_amount=165000, paid_at='2026-12-29' where id='6b36e726-cb4d-48b6-93c5-a3aa91caca1c' and status<>'paid' and billed_amount=165000; -- 12월분
update public.billing_records set status='paid', paid_amount=209000, paid_at='2026-12-29' where id='1a964dcf-10dd-48ee-841a-aee0aecec067' and status<>'paid' and billed_amount=209000; -- 12월분
update public.billing_records set status='paid', paid_amount=198000, paid_at='2026-12-28' where id='be1e844c-6446-40a7-afd9-fd6423736c00' and status<>'paid' and billed_amount=198000; -- 12월분
update public.billing_records set status='paid', paid_amount=440000, paid_at='2026-12-28' where id='e8590474-b327-45f7-afd2-fdd20d39b345' and status<>'paid' and billed_amount=440000; -- 12월분
update public.billing_records set status='paid', paid_amount=198000, paid_at='2026-12-28' where id='e4da9c1a-ba55-4054-8b0d-9d72b1be7c49' and status<>'paid' and billed_amount=198000; -- 12월분
update public.billing_records set status='paid', paid_amount=220000, paid_at='2026-12-28' where id='52282636-0b90-4cc3-97c0-498573a6af18' and status<>'paid' and billed_amount=220000; -- 12월분
update public.billing_records set status='paid', paid_amount=1815000, paid_at='2026-12-24' where id='41ab4a48-cf90-4e80-a0ee-61442bd8fc47' and status<>'paid' and billed_amount=1815000; -- 12월분
update public.billing_records set status='paid', paid_amount=275000, paid_at='2026-12-24' where id='22fe80de-4125-46da-a1ef-1d40afde82a7' and status<>'paid' and billed_amount=275000; -- 12월분
update public.billing_records set status='paid', paid_amount=165000, paid_at='2026-12-18' where id='43035995-7e61-444c-8e5f-d22543ddaeaa' and status<>'paid' and billed_amount=165000; -- 11월분
update public.billing_records set status='paid', paid_amount=110000, paid_at='2026-12-28' where id='f0510fcd-1a29-4681-8b96-ceb87c7aafea' and status<>'paid' and billed_amount=110000; -- 11월분
update public.billing_records set status='paid', paid_amount=242000, paid_at='2026-12-23' where id='3e922300-4339-43ca-87f0-750f0fe9c082' and status<>'paid' and billed_amount=242000; -- 10월분

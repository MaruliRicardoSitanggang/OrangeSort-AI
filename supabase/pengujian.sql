-- Jalankan sekali di SQL Editor proyek OrangeSort.
-- Tabel detections dan bucket foto tidak diubah.
begin;
create table if not exists public.orange_evaluations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  sample_code text not null check (sample_code ~ '^[A-Z0-9][A-Z0-9_-]{0,23}$'),
  photo_hash text not null check (photo_hash ~ '^[0-9a-f]{64}$'),
  actual text not null check (actual in ('Mentah','Setengah Matang','Matang')),
  predicted text not null check (predicted in (
    'Mentah','Setengah Matang','Matang','Busuk','Tidak terdeteksi','Deteksi ganda'
  )),
  yolo_category text,
  confidence double precision check (confidence between 0 and 100),
  red smallint check (red between 0 and 255),
  green smallint check (green between 0 and 255),
  blue smallint check (blue between 0 and 255),
  hue double precision check (hue between 0 and 360),
  created_at timestamptz not null default now(),
  unique (user_id, sample_code),
  unique (user_id, photo_hash)
);

alter table public.orange_evaluations enable row level security;
revoke all on public.orange_evaluations from public, anon, authenticated;
grant select, delete on public.orange_evaluations to authenticated;
grant insert, select on public.orange_evaluations to service_role;

drop policy if exists os_test_read on public.orange_evaluations;
create policy os_test_read on public.orange_evaluations
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists os_test_delete on public.orange_evaluations;
create policy os_test_delete on public.orange_evaluations
  for delete to authenticated using ((select auth.uid()) = user_id);

notify pgrst, 'reload schema';
commit;

select count(*) as jumlah_kolom from information_schema.columns
where table_schema = 'public' and table_name = 'orange_evaluations';

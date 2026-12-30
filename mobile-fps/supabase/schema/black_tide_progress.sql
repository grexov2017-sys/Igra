create table if not exists public.black_tide_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  profile jsonb not null default '{}'::jsonb,
  progress jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.black_tide_progress enable row level security;
drop policy if exists "Players can read own Black Tide progress" on public.black_tide_progress;
create policy "Players can read own Black Tide progress" on public.black_tide_progress
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Players can insert own Black Tide progress" on public.black_tide_progress;
create policy "Players can insert own Black Tide progress" on public.black_tide_progress
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Players can update own Black Tide progress" on public.black_tide_progress;
create policy "Players can update own Black Tide progress" on public.black_tide_progress
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
grant select, insert, update on public.black_tide_progress to authenticated;

-- Safe to run more than once. Run in the dd-webinar Supabase project: SQL Editor > New query > paste all > Run.
create table if not exists public.sort_scores (
  id bigint generated always as identity primary key,
  round text not null default 'live',
  total smallint not null check (total between 0 and 15),
  per_skill smallint[] not null check (array_length(per_skill,1) = 5),
  placed smallint[] not null check (array_length(placed,1) = 15),
  created_at timestamptz not null default now()
);
alter table public.sort_scores enable row level security;

-- Let the public page reach the table (newer Supabase projects do not do this automatically)
grant usage on schema public to anon;
grant select, insert on public.sort_scores to anon;

-- Anyone can add a score and read the anonymous scores. Nobody can edit or delete.
drop policy if exists "anon insert" on public.sort_scores;
create policy "anon insert" on public.sort_scores for insert to anon
  with check (length(round) <= 20 and total = per_skill[1]+per_skill[2]+per_skill[3]+per_skill[4]+per_skill[5]);
drop policy if exists "anon read" on public.sort_scores;
create policy "anon read" on public.sort_scores for select to anon using (true);

-- Live updates for the presenter screen
do $$ begin
  alter publication supabase_realtime add table public.sort_scores;
exception when duplicate_object then null; end $$;

select 'sort_scores ready' as status;

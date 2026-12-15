-- Run once in the new Supabase project's SQL editor (NOT the LifeCraft project).
create table if not exists public.sort_scores (
  id bigint generated always as identity primary key,
  round text not null default 'live',
  total smallint not null check (total between 0 and 15),
  per_skill smallint[] not null check (array_length(per_skill,1) = 5),
  placed smallint[] not null check (array_length(placed,1) = 15),
  created_at timestamptz not null default now()
);
alter table public.sort_scores enable row level security;
-- Anyone with the page can add one score and read the anonymous scores. Nobody can edit or delete via the API.
create policy "anon insert" on public.sort_scores for insert to anon
  with check (length(round) <= 20 and total = per_skill[1]+per_skill[2]+per_skill[3]+per_skill[4]+per_skill[5]);
create policy "anon read" on public.sort_scores for select to anon using (true);
alter publication supabase_realtime add table public.sort_scores;

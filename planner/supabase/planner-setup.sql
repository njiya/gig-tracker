-- My 2027 planner — run this once in Supabase → SQL Editor → New query → Run.
-- Run it in the Beres/Dompet project (fcbyowagogzdjdydpxlx), after Mail's setup (it reuses
-- dompet_is_member() and surat_owner(), so every Google account in Mail's "Shared sign-ins"
-- opens the same plan). Safe to run again.
create table if not exists public.planner_docs (
  user_id    uuid not null references auth.users (id) on delete cascade,
  id         text not null,                 -- core, log, journal, dreams, img-<id>
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.planner_docs enable row level security;
drop policy if exists "planner own rows" on public.planner_docs;
create policy "planner own rows" on public.planner_docs
  for all to authenticated
  using (user_id = public.surat_owner() and public.dompet_is_member())
  with check (user_id = public.surat_owner() and public.dompet_is_member());
grant select, insert, update, delete on public.planner_docs to authenticated;
notify pgrst, 'reload schema';

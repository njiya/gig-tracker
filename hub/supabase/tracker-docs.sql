-- Side Gigs, Studio and old To-Dos in Home's account — run this once in Supabase → SQL Editor → New query → Run.
-- Run it in the Beres/Dompet project (fcbyowagogzdjdydpxlx), the one Home, Mail and 2027 use.
-- It reuses dompet_is_member() and surat_owner(), so every Google account in Mail's
-- "Shared sign-ins" opens the same gigs. Safe to run again.
-- The first time Home opens after this, it copies your gigs, Studio videos and To-Dos across
-- from the tracker's old account (it asks you to connect that old account once if needed).
create table if not exists public.tracker_docs (
  user_id    uuid not null references auth.users (id) on delete cascade,
  id         text not null,                 -- gigs, cs (Studio), todos
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.tracker_docs enable row level security;
drop policy if exists "tracker own rows" on public.tracker_docs;
create policy "tracker own rows" on public.tracker_docs
  for all to authenticated
  using (user_id = public.surat_owner() and public.dompet_is_member())
  with check (user_id = public.surat_owner() and public.dompet_is_member());
grant select, insert, update, delete on public.tracker_docs to authenticated;
notify pgrst, 'reload schema';

-- Surat (mail) — run this once in Supabase → SQL Editor → New query → Run.
-- Run it in the Beres/Dompet project (fcbyowagogzdjdydpxlx); uses its dompet_members allowlist. Safe to run again.
-- Surat keeps only its settings here (categories, rules, which Gmail addresses you linked).
-- Your mail stays in Gmail, and the access keys for Gmail stay on your own device.
create table if not exists public.surat_docs (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id         text not null,                 -- 'settings'
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.surat_docs enable row level security;
drop policy if exists "surat own rows" on public.surat_docs;
create policy "surat own rows" on public.surat_docs
  for all to authenticated
  using (user_id = auth.uid() and public.dompet_is_member())
  with check (user_id = auth.uid() and public.dompet_is_member());

-- Lets the signed-in app ask "am I a member?"
grant execute on function public.dompet_is_member() to authenticated;

-- Signed-in users may use the table (the policy above still limits them to their own row)
grant select, insert, update, delete on public.surat_docs to authenticated;
notify pgrst, 'reload schema';

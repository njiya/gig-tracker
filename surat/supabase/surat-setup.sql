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

-- Shared sign-ins: other Google emails that open the same mailbox (Settings → Shared sign-ins)
create table if not exists public.surat_links (
  email text primary key,
  owner uuid not null references auth.users (id) on delete cascade
);
alter table public.surat_links enable row level security;
drop policy if exists "surat links owner" on public.surat_links;
create policy "surat links owner" on public.surat_links
  for all to authenticated
  using (owner = auth.uid() and public.dompet_is_member())
  with check (owner = auth.uid() and public.dompet_is_member());
grant select, insert, update, delete on public.surat_links to authenticated;

-- The mailbox this sign-in uses: the one shared with its email, otherwise its own
create or replace function public.surat_owner()
returns uuid language sql stable security definer set search_path = public as $$
  select coalesce(
    (select owner from public.surat_links where email = lower(coalesce(auth.jwt() ->> 'email', ''))),
    auth.uid());
$$;
revoke all on function public.surat_owner() from public, anon;
grant execute on function public.surat_owner() to authenticated;

drop policy if exists "surat own rows" on public.surat_docs;
create policy "surat own rows" on public.surat_docs
  for all to authenticated
  using (user_id = public.surat_owner() and public.dompet_is_member())
  with check (user_id = public.surat_owner() and public.dompet_is_member());
notify pgrst, 'reload schema';

-- Stay connected: each Gmail account's Google renewal key. No policies on purpose:
-- only the surat-google edge function (service role) can read or write this table.
create table if not exists public.surat_tokens (
  owner uuid not null,
  email text not null,
  refresh_token text not null,
  client_id text,
  updated_at timestamptz not null default now(),
  primary key (owner, email)
);
alter table public.surat_tokens enable row level security;
revoke all on public.surat_tokens from anon, authenticated;
grant select, insert, update, delete on public.surat_tokens to service_role;
notify pgrst, 'reload schema';

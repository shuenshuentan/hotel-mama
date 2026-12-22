-- Hotel Mamá: run this once in the SQL editor of a new Supabase project.
-- One private row per guest. Only the signed-in owner can read or change it.
create table if not exists public.hotel (
  user_id uuid primary key references auth.users on delete cascade default auth.uid(),
  data jsonb not null,
  rings jsonb not null default '[]',
  saved bigint not null default 0,
  rung_at timestamptz not null default now()
);
create table if not exists public.hotel_push (
  endpoint text primary key,
  p256dh text not null,
  auth text not null,
  user_id uuid not null references auth.users on delete cascade default auth.uid()
);
-- Push keys and the scheduler's password. No rules, so no app can read it.
create table if not exists public.app_secrets (key text primary key, value text not null);

alter table public.hotel enable row level security;
alter table public.hotel_push enable row level security;
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;

drop policy if exists "own hotel" on public.hotel;
create policy "own hotel" on public.hotel for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own phones" on public.hotel_push;
create policy "own phones" on public.hotel_push for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Newer Supabase projects don't always open new tables to the app by themselves, so say it plainly.
-- The rules above still decide who sees what.
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on public.hotel, public.hotel_push to authenticated;
grant select, insert, update, delete on public.hotel, public.hotel_push, public.app_secrets to service_role;
revoke all on public.hotel, public.hotel_push from anon;

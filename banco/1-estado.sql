-- Rode uma vez no Supabase, em SQL Editor. Cada pessoa so enxerga a propria linha.
create table if not exists public.estado (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  rev bigint not null default 1,
  dados text not null check (length(dados) < 5000000),
  mudou timestamptz not null default now()
);
alter table public.estado enable row level security;
alter table public.estado force row level security;
revoke all on public.estado from anon, public;
grant select, insert, update, delete on public.estado to authenticated;
drop policy if exists dono on public.estado;
create policy dono on public.estado for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

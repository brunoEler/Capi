-- Avisos no celular. O app calcula a agenda e grava aqui; o relogio chama a funcao "avisar" quando algo vence.
create extension if not exists pg_net;
create extension if not exists pg_cron;

create table public.aparelhos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  endpoint text not null unique check (length(endpoint) < 1000 and endpoint ~ '^https://([a-z0-9-]+\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)/'),
  p256dh text not null check (length(p256dh) < 200),
  auth text not null check (length(auth) < 100),
  criado timestamptz not null default now()
);
create index on public.aparelhos (user_id);
create table public.avisos (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  chave text not null check (length(chave) < 200),
  quando timestamptz not null,
  titulo text not null check (length(titulo) < 120),
  corpo text not null check (length(corpo) < 300),
  enviado timestamptz,
  primary key (user_id, chave)
);
create index on public.avisos (quando) where enviado is null;
-- Segredos do servidor: ninguem de fora le.
create table public.cofre (nome text primary key, valor text not null);

alter table public.aparelhos enable row level security;
alter table public.avisos enable row level security;
alter table public.cofre enable row level security;
revoke all on public.aparelhos, public.avisos, public.cofre from anon, authenticated, public;
grant select, insert, update, delete on public.aparelhos, public.avisos to authenticated;
grant all on public.aparelhos, public.avisos, public.cofre to service_role;
create policy dono on public.aparelhos for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy dono on public.avisos for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy ninguem on public.cofre for all to authenticated, anon using (false) with check (false);

-- Troca a agenda inteira de uma vez, sem repetir o que ja foi enviado.
create function public.guardar_avisos(lista jsonb) returns integer language plpgsql security invoker set search_path = '' as $$
declare n integer;
begin
  if jsonb_typeof(lista) <> 'array' or jsonb_array_length(lista) > 200 then raise exception 'lista invalida'; end if;
  delete from public.avisos where user_id = (select auth.uid()) and (enviado is null or enviado < now() - interval '90 days');
  insert into public.avisos (chave, quando, titulo, corpo)
    select x.chave, x.quando, x.titulo, x.corpo from jsonb_to_recordset(lista) as x(chave text, quando timestamptz, titulo text, corpo text)
    on conflict (user_id, chave) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.guardar_avisos(jsonb) from public, anon;
grant execute on function public.guardar_avisos(jsonb) to authenticated;

insert into public.cofre values ('relogio', encode(extensions.gen_random_bytes(32), 'hex'));
select cron.schedule('capi-avisos', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://mzfsgrjesaitkmigkwqs.supabase.co/functions/v1/avisar',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-relogio', (select valor from public.cofre where nome = 'relogio')),
    body := '{"acao":"rodar"}'::jsonb, timeout_milliseconds := 30000)
  where exists (select 1 from public.avisos where enviado is null and quando <= now())
$$);

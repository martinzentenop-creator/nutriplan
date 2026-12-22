-- Límite diario de uso de la IA, para que nadie gaste el saldo de la clave de Claude.
-- Solo la función de servidor (service role) lee y escribe aquí: RLS activado SIN políticas.
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day     date not null,
  n       integer not null default 0,
  primary key (user_id, day)
);
create index if not exists ai_usage_day on public.ai_usage (day);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

-- Cuenta un uso y devuelve 'ok', 'user-limit' o 'total-limit'. El candado evita pasarse con pedidos simultáneos.
create or replace function public.consume_ai_quota(p_user uuid, p_user_limit integer, p_total_limit integer)
returns text language plpgsql set search_path = '' as $$
declare
  d date := (now() at time zone 'America/Santiago')::date;
begin
  perform pg_advisory_xact_lock(hashtext('ai_usage'));
  if coalesce((select n from public.ai_usage where user_id = p_user and day = d), 0) >= p_user_limit then return 'user-limit'; end if;
  if coalesce((select sum(n) from public.ai_usage where day = d), 0) >= p_total_limit then return 'total-limit'; end if;
  insert into public.ai_usage (user_id, day, n) values (p_user, d, 1)
    on conflict (user_id, day) do update set n = public.ai_usage.n + 1;
  return 'ok';
end $$;
revoke all on function public.consume_ai_quota(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_ai_quota(uuid, integer, integer) to service_role;
grant select, insert, update on public.ai_usage to service_role;

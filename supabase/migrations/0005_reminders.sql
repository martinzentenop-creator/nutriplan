-- Recordatorios por notificación (Web Push). Una fila por teléfono que los activó.
create table if not exists public.push_devices (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  -- Solo servicios de notificaciones conocidos: el servidor hace un POST a esta dirección.
  endpoint   text not null check (length(endpoint) <= 1000 and endpoint ~ '^https://(web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/'),
  p256dh     text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'),
  auth       text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'),
  tz         text not null check (length(tz) <= 60),
  prefs      jsonb not null check (jsonb_typeof(prefs) = 'object' and length(prefs::text) <= 500),
  sent       jsonb not null default '{}'::jsonb,   -- último envío de cada aviso; solo lo escribe el servidor
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint)
);
alter table public.push_devices enable row level security;
create policy "push_devices: dueño" on public.push_devices
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.push_devices from anon, authenticated;
grant select, delete on public.push_devices to authenticated;
grant insert (user_id, endpoint, p256dh, auth, tz, prefs, updated_at), update (user_id, endpoint, p256dh, auth, tz, prefs, updated_at) on public.push_devices to authenticated;
grant select, insert, update, delete on public.push_devices to service_role;

-- Rechaza zonas horarias inexistentes y deja como máximo 5 teléfonos por persona (sale el más antiguo).
create or replace function public.push_devices_guard() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform now() at time zone new.tz;
  if tg_op = 'INSERT' then
    delete from public.push_devices where id in (
      select id from public.push_devices where user_id = new.user_id and endpoint <> new.endpoint order by updated_at desc offset 4);
  end if;
  return new;
end $$;
revoke all on function public.push_devices_guard() from public, anon, authenticated;
create trigger push_devices_guard before insert or update of tz on public.push_devices for each row execute function public.push_devices_guard();

-- Claves con las que se firman los avisos. RLS activado SIN políticas: solo el servidor.
create table if not exists public.push_keys (
  id          integer primary key check (id = 1),
  public_key  text not null,
  private_key text not null
);
alter table public.push_keys enable row level security;
revoke all on public.push_keys from anon, authenticated;
grant select, insert on public.push_keys to service_role;

-- Marca un aviso como enviado; devuelve false si ya lo estaba. Con p_stamp nulo, borra la marca.
create or replace function public.claim_reminder(p_id uuid, p_key text, p_stamp text)
returns boolean language plpgsql set search_path = '' as $$
begin
  if p_stamp is null then
    update public.push_devices set sent = sent - p_key where id = p_id;
  else
    update public.push_devices set sent = sent || jsonb_build_object(p_key, p_stamp) where id = p_id and sent->>p_key is distinct from p_stamp;
  end if;
  return found;
end $$;
revoke all on function public.claim_reminder(uuid, text, text) from public, anon, authenticated;
grant execute on function public.claim_reminder(uuid, text, text) to service_role;

-- Clave interna entre la base y la función: se crea al azar aquí mismo y se guarda cifrada en Vault.
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'remind_key') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'remind_key', 'Clave interna de la función remind');
  end if;
end $$;
create or replace function public.check_remind_key(p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'remind_key' and decrypted_secret = p_key)
$$;
revoke all on function public.check_remind_key(text) from public, anon, authenticated;
grant execute on function public.check_remind_key(text) to service_role;

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- Cada 5 minutos, y solo si hay algún teléfono registrado. Cambia la dirección si usas otro proyecto de Supabase.
select cron.schedule('recordatorios', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://oubtfgcgmhjsankuyubx.supabase.co/functions/v1/remind',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-remind-key', (select decrypted_secret from vault.decrypted_secrets where name = 'remind_key')),
    timeout_milliseconds := 60000)
  where exists (select 1 from public.push_devices)
$$);
select cron.schedule('limpiar-historial-cron', '17 6 * * *', $$ delete from cron.job_run_details where end_time < now() - interval '3 days' $$);

-- Widget del iPhone. El widget recibe una clave al azar (aquí solo se guarda su huella) y muestra un código corto;
-- la persona escribe ese código en la app, con su sesión iniciada, y el widget queda unido a su cuenta.
create table if not exists public.widget_links (
  id         uuid primary key default gen_random_uuid(),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  code       text unique,
  code_until timestamptz,
  user_id    uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists widget_links_user on public.widget_links (user_id);
alter table public.widget_links enable row level security;
create policy "widget_links: ver los propios" on public.widget_links for select to authenticated using (user_id = (select auth.uid()));
create policy "widget_links: quitar los propios" on public.widget_links for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.widget_links from anon, authenticated;
grant select (id, user_id, created_at), delete on public.widget_links to authenticated;
grant select, insert, update, delete on public.widget_links to service_role;

-- Lo tocado en el widget que la app aún no recoge. Va aparte del registro del día para no pisar cambios que
-- el teléfono todavía no sube: la app los suma a lo suyo al abrirse. RLS activado SIN políticas: solo por funciones.
create table if not exists public.widget_changes (
  user_id uuid not null references auth.users(id) on delete cascade,
  day     date not null,
  water   integer not null default 0 check (water between -30 and 30),
  sup     jsonb not null default '{}'::jsonb check (jsonb_typeof(sup) = 'object' and length(sup::text) <= 4000),
  primary key (user_id, day)
);
alter table public.widget_changes enable row level security;
revoke all on public.widget_changes from anon, authenticated;
grant select, insert, update, delete on public.widget_changes to service_role;

-- La app une un widget con su código. Máximo 5 por persona (sale el más antiguo).
create or replace function public.link_widget(p_code text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); done boolean;
begin
  if me is null then return false; end if;
  update public.widget_links set user_id = me, code = null, code_until = null
    where code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) and user_id is null and code_until > now();
  done := found;
  if done then
    delete from public.widget_links where id in (select id from public.widget_links where user_id = me order by created_at desc offset 5);
  end if;
  return done;
end $$;
revoke all on function public.link_widget(text) from public, anon;
grant execute on function public.link_widget(text) to authenticated;

-- La app recoge lo tocado en el widget; al entregarlo se borra.
create or replace function public.take_widget_changes()
returns table (day date, water integer, sup jsonb) language sql security definer set search_path = '' as $$
  delete from public.widget_changes w where w.user_id = auth.uid() returning w.day, w.water, w.sup
$$;
revoke all on function public.take_widget_changes() from public, anon;
grant execute on function public.take_widget_changes() to authenticated;

-- El servidor anota un toque del widget.
create or replace function public.add_widget_change(p_user uuid, p_day date, p_water integer, p_sup jsonb)
returns void language sql set search_path = '' as $$
  insert into public.widget_changes as w (user_id, day, water, sup) values (p_user, p_day, greatest(-30, least(30, p_water)), p_sup)
  on conflict (user_id, day) do update set water = greatest(-30, least(30, w.water + excluded.water)), sup = w.sup || excluded.sup
$$;
revoke all on function public.add_widget_change(uuid, date, integer, jsonb) from public, anon, authenticated;
grant execute on function public.add_widget_change(uuid, date, integer, jsonb) to service_role;

select cron.schedule('limpiar-widgets', '41 6 * * *', $$
  delete from public.widget_links where user_id is null and created_at < now() - interval '2 days' $$);

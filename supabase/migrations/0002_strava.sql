-- Tokens de Strava: solo los lee y escribe la función de servidor (service role).
-- RLS activado SIN políticas: ni anon ni authenticated pueden tocar esta tabla desde la app.
create table if not exists public.strava_connections (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  athlete_id    bigint not null,
  access_token  text not null,
  refresh_token text not null,
  expires_at    bigint not null,
  scope         text,
  updated_at    timestamptz not null default now()
);
alter table public.strava_connections enable row level security;
revoke all on public.strava_connections from anon, authenticated;

-- NutriPlan: esquema inicial. Cada persona solo ve y modifica sus propios datos (RLS).

create table if not exists public.user_state (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null,            -- perfil, objetivos, pesos, alimentos propios, semana (ver MainPart)
  updated_at timestamptz not null default now()
);

create table if not exists public.day_logs (
  user_id    uuid not null references auth.users(id) on delete cascade,
  day        date not null,
  data       jsonb not null,            -- comidas, agua y marca de modificación `u`
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.user_state enable row level security;
alter table public.day_logs  enable row level security;

create policy "user_state: dueño" on public.user_state
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "day_logs: dueño" on public.day_logs
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create index if not exists day_logs_user_day_idx on public.day_logs (user_id, day desc);

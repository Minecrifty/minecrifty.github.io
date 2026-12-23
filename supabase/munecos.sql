-- Ejecutar en Supabase → SQL Editor (requiere setup.sql ya aplicado).
-- Muñecos de nieve de Navidad (nombre y adornos), una fila por cuenta -------------------
create table if not exists public.munecos (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  datos      jsonb not null default '[]' check (jsonb_typeof(datos) = 'array' and pg_column_size(datos) < 8192),
  updated_at timestamptz not null default now()
);
alter table public.munecos enable row level security;
grant select, insert, update on public.munecos to authenticated;

drop policy if exists "munecos_propios" on public.munecos;
create policy "munecos_propios" on public.munecos
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop trigger if exists munecos_touch on public.munecos;
create trigger munecos_touch before update on public.munecos
  for each row execute function public.touch_updated_at();

notify pgrst, 'reload schema';

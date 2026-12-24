-- Galería privada de skins (/skins/). Ejecutar en Supabase → SQL Editor (requiere setup.sql ya aplicado).
-- Se puede ejecutar más de una vez.

-- Cuentas con permiso de administrador. Nadie puede leer ni escribir esta tabla desde la web.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- ▼▼▼ CAMBIA el correo si tu cuenta de la web usa otro ▼▼▼
insert into public.admins (user_id)
select id from auth.users
 where lower(email) = lower('minecriftyyt@gmail.com') and email_confirmed_at is not null
on conflict do nothing;

create or replace function public.es_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.admins where user_id = auth.uid()); $$;

-- Solo devuelve filas si quien pregunta es administrador. No incluye correos.
create or replace function public.admin_skins()
returns table (username text, gamertag text, skin_url text)
language sql stable security definer set search_path = public
as $$
  select p.username, p.bedrock_gamertag, p.skin_url
    from public.profiles p
   where public.es_admin() and (p.bedrock_gamertag is not null or p.skin_url is not null)
   order by p.created_at desc;
$$;

revoke all on function public.es_admin() from public, anon;
revoke all on function public.admin_skins() from public, anon;
grant execute on function public.es_admin() to authenticated;
grant execute on function public.admin_skins() to authenticated;

notify pgrst, 'reload schema';

-- Comprobación: debe salir tu correo. Si sale vacío, el correo de arriba no es el de tu cuenta.
select u.email as administrador from public.admins a join auth.users u on u.id = a.user_id;

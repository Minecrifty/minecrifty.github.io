-- Cuentas sin correo (el correo al registrarse es opcional). Ejecutar en Supabase → SQL Editor. Se puede repetir.
-- Supabase exige un correo por cuenta, así que la web pone uno interno que no existe (@sin-correo.minecrifty.invalid).
-- Este disparador marca esos correos como confirmados al crear la cuenta, para que Supabase no intente enviarles nada.

create or replace function public.confirm_sin_correo()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if lower(new.email) like '%@sin-correo.minecrifty.invalid' then
    new.email_confirmed_at := coalesce(new.email_confirmed_at, now());
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_sin_correo on auth.users;
create trigger on_auth_user_sin_correo
  before insert on auth.users
  for each row execute function public.confirm_sin_correo();

-- La web pregunta esto antes de crear una cuenta sin correo
create or replace function public.sin_correo_listo()
returns boolean language sql stable as $$ select true; $$;

grant execute on function public.sin_correo_listo() to anon, authenticated;

notify pgrst, 'reload schema';

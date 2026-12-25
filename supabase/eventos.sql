-- Registro a eventos (/registrarse-evento/). Ejecutar en Supabase → SQL Editor (requiere setup.sql ya aplicado).
-- Se puede ejecutar más de una vez: no borra los registros.

-- Cupos de cada evento. Para cerrar un registro: update public.eventos set abierto = false where id = 'tictactoe';
create table if not exists public.eventos (
  id        text primary key,
  jugadores int not null,
  suplentes int not null,
  abierto   boolean not null default true
);
insert into public.eventos (id, jugadores, suplentes) values ('tictactoe', 32, 10)
on conflict (id) do nothing;

create table if not exists public.eventos_registros (
  evento     text not null references public.eventos (id),
  user_id    uuid not null references auth.users (id) on delete cascade,
  gamertag   text not null check (gamertag ~ '^[A-Za-z0-9][A-Za-z0-9 #]{0,19}$'),
  discord    text not null check (discord ~ '^[^[:cntrl:]<>]{2,37}$'),
  youtube    text check (youtube ~ '^https://(www\.)?(youtube\.com|youtu\.be)/[^[:space:]<>"]{1,150}$'),
  twitch     text check (twitch ~ '^https://(www\.)?twitch\.tv/[^[:space:]<>"]{1,80}$'),
  skin_url   text not null,
  created_at timestamptz not null default clock_timestamp(),
  primary key (evento, user_id)
);
-- Un mismo nametag no puede apuntarse dos veces al mismo evento
create unique index if not exists eventos_registros_nametag on public.eventos_registros (evento, lower(gamertag));

-- Las tablas no se tocan directamente desde la web: todo pasa por las funciones de abajo
alter table public.eventos enable row level security;
alter table public.eventos_registros enable row level security;
revoke all on public.eventos, public.eventos_registros from anon, authenticated;

create or replace function public.evento_estado(p_evento text)
returns table (jugadores int, suplentes int, max_jugadores int, max_suplentes int, abierto boolean, registrado boolean)
language sql stable security definer set search_path = public
as $$
  select least(n.total, e.jugadores)::int,
         greatest(n.total - e.jugadores, 0)::int,
         e.jugadores, e.suplentes, e.abierto,
         exists (select 1 from public.eventos_registros r where r.evento = e.id and r.user_id = auth.uid())
    from public.eventos e,
         lateral (select count(*) as total from public.eventos_registros r where r.evento = e.id) n
   where e.id = p_evento and auth.uid() is not null;
$$;

-- Los primeros en registrarse son jugadores; los siguientes, suplentes. Si alguien se da de baja, los demás suben.
create or replace function public.evento_jugadores(p_evento text)
returns table (puesto int, suplente boolean, es_mio boolean, gamertag text, discord text, youtube text, twitch text, skin_url text)
language sql stable security definer set search_path = public
as $$
  select t.puesto, t.puesto > e.jugadores, t.user_id = auth.uid(), t.gamertag, t.discord, t.youtube, t.twitch, t.skin_url
    from (select r.*, row_number() over (order by r.created_at, r.user_id)::int as puesto
            from public.eventos_registros r where r.evento = p_evento) t
    join public.eventos e on e.id = t.evento
   where auth.uid() is not null
   order by t.puesto;
$$;

-- Registra o actualiza (conservando el puesto). Devuelve el puesto.
create or replace function public.evento_registrar(p_evento text, p_gamertag text, p_discord text, p_youtube text, p_twitch text, p_skin_url text)
returns int
language plpgsql security definer set search_path = public
as $$
declare
  e public.eventos;
  mio boolean;
  n int;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  -- el bloqueo pone en fila los registros simultáneos: nunca se pasa del cupo
  select * into e from public.eventos where id = p_evento for update;
  if not found or not e.abierto then raise exception 'cerrado'; end if;
  if p_skin_url is null or p_skin_url !~ ('^https://[^/]+/storage/v1/object/public/skins/' || auth.uid()::text || '/') then
    raise exception 'skin';
  end if;
  mio := exists (select 1 from public.eventos_registros where evento = p_evento and user_id = auth.uid());
  if mio then
    update public.eventos_registros
       set gamertag = btrim(p_gamertag), discord = btrim(p_discord), youtube = nullif(p_youtube, ''), twitch = nullif(p_twitch, ''), skin_url = p_skin_url
     where evento = p_evento and user_id = auth.uid();
  else
    select count(*) into n from public.eventos_registros where evento = p_evento;
    if n >= e.jugadores + e.suplentes then raise exception 'lleno'; end if;
    insert into public.eventos_registros (evento, user_id, gamertag, discord, youtube, twitch, skin_url)
    values (p_evento, auth.uid(), btrim(p_gamertag), btrim(p_discord), nullif(p_youtube, ''), nullif(p_twitch, ''), p_skin_url);
  end if;
  return (select j.puesto from public.evento_jugadores(p_evento) j where j.es_mio);
end;
$$;

create or replace function public.evento_cancelar(p_evento text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  perform 1 from public.eventos where id = p_evento and abierto for update;
  if not found then raise exception 'cerrado'; end if;
  delete from public.eventos_registros where evento = p_evento and user_id = auth.uid();
end;
$$;

revoke all on function public.evento_estado(text), public.evento_jugadores(text),
  public.evento_registrar(text, text, text, text, text, text), public.evento_cancelar(text) from public, anon;
grant execute on function public.evento_estado(text), public.evento_jugadores(text),
  public.evento_registrar(text, text, text, text, text, text), public.evento_cancelar(text) to authenticated;

notify pgrst, 'reload schema';

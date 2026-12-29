-- Progreso de CriftyVerse (/progreso/). Ejecutar en Supabase → SQL Editor (requiere setup.sql y admin.sql ya aplicados).
-- Se puede ejecutar más de una vez: actualiza los textos y NO borra las casillas marcadas.

create table if not exists public.verse_objetivos (
  id               text primary key,
  categoria_orden  int  not null,
  categoria        text not null,
  orden            int  not null,
  texto            text not null,
  hecho            boolean not null default false,
  actualizado_en   timestamptz,
  actualizado_por  uuid references auth.users (id) on delete set null
);
-- Nadie toca la tabla directamente desde la web: todo pasa por las funciones de abajo
alter table public.verse_objetivos enable row level security;
revoke all on public.verse_objetivos from anon, authenticated;

insert into public.verse_objetivos (id, categoria_orden, categoria, orden, texto) values
  ('1-01', 1, 'Funcionamiento del evento', 1, 'Spawn.'),
  ('1-02', 1, 'Funcionamiento del evento', 2, 'Timer de espera para jugadores.'),
  ('1-03', 1, 'Funcionamiento del evento', 3, 'Minijuegos de espera.'),
  ('1-04', 1, 'Funcionamiento del evento', 4, 'Sistema de muerte.'),
  ('1-05', 1, 'Funcionamiento del evento', 5, 'Sistema de teletransportación.'),
  ('1-06', 1, 'Funcionamiento del evento', 6, 'Sistema de instrucciones.'),
  ('1-07', 1, 'Funcionamiento del evento', 7, 'Sistema de avisos.'),
  ('1-08', 1, 'Funcionamiento del evento', 8, 'Sistema de revivir.'),
  ('1-09', 1, 'Funcionamiento del evento', 9, 'Sistema de puntuación.'),
  ('1-10', 1, 'Funcionamiento del evento', 10, 'Sistema de rondas y ganadores.'),
  ('1-11', 1, 'Funcionamiento del evento', 11, 'Sistema de espectadores.'),
  ('1-12', 1, 'Funcionamiento del evento', 12, 'Sistema de reconexión.'),
  ('1-13', 1, 'Funcionamiento del evento', 13, 'Sistema de administración.'),
  ('1-14', 1, 'Funcionamiento del evento', 14, 'Sistema de finalización del evento.'),
  ('2-01', 2, 'Experiencia de los jugadores', 1, 'Hacer que CriftyVerse sea un evento único.'),
  ('2-02', 2, 'Experiencia de los jugadores', 2, 'Conseguir una experiencia de calidad.'),
  ('2-03', 2, 'Experiencia de los jugadores', 3, 'Crear animaciones y efectos visuales.'),
  ('2-04', 2, 'Experiencia de los jugadores', 4, 'Añadir efectos de sonido.'),
  ('2-05', 2, 'Experiencia de los jugadores', 5, 'Darle identidad propia a cada planeta.'),
  ('2-06', 2, 'Experiencia de los jugadores', 6, 'Crear transiciones interesantes entre mapas.'),
  ('2-07', 2, 'Experiencia de los jugadores', 7, 'Evitar tiempos muertos y momentos aburridos.'),
  ('2-08', 2, 'Experiencia de los jugadores', 8, 'Conseguir que las instrucciones sean claras.'),
  ('2-09', 2, 'Experiencia de los jugadores', 9, 'Hacer que todos tengan oportunidades de participar.'),
  ('2-10', 2, 'Experiencia de los jugadores', 10, 'Crear eliminaciones entretenidas.'),
  ('2-11', 2, 'Experiencia de los jugadores', 11, 'Añadir momentos inesperados.'),
  ('2-12', 2, 'Experiencia de los jugadores', 12, 'Conseguir que los jugadores quieran volver.'),
  ('3-01', 3, 'Calidad y estabilidad', 1, 'Verificar errores.'),
  ('3-02', 3, 'Calidad y estabilidad', 2, 'Arreglar errores.'),
  ('3-03', 3, 'Calidad y estabilidad', 3, 'Optimizar el rendimiento.'),
  ('3-04', 3, 'Calidad y estabilidad', 4, 'Evitar lag.'),
  ('3-05', 3, 'Calidad y estabilidad', 5, 'Detectar bugs y ventajas injustas.'),
  ('3-06', 3, 'Calidad y estabilidad', 6, 'Verificar la compatibilidad entre addons.'),
  ('3-07', 3, 'Calidad y estabilidad', 7, 'Probar el evento con varios jugadores.'),
  ('3-08', 3, 'Calidad y estabilidad', 8, 'Comprobar que los sistemas no interfieran entre sí.'),
  ('3-09', 3, 'Calidad y estabilidad', 9, 'Preparar soluciones para problemas durante el evento.'),
  ('3-10', 3, 'Calidad y estabilidad', 10, 'Crear copias de seguridad.'),
  ('4-01', 4, 'Impacto y reconocimiento', 1, 'Crear una identidad visual reconocible.'),
  ('4-02', 4, 'Impacto y reconocimiento', 2, 'Conseguir que los jugadores compartan sus experiencias.'),
  ('4-03', 4, 'Impacto y reconocimiento', 3, 'Crear momentos memorables y grabables.'),
  ('4-04', 4, 'Impacto y reconocimiento', 4, 'Conseguir que se hable de CriftyVerse fuera del evento.'),
  ('4-05', 4, 'Impacto y reconocimiento', 5, 'Preparar futuras ediciones.'),
  ('4-06', 4, 'Impacto y reconocimiento', 6, 'Fortalecer la comunidad alrededor del evento.'),
  ('4-07', 4, 'Impacto y reconocimiento', 7, 'Consolidar la identidad de Minecrifty.'),
  ('5-01', 5, 'Organización', 1, 'Definir las reglas.'),
  ('5-02', 5, 'Organización', 2, 'Definir la duración del evento.'),
  ('5-03', 5, 'Organización', 3, 'Establecer la cantidad de participantes.'),
  ('5-04', 5, 'Organización', 4, 'Organizar al equipo de administradores.'),
  ('5-05', 5, 'Organización', 5, 'Preparar instrucciones para los participantes.'),
  ('5-06', 5, 'Organización', 6, 'Organizar horarios y anuncios.'),
  ('5-07', 5, 'Organización', 7, 'Definir cómo actuar ante desconexiones.'),
  ('5-08', 5, 'Organización', 8, 'Definir cómo actuar ante fallos técnicos.'),
  ('5-09', 5, 'Organización', 9, 'Realizar un evento de prueba.'),
  ('5-10', 5, 'Organización', 10, 'Preparar el lanzamiento oficial.')
on conflict (id) do update
  set categoria_orden = excluded.categoria_orden, categoria = excluded.categoria,
      orden = excluded.orden, texto = excluded.texto;

-- Lista completa. A quien no es administrador no le devuelve nada: le da error de permiso.
create or replace function public.verse_lista()
returns table (id text, categoria_orden int, categoria text, orden int, texto text, hecho boolean)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not public.es_admin() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  return query
    select o.id, o.categoria_orden, o.categoria, o.orden, o.texto, o.hecho
      from public.verse_objetivos o order by o.categoria_orden, o.orden;
end;
$$;

-- Marca o desmarca un objetivo (se envía el estado deseado, así repetir la petición no lo invierte)
create or replace function public.verse_marcar(p_id text, p_hecho boolean)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.es_admin() then raise exception 'sin_permiso' using errcode = '42501'; end if;
  update public.verse_objetivos o
     set hecho = p_hecho, actualizado_en = now(), actualizado_por = auth.uid()
   where o.id = p_id;
  if not found then raise exception 'no_existe'; end if;
end;
$$;

revoke all on function public.verse_lista(), public.verse_marcar(text, boolean) from public, anon;
grant execute on function public.verse_lista(), public.verse_marcar(text, boolean) to authenticated;

notify pgrst, 'reload schema';

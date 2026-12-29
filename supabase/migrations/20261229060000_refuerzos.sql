-- Refuerzos de seguridad, después de revisar todo el proyecto.

-- 1. Cupo por cuenta. El registro es abierto y la base es una sola: nadie puede llenarla.
-- Diez años de uso intenso son unas 40.000 filas de pocos bytes.
create function privado.cupo() returns trigger
language plpgsql set search_path = '' as $$
declare u uuid; filas bigint; bytes bigint;
begin
  for u in select distinct n.usuario from nuevas n loop
    select count(*), coalesce(sum(pg_column_size(e.datos)), 0) into filas, bytes from public.elementos e where e.usuario = u;
    if filas > 40000 or bytes > 20000000 then raise exception 'cupo de la cuenta completo' using errcode = '54000'; end if;
  end loop;
  return null;
end $$;
revoke all on function privado.cupo from public;
create trigger elementos_cupo_alta after insert on public.elementos referencing new table as nuevas
for each statement execute function privado.cupo();
create trigger elementos_cupo_cambio after update on public.elementos referencing new table as nuevas
for each statement execute function privado.cupo();

-- 2. Quien consiga el código del widget no puede guardar datos que rompan la app: cada fila
-- tiene que tener la forma de una actividad o de un registro (src/datos.ts).
create function privado.fila_del_widget(c jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(c -> 'datos') = 'object' and case
    when c ->> 'clave' ~ '^actividad\|[A-Za-z0-9-]{1,60}$' then
      c #>> '{datos,id}' = substr(c ->> 'clave', 11)
      and jsonb_typeof(c #> '{datos,titulo}') = 'string' and c #>> '{datos,titulo}' ~ '\S'
      and jsonb_typeof(c #> '{datos,desde}') = 'string' and c #>> '{datos,desde}' ~ '^(\d{4}-\d\d-\d\d)?$'
      and coalesce(c #>> '{datos,hasta}', '') ~ '^(\d{4}-\d\d-\d\d)?$'
      and coalesce(c #>> '{datos,hora}', '') ~ '^(([01]\d|2[0-3]):[0-5]\d)?$'
      and coalesce(jsonb_typeof(c #> '{datos,dias}'), 'array') = 'array'
    when c ->> 'clave' ~ '^registro\|[A-Za-z0-9-]{1,60}\|\d{4}-\d\d-\d\d$' then
      coalesce(c #>> '{datos,estado}', 'hecha') in ('hecha', 'sin-hacer', 'movida', 'borrada')
      and (c #> '{datos,campos}' is null or (jsonb_typeof(c #> '{datos,campos,titulo}') = 'string' and coalesce(c #>> '{datos,campos,hora}', '') ~ '^(([01]\d|2[0-3]):[0-5]\d)?$'))
  end, false)
$$;
revoke all on function privado.fila_del_widget from public;

create or replace function public.widget_guardar(p_clave text, p_cambios jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.usuario_del_widget(p_clave);
begin
  if jsonb_typeof(p_cambios) is distinct from 'array' or jsonb_array_length(p_cambios) not between 1 and 10
    or exists (select 1 from jsonb_array_elements(p_cambios) c where not privado.fila_del_widget(c))
  then raise exception 'cambios no válidos' using errcode = '22023'; end if;
  insert into public.elementos (usuario, clave, datos) select u, c ->> 'clave', c -> 'datos' from jsonb_array_elements(p_cambios) c
  on conflict (usuario, clave) do update set datos = excluded.datos;
end $$;

-- 3. Los borrados no pasan por las reglas de acceso de Realtime: al eliminar una cuenta, los demás
-- verían los identificadores de sus filas. La app nunca borra filas, así que no se transmiten.
alter publication supabase_realtime set (publish = 'insert, update');

-- 4. Lo que se cree de ahora en más nace cerrado, y cada permiso se da a propósito.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;

-- 5. Detalles
alter table privado.avisos_enviados enable row level security; -- ya no se llega desde afuera; es una segunda traba
revoke all on function public.elementos_sellar from public, anon, authenticated;
alter table public.dispositivos add check (length(zona) <= 64);

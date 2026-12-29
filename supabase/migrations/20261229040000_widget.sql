-- El widget del iPhone corre en Scriptable, sin la sesión de la cuenta. Usa una clave propia, que
-- solo sirve para leer y anotar actividades. Se guarda su huella, y crear otra anula la anterior.
create table public.widget_claves (
  usuario uuid primary key references auth.users on delete cascade,
  huella text not null unique,
  creada timestamptz not null default now()
);
alter table public.widget_claves enable row level security;
revoke all on public.widget_claves from anon, authenticated;
grant select (usuario, creada), delete on public.widget_claves to authenticated;
create policy "cada quien ve si tiene widget" on public.widget_claves
  for select to authenticated using (usuario = (select auth.uid()));
create policy "cada quien anula su widget" on public.widget_claves
  for delete to authenticated using (usuario = (select auth.uid()));

create function public.widget_crear() returns text
language plpgsql security definer set search_path = '' as $$
declare nueva text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if (select auth.uid()) is null then raise exception 'sin sesión'; end if;
  insert into public.widget_claves (usuario, huella) values ((select auth.uid()), encode(extensions.digest(nueva, 'sha256'), 'hex'))
  on conflict (usuario) do update set huella = excluded.huella, creada = now();
  return nueva;
end $$;

create function privado.usuario_del_widget(p_clave text) returns uuid
language plpgsql stable set search_path = '' as $$
declare u uuid;
begin
  select usuario into u from public.widget_claves where huella = encode(extensions.digest(p_clave, 'sha256'), 'hex');
  if u is null then raise exception 'clave anulada' using errcode = '42501'; end if;
  return u;
end $$;

create function public.widget_traer(p_clave text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u uuid := privado.usuario_del_widget(p_clave);
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('clave', e.clave, 'datos', e.datos)), '[]') from public.elementos e
    where e.usuario = u and e.datos is not null
      and (e.clave like 'actividad|%' or e.clave like 'categoria|%' or (e.clave like 'registro|%' and right(e.clave, 10) >= to_char(now() - interval '2 days', 'YYYY-MM-DD'))));
end $$;

create function public.widget_guardar(p_clave text, p_cambios jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare u uuid := privado.usuario_del_widget(p_clave);
begin
  if jsonb_typeof(p_cambios) is distinct from 'array' or jsonb_array_length(p_cambios) not between 1 and 10
    or exists (select 1 from jsonb_array_elements(p_cambios) c
      where (c ->> 'clave') is null or (c ->> 'clave') !~ '^(actividad\|[A-Za-z0-9-]{1,60}|registro\|[A-Za-z0-9-]{1,60}\|\d{4}-\d\d-\d\d)$' or jsonb_typeof(c -> 'datos') is distinct from 'object')
  then raise exception 'cambios no válidos' using errcode = '22023'; end if;
  insert into public.elementos (usuario, clave, datos) select u, c ->> 'clave', c -> 'datos' from jsonb_array_elements(p_cambios) c
  on conflict (usuario, clave) do update set datos = excluded.datos;
end $$;

revoke all on function privado.usuario_del_widget from public;
revoke all on function public.widget_crear, public.widget_traer, public.widget_guardar from public, anon, authenticated;
grant execute on function public.widget_crear to authenticated;
grant execute on function public.widget_traer, public.widget_guardar to anon;

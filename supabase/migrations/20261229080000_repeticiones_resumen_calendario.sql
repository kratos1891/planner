-- 1. Volver a entrar cancela el pedido de borrar la cuenta, pero solo si esa sesión se abrió después
-- de pedirlo: la que quedó abierta en otro dispositivo no cuenta.
create or replace function public.cancelar_baja() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.paso_dos() then return false; end if;
  delete from privado.bajas b where b.usuario = (select auth.uid()) and exists (
    select 1 from auth.sessions s where s.id::text = (select auth.jwt()) ->> 'session_id' and s.user_id = b.usuario and s.created_at > b.pedida);
  return found;
end $$;

-- 2. Las actividades de cada día, con las mismas reglas que `tocaEl` y `delDia` en src/datos.ts.
-- La usan los avisos, el resumen y el calendario.
create function privado.ocurrencias(p_usuario uuid, p_desde date, p_hasta date)
returns table (id text, fecha date, campos jsonb, estado text, tocada timestamptz)
language sql stable set search_path = '' as $$
  with actividades as (
    select substr(e.clave, 11) as id, e.datos, e.actualizado,
      case when pg_input_is_valid(e.datos ->> 'desde', 'date') then (e.datos ->> 'desde')::date end as desde,
      case when pg_input_is_valid(e.datos ->> 'hasta', 'date') then (e.datos ->> 'hasta')::date end as hasta,
      case when jsonb_typeof(e.datos -> 'dias') = 'array' and e.datos -> 'dias' <> '[]' then e.datos -> 'dias' end as dias,
      case when pg_input_is_valid(e.datos ->> 'cadaSemanas', 'int4') then greatest((e.datos ->> 'cadaSemanas')::int, 1) end as semanas,
      case when pg_input_is_valid(e.datos ->> 'cadaDias', 'int4') then nullif(greatest((e.datos ->> 'cadaDias')::int, 0), 0) end as cada_dias,
      case when pg_input_is_valid(e.datos ->> 'cadaMeses', 'int4') then nullif(greatest((e.datos ->> 'cadaMeses')::int, 0), 0) end as cada_meses,
      case when pg_input_is_valid(e.datos ->> 'puesto', 'int4') then nullif((e.datos ->> 'puesto')::int, 0) end as puesto,
      case when pg_input_is_valid(e.datos ->> 'delMes', 'int4') then (e.datos ->> 'delMes')::int end as del_mes
    from public.elementos e
    where e.usuario = p_usuario and e.clave like 'actividad|%' and jsonb_typeof(e.datos) = 'object'
  ), tocan as (
    select a.id, a.datos, a.actualizado, g::date as fecha
    from actividades a, generate_series(greatest(a.desde, p_desde), case
      when coalesce(a.dias::text, a.cada_dias::text, a.cada_meses::text) is null then least(a.desde, p_hasta)
      else least(coalesce(a.hasta, p_hasta), p_hasta) end, interval '1 day') g
    where a.desde is not null and case
      when a.dias is not null then a.dias @> to_jsonb(extract(dow from g)::int)
        and (date_trunc('week', g)::date - date_trunc('week', a.desde)::date) / 7 % coalesce(a.semanas, 1) = 0
      when a.cada_dias is not null then (g::date - a.desde) % a.cada_dias = 0
      when a.cada_meses is not null then
        ((extract(year from g) - extract(year from a.desde)) * 12 + extract(month from g) - extract(month from a.desde))::int % a.cada_meses = 0
        and case
          when a.puesto is null then extract(day from g) = least(coalesce(a.del_mes, extract(day from a.desde)), extract(day from date_trunc('month', g) + interval '1 month - 1 day'))
          when a.puesto < 0 then extract(dow from g) = extract(dow from a.desde) and extract(month from g + interval '7 days') <> extract(month from g)
          else extract(dow from g) = extract(dow from a.desde) and ceil(extract(day from g) / 7) = a.puesto end
      else true end
  )
  select t.id, t.fecha, coalesce(r.datos -> 'campos', t.datos), r.datos ->> 'estado', greatest(t.actualizado, r.actualizado)
  from tocan t
  left join public.elementos r on r.usuario = p_usuario and r.clave = 'registro|' || t.id || '|' || to_char(t.fecha, 'YYYY-MM-DD')
$$;

/** Lo que toca avisarle a una cuenta en este momento. `p_ahora` permite probarla con otra hora. */
create or replace function privado.avisos_de(p_usuario uuid, p_zona text, p_ahora timestamptz)
returns table (clave text, id text, titulo text, fecha text, hora text, faltan int, dias int)
language sql stable set search_path = '' as $$
  with reloj as (select p_ahora at time zone p_zona as ahora),
  perfil as (
    select case when jsonb_typeof(x.datos -> 'avisos') = 'array' then x.datos -> 'avisos' else '[1440, 720, 60]'::jsonb end as avisos,
      case when x.datos ? 'silencio' then (x.datos #>> '{silencio,desde}')::time else '23:00' end as desde,
      case when x.datos ? 'silencio' then (x.datos #>> '{silencio,hasta}')::time else '08:00' end as hasta
    from (select 1) uno left join public.elementos x on x.usuario = p_usuario and x.clave = 'perfil|yo'
  ),
  avisos as (
    select o.id, to_char(o.fecha, 'YYYY-MM-DD') as fecha, o.campos, o.tocada at time zone p_zona as tocada,
      o.campos ->> 'hora' as hora, m.minutos::int as minutos,
      o.fecha + (o.campos ->> 'hora')::time as inicio,
      o.fecha + (o.campos ->> 'hora')::time - make_interval(mins => m.minutos::int) as justo,
      p.desde, p.hasta
    from reloj cross join lateral privado.ocurrencias(p_usuario, ahora::date, ahora::date + 8) o cross join perfil p
    cross join lateral jsonb_array_elements_text(case when jsonb_typeof(o.campos -> 'avisos') = 'array' then o.campos -> 'avisos' else p.avisos end) m (minutos)
    where o.estado is null and o.campos ->> 'hora' ~ '^([01]\d|2[0-3]):[0-5]\d$'
  ),
  -- De noche espera a que termine el silencio, salvo que para entonces ya haya empezado
  corridos as (
    select v.*, case when fin < inicio then fin else justo end as momento from (
      select a.*, case
        when desde > hasta and justo::time >= desde then justo::date + 1 + hasta
        when desde > hasta and justo::time < hasta then justo::date + hasta
        when desde < hasta and justo::time >= desde and justo::time < hasta then justo::date + hasta
      end as fin from avisos a) v
  )
  select c.id || '|' || c.fecha || '|' || c.hora || '|' || c.minutos, c.id, c.campos ->> 'titulo', c.fecha, c.hora,
    greatest(0, round(extract(epoch from c.inicio - ahora) / 60))::int, c.fecha::date - ahora::date
  from corridos c, reloj
  where c.momento <= ahora and c.momento > ahora - interval '10 minutes'
    and (c.minutos = 0 or c.inicio > ahora)
    and date_trunc('minute', c.tocada) <= c.justo -- recién cargada o cambiada: ese aviso ya pasó
$$;

/** El resumen del día, si toca mandarlo ahora: cuánto queda por hacer hoy y lo primero. Un día vacío no avisa. */
create function privado.resumen_de(p_usuario uuid, p_zona text, p_ahora timestamptz)
returns table (clave text, total int, primeras jsonb)
language sql stable set search_path = '' as $$
  with reloj as (
    select ahora, ahora::date as hoy, ahora - (ahora::date + hora::time) as hace from (
      select p_ahora at time zone p_zona as ahora, case when x.datos ? 'resumen' then x.datos ->> 'resumen' else '08:00' end as hora
      from (select 1) uno left join public.elementos x on x.usuario = p_usuario and x.clave = 'perfil|yo'
    ) y where hora ~ '^([01]\d|2[0-3]):[0-5]\d$'
  ), lista as (
    select o.campos ->> 'titulo' as titulo, h.hora, row_number() over (order by h.hora nulls last, o.id) as n
    from reloj cross join lateral privado.ocurrencias(p_usuario, hoy, hoy) o
    cross join lateral (select case when o.campos ->> 'hora' ~ '^([01]\d|2[0-3]):[0-5]\d$' then o.campos ->> 'hora' end as hora) h
    where o.estado is null and hace >= interval '0' and hace < interval '10 minutes'
  )
  select 'resumen|' || (select to_char(hoy, 'YYYY-MM-DD') from reloj), count(*)::int,
    jsonb_agg(jsonb_build_object('titulo', titulo, 'hora', hora) order by n) filter (where n <= 3)
  from lista having count(*) > 0
$$;

create or replace function privado.revisar_avisos() returns void
language plpgsql set search_path = '' as $$
declare u record; nuevos jsonb; lote jsonb := '[]';
begin
  for u in select distinct on (d.usuario) d.usuario, d.zona from public.dispositivos d order by d.usuario, d.actualizado desc loop
    begin
      with tocan as (select * from privado.avisos_de(u.usuario, u.zona, now())),
      marcados as (insert into privado.avisos_enviados (usuario, clave) select u.usuario, t.clave from tocan t on conflict do nothing returning clave)
      -- Si coinciden dos avisos de lo mismo, sale uno
      select jsonb_agg(to_jsonb(x) || jsonb_build_object('usuario', u.usuario)) into nuevos from (
        select distinct on (t.id, t.fecha) t.id, t.titulo, t.fecha, t.hora, t.faltan, t.dias
        from tocan t join marcados m on m.clave = t.clave) x;
      lote := lote || coalesce(nuevos, '[]');

      with toca as (select * from privado.resumen_de(u.usuario, u.zona, now())),
      marcado as (insert into privado.avisos_enviados (usuario, clave) select u.usuario, t.clave from toca t on conflict do nothing returning clave)
      select jsonb_agg(jsonb_build_object('usuario', u.usuario, 'total', t.total, 'primeras', t.primeras)) into nuevos
      from toca t join marcado m on m.clave = t.clave;
      lote := lote || coalesce(nuevos, '[]');
    exception when others then
      raise warning 'avisos de %: %', u.usuario, sqlerrm; -- un dato roto de una cuenta no frena a las demás
    end;
  end loop;
  if lote <> '[]' then
    perform net.http_post(
      url := 'https://afgxyxxnobldqaxcesei.supabase.co/functions/v1/avisos',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-secreto', (select secreto from public.avisos_config)),
      body := jsonb_build_object('avisos', lote), timeout_milliseconds := 20000);
  end if;
  delete from privado.avisos_enviados where enviado < now() - interval '9 days';
end $$;

-- 3. Calendario. El enlace para ver el planner desde Google o el iPhone lleva una clave propia que solo
-- deja leer; se guarda su huella, y crear otro anula el anterior.
create table public.calendario_claves (
  usuario uuid primary key references auth.users (id) on delete cascade,
  huella text not null unique,
  zona text not null check (length(zona) <= 64),
  creada timestamptz not null default now()
);
-- Los calendarios de Google que se ven en el planner. La dirección es secreta: la usa la función `calendario`
-- y no se vuelve a mostrar. Solo de Google, para que nadie haga que el servidor le escriba a otro lado.
create table public.calendarios_google (
  id uuid primary key default gen_random_uuid(),
  usuario uuid not null references auth.users (id) on delete cascade,
  direccion text not null check (direccion ~ '^https://calendar\.google\.com/calendar/ical/[A-Za-z0-9%@._+-]{1,200}/(public|private-[A-Za-z0-9]{8,64})/(basic|full)\.ics$'),
  nombre text not null check (length(nombre) between 1 and 80),
  agregado timestamptz not null default now(),
  unique (usuario, direccion)
);
alter table public.calendario_claves enable row level security;
alter table public.calendarios_google enable row level security;
revoke all on public.calendario_claves, public.calendarios_google from anon, authenticated;
grant select (usuario, creada), delete on public.calendario_claves to authenticated;
grant select (id, usuario, nombre, agregado), delete on public.calendarios_google to authenticated;
grant select, insert on public.calendarios_google to service_role;
create policy "cada quien ve si tiene enlace" on public.calendario_claves for select to authenticated using (usuario = (select auth.uid()));
create policy "cada quien anula su enlace" on public.calendario_claves for delete to authenticated using (usuario = (select auth.uid()));
create policy "cada quien ve sus calendarios" on public.calendarios_google for select to authenticated using (usuario = (select auth.uid()));
create policy "cada quien quita sus calendarios" on public.calendarios_google for delete to authenticated using (usuario = (select auth.uid()));
create policy "con el segundo paso" on public.calendario_claves as restrictive
  to authenticated using ((select privado.paso_dos())) with check ((select privado.paso_dos()));
create policy "con el segundo paso" on public.calendarios_google as restrictive
  to authenticated using ((select privado.paso_dos())) with check ((select privado.paso_dos()));

create function privado.cinco_calendarios() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.calendarios_google g where g.usuario = new.usuario) >= 5 then raise exception 'ya hay cinco calendarios' using errcode = '54000'; end if;
  return new;
end $$;
create trigger calendarios_google_tope before insert on public.calendarios_google for each row execute function privado.cinco_calendarios();

create function public.calendario_crear(p_zona text) returns text
language plpgsql security definer set search_path = '' as $$
declare nueva text := encode(extensions.gen_random_bytes(24), 'hex');
begin
  if (select auth.uid()) is null or not privado.paso_dos() then raise exception 'sin sesión' using errcode = '42501'; end if;
  perform now() at time zone p_zona; -- falla si la zona no existe
  insert into public.calendario_claves (usuario, huella, zona) values ((select auth.uid()), encode(extensions.digest(nueva, 'sha256'), 'hex'), p_zona)
  on conflict (usuario) do update set huella = excluded.huella, zona = excluded.zona, creada = now();
  return nueva;
end $$;

/** Lo que muestra el enlace: un mes para atrás y seis para adelante. Nulo si la clave no vale. */
create function public.calendario_ver(p_clave text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select (select coalesce(jsonb_agg(jsonb_build_object(
      'id', o.id, 'fecha', o.fecha, 'titulo', o.campos ->> 'titulo', 'hecha', o.estado = 'hecha', 'tocada', o.tocada,
      'inicio', case when o.campos ->> 'hora' ~ '^([01]\d|2[0-3]):[0-5]\d$' then (o.fecha + (o.campos ->> 'hora')::time) at time zone c.zona end,
      'minutos', case when jsonb_typeof(o.campos -> 'minutos') = 'number' then o.campos -> 'minutos' end,
      'enlace', o.campos ->> 'enlace', 'notas', o.campos ->> 'notas') order by o.fecha, o.id), '[]')
    from (select (now() at time zone c.zona)::date as hoy) d cross join lateral privado.ocurrencias(c.usuario, hoy - 31, hoy + 184) o
    where o.estado is null or o.estado = 'hecha')
  from public.calendario_claves c where c.huella = encode(extensions.digest(p_clave, 'sha256'), 'hex')
$$;

/** Quién pide, si la sesión está completa. La usa la función `calendario` antes de trabajar con la llave del servidor. */
create function public.quien_soy() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or not privado.paso_dos() then raise exception 'sin sesión' using errcode = '42501'; end if;
  return (select auth.uid());
end $$;

-- 4. El widget tampoco puede guardar mal lo nuevo: notas, pasos y formas de repetir.
create function privado.son_pasos(p jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select p is null or (jsonb_typeof(p) = 'array' and not exists (
    select 1 from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else '[]' end) x where jsonb_typeof(x -> 'texto') is distinct from 'string'))
$$;

create or replace function privado.fila_del_widget(c jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(c -> 'datos') = 'object' and case
    when c ->> 'clave' ~ '^actividad\|[A-Za-z0-9-]{1,60}$' then
      c #>> '{datos,id}' = substr(c ->> 'clave', 11)
      and jsonb_typeof(c #> '{datos,titulo}') = 'string' and c #>> '{datos,titulo}' ~ '\S'
      and jsonb_typeof(c #> '{datos,desde}') = 'string' and c #>> '{datos,desde}' ~ '^(\d{4}-\d\d-\d\d)?$'
      and coalesce(c #>> '{datos,hasta}', '') ~ '^(\d{4}-\d\d-\d\d)?$'
      and coalesce(c #>> '{datos,hora}', '') ~ '^(([01]\d|2[0-3]):[0-5]\d)?$'
      and coalesce(jsonb_typeof(c #> '{datos,dias}'), 'array') = 'array'
      and not exists (select 1 from unnest(array['cadaSemanas', 'cadaDias', 'cadaMeses', 'puesto', 'delMes']) k
        where coalesce(c -> 'datos' ->> k, '1') !~ '^(-1|[1-9]\d{0,2})$' or coalesce(jsonb_typeof(c -> 'datos' -> k), 'number') <> 'number')
      and coalesce(jsonb_typeof(c #> '{datos,notas}'), 'string') = 'string' and privado.son_pasos(c #> '{datos,pasos}')
    when c ->> 'clave' ~ '^registro\|[A-Za-z0-9-]{1,60}\|\d{4}-\d\d-\d\d$' then
      coalesce(c #>> '{datos,estado}', 'hecha') in ('hecha', 'sin-hacer', 'movida', 'borrada')
      and (c #> '{datos,campos}' is null or (jsonb_typeof(c #> '{datos,campos,titulo}') = 'string' and coalesce(c #>> '{datos,campos,hora}', '') ~ '^(([01]\d|2[0-3]):[0-5]\d)?$'
        and coalesce(jsonb_typeof(c #> '{datos,campos,notas}'), 'string') = 'string' and privado.son_pasos(c #> '{datos,campos,pasos}')))
  end, false)
$$;
revoke all on all functions in schema privado from public;
revoke all on function public.calendario_crear, public.calendario_ver, public.quien_soy from public, anon, authenticated;
grant execute on function public.calendario_crear, public.quien_soy to authenticated;
grant execute on function public.calendario_ver to anon;

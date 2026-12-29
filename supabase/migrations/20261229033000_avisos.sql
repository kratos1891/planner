-- Avisos antes de cada actividad. Cada minuto se calcula qué toca avisar y, solo si hay algo,
-- se llama a la función `avisos`, que lo manda a los dispositivos de esa cuenta.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Dónde avisar. El destino se limita a los servicios de los navegadores: la función le escribe.
create table public.dispositivos (
  destino text primary key check (length(destino) <= 1000 and destino ~ '^https://(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com)/'),
  usuario uuid not null references auth.users on delete cascade,
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  zona text not null,
  sitio text not null check (length(sitio) <= 300 and sitio ~ '^https?://'),
  actualizado timestamptz not null default now()
);
create index dispositivos_usuario on public.dispositivos (usuario);
alter table public.dispositivos enable row level security;
revoke all on public.dispositivos from anon, authenticated;
grant select, delete on public.dispositivos to authenticated;
grant select, delete on public.dispositivos to service_role;
create policy "cada quien ve sus dispositivos" on public.dispositivos
  for select to authenticated using (usuario = (select auth.uid()));
create policy "cada quien quita sus dispositivos" on public.dispositivos
  for delete to authenticated using (usuario = (select auth.uid()));

-- Si en el mismo navegador entra otra cuenta, el dispositivo pasa a ser de ella.
create function public.registrar_dispositivo(destino text, p256dh text, auth text, zona text, sitio text) returns void
language plpgsql security definer set search_path = '' as $$
declare yo uuid := (select auth.uid());
begin
  if yo is null then raise exception 'sin sesión'; end if;
  perform now() at time zone registrar_dispositivo.zona; -- falla si la zona no existe
  insert into public.dispositivos as d (destino, usuario, p256dh, auth, zona, sitio)
  values (registrar_dispositivo.destino, yo, registrar_dispositivo.p256dh, registrar_dispositivo.auth, registrar_dispositivo.zona, registrar_dispositivo.sitio)
  on conflict on constraint dispositivos_pkey do update
    set usuario = excluded.usuario, p256dh = excluded.p256dh, auth = excluded.auth, zona = excluded.zona, sitio = excluded.sitio, actualizado = now();
  delete from public.dispositivos d where d.usuario = yo and d.destino not in
    (select x.destino from public.dispositivos x where x.usuario = yo order by x.actualizado desc limit 10);
end $$;
revoke all on function public.registrar_dispositivo from public, anon;
grant execute on function public.registrar_dispositivo to authenticated;

-- Las claves para firmar los avisos las crea la función la primera vez; no salen de acá.
create table public.avisos_config (
  id boolean primary key default true check (id),
  secreto text not null default encode(extensions.gen_random_bytes(32), 'hex'),
  claves jsonb
);
insert into public.avisos_config default values;
alter table public.avisos_config enable row level security;
revoke all on public.avisos_config from anon, authenticated;
grant select, update on public.avisos_config to service_role;

create schema if not exists privado;
revoke all on schema privado from public;
create table privado.avisos_enviados (
  usuario uuid not null references auth.users on delete cascade,
  clave text not null,
  enviado timestamptz not null default now(),
  primary key (usuario, clave)
);

/** Lo que toca avisarle a una cuenta en este momento. `p_ahora` permite probarla con otra hora. */
create function privado.avisos_de(p_usuario uuid, p_zona text, p_ahora timestamptz)
returns table (clave text, id text, titulo text, fecha text, hora text, faltan int, dias int)
language sql stable set search_path = '' as $$
  with reloj as (select p_ahora at time zone p_zona as ahora),
  perfil as (
    select case when jsonb_typeof(x.datos -> 'avisos') = 'array' then x.datos -> 'avisos' else '[1440, 720, 60]'::jsonb end as avisos,
      case when x.datos ? 'silencio' then (x.datos #>> '{silencio,desde}')::time else '23:00' end as desde,
      case when x.datos ? 'silencio' then (x.datos #>> '{silencio,hasta}')::time else '08:00' end as hasta
    from (select 1) uno left join public.elementos x on x.usuario = p_usuario and x.clave = 'perfil|yo'
  ),
  -- Las mismas reglas que `delDia` en src/datos.ts
  ocurrencias as (
    select a.id, d.fecha, coalesce(r.datos -> 'campos', a.datos) as campos,
      greatest(a.actualizado, r.actualizado) at time zone p_zona as tocada
    from (select substr(e.clave, 11) as id, e.datos, e.actualizado from public.elementos e
      where e.usuario = p_usuario and e.clave like 'actividad|%' and jsonb_typeof(e.datos) = 'object') a
    cross join (select to_char(g, 'YYYY-MM-DD') as fecha, extract(dow from g)::int as dia
      from reloj, generate_series(ahora::date, ahora::date + 8, interval '1 day') g) d
    left join public.elementos r on r.usuario = p_usuario and r.clave = 'registro|' || a.id || '|' || d.fecha
    where r.datos ->> 'estado' is null
      and case when jsonb_typeof(a.datos -> 'dias') = 'array'
        then d.fecha >= a.datos ->> 'desde' and (coalesce(a.datos ->> 'hasta', '') = '' or d.fecha <= a.datos ->> 'hasta') and a.datos -> 'dias' @> to_jsonb(d.dia)
        else d.fecha = a.datos ->> 'desde' end
  ),
  avisos as (
    select o.*, o.campos ->> 'hora' as hora, m.minutos::int as minutos,
      (o.fecha || ' ' || (o.campos ->> 'hora'))::timestamp as inicio,
      (o.fecha || ' ' || (o.campos ->> 'hora'))::timestamp - make_interval(mins => m.minutos::int) as justo,
      p.desde, p.hasta
    from ocurrencias o cross join perfil p
    cross join lateral jsonb_array_elements_text(case when jsonb_typeof(o.campos -> 'avisos') = 'array' then o.campos -> 'avisos' else p.avisos end) m (minutos)
    where o.campos ->> 'hora' ~ '^([01]\d|2[0-3]):[0-5]\d$'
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

create function privado.revisar_avisos() returns void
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
revoke all on all functions in schema privado from public;

select cron.schedule('avisos', '* * * * *', 'select privado.revisar_avisos()');
select cron.schedule('limpiar-historial-cron', '17 4 * * *', $$delete from cron.job_run_details where end_time < now() - interval '2 days'$$);

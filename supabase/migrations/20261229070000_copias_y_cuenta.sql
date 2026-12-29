-- Copias automáticas. Un borrado llega a todos los dispositivos y el plan gratis de Supabase no guarda
-- copias: cada noche se guarda cómo quedó cada cuenta que tuvo cambios, y desde Perfil se puede volver.
create table public.copias (
  usuario uuid not null references auth.users (id) on delete cascade,
  creada timestamptz not null default now(),
  actividades int not null,
  datos jsonb not null, -- clave → datos, como en elementos y sin lo borrado
  primary key (usuario, creada)
);

-- Solo se leen: ni quien entre a la cuenta puede cambiarlas o borrarlas.
revoke all on public.copias from anon, authenticated;
grant select on public.copias to authenticated;
alter table public.copias enable row level security;
create policy "cada quien ve sus copias" on public.copias
  for select to authenticated using ((select auth.uid()) = usuario);

create function privado.guardar_copias() returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.copias (usuario, actividades, datos)
  select e.usuario, count(*) filter (where e.clave like 'actividad|%'), jsonb_object_agg(e.clave, e.datos)
  from public.elementos e
  where e.datos is not null and e.usuario in (
    select x.usuario from public.elementos x group by x.usuario
    having max(x.actualizado) > coalesce((select max(c.creada) from public.copias c where c.usuario = x.usuario), '-infinity'))
  group by e.usuario;

  -- Quedan las últimas 14 y la primera de cada mes por medio año, sin pasar de 10 MB por cuenta.
  delete from public.copias c using (
    select usuario, creada,
      row_number() over reciente as puesto,
      sum(pg_column_size(datos)) over reciente as bytes,
      row_number() over (partition by usuario, date_trunc('month', creada at time zone 'UTC') order by creada) as del_mes
    from public.copias window reciente as (partition by usuario order by creada desc)
  ) x
  where c.usuario = x.usuario and c.creada = x.creada and x.puesto > 1
    and (x.bytes > 10000000 or (x.puesto > 14 and (x.del_mes > 1 or x.creada < now() - interval '6 months')));
end $$;
revoke all on function privado.guardar_copias from public;

select cron.schedule('copias', '0 7 * * *', 'select privado.guardar_copias()'); -- las 4 de la mañana en Uruguay
select privado.guardar_copias();

-- Segundo paso al entrar. Es opcional: quien lo activó solo llega a sus datos después de escribir el
-- código. Se controla acá, y no solo en la app, para que no alcance con saber la contraseña.
create function privado.paso_dos() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
    or not exists (select 1 from auth.mfa_factors f where f.user_id = (select auth.uid()) and f.status = 'verified')
$$;
revoke all on function privado.paso_dos from public;
grant usage on schema privado to authenticated; -- la API no publica este esquema; hace falta para usar la función en las reglas
grant execute on function privado.paso_dos to authenticated;

create policy "con el segundo paso" on public.elementos as restrictive
  to authenticated using ((select privado.paso_dos())) with check ((select privado.paso_dos()));
create policy "con el segundo paso" on public.copias as restrictive
  to authenticated using ((select privado.paso_dos())) with check ((select privado.paso_dos()));
create policy "con el segundo paso" on public.dispositivos as restrictive
  to authenticated using ((select privado.paso_dos())) with check ((select privado.paso_dos()));
create policy "con el segundo paso" on public.widget_claves as restrictive
  to authenticated using ((select privado.paso_dos())) with check ((select privado.paso_dos()));

create or replace function public.widget_crear() returns text
language plpgsql security definer set search_path = '' as $$
declare nueva text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if (select auth.uid()) is null or not privado.paso_dos() then raise exception 'sin sesión' using errcode = '42501'; end if;
  insert into public.widget_claves (usuario, huella) values ((select auth.uid()), encode(extensions.digest(nueva, 'sha256'), 'hex'))
  on conflict (usuario) do update set huella = excluded.huella, creada = now();
  return nueva;
end $$;

create or replace function public.registrar_dispositivo(destino text, p256dh text, auth text, zona text, sitio text) returns void
language plpgsql security definer set search_path = '' as $$
declare yo uuid := (select auth.uid());
begin
  if yo is null or not privado.paso_dos() then raise exception 'sin sesión' using errcode = '42501'; end if;
  perform now() at time zone registrar_dispositivo.zona; -- falla si la zona no existe
  insert into public.dispositivos as d (destino, usuario, p256dh, auth, zona, sitio)
  values (registrar_dispositivo.destino, yo, registrar_dispositivo.p256dh, registrar_dispositivo.auth, registrar_dispositivo.zona, registrar_dispositivo.sitio)
  on conflict on constraint dispositivos_pkey do update
    set usuario = excluded.usuario, p256dh = excluded.p256dh, auth = excluded.auth, zona = excluded.zona, sitio = excluded.sitio, actualizado = now();
  delete from public.dispositivos d where d.usuario = yo and d.destino not in
    (select x.destino from public.dispositivos x where x.usuario = yo order by x.actualizado desc limit 10);
end $$;

-- Borrar la cuenta. Espera siete días: si la pidió otro con tu sesión abierta, o te arrepentís,
-- alcanza con volver a entrar. Al borrarse se va todo lo de la cuenta, también sus copias.
create table privado.bajas (
  usuario uuid primary key references auth.users (id) on delete cascade,
  pedida timestamptz not null default now()
);
alter table privado.bajas enable row level security;

create function public.pedir_baja() returns void
language plpgsql security definer set search_path = '' as $$
declare yo uuid := (select auth.uid());
begin
  if yo is null or not privado.paso_dos() then raise exception 'sin sesión' using errcode = '42501'; end if;
  insert into privado.bajas (usuario) values (yo) on conflict do nothing;
  delete from public.dispositivos d where d.usuario = yo;
  delete from public.widget_claves w where w.usuario = yo;
end $$;

/** Al volver a entrar. Dice si había un pedido. */
create function public.cancelar_baja() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.paso_dos() then return false; end if;
  delete from privado.bajas b where b.usuario = (select auth.uid());
  return found;
end $$;

create function privado.borrar_cuentas() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users u where u.id in (select b.usuario from privado.bajas b where b.pedida < now() - interval '7 days')
$$;
revoke all on function public.pedir_baja, public.cancelar_baja, privado.borrar_cuentas from public, anon, authenticated;
grant execute on function public.pedir_baja, public.cancelar_baja to authenticated;
select cron.schedule('borrar-cuentas', '20 7 * * *', 'select privado.borrar_cuentas()');

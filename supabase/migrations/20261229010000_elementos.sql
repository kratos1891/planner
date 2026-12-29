-- Todo lo del planner se guarda por elemento: "actividad|id", "registro|id|fecha",
-- "categoria|id", "meta|id", "entreno|id". `datos` nulo significa borrado, para que
-- los otros dispositivos se enteren.
create table public.elementos (
  usuario uuid not null default auth.uid() references auth.users (id) on delete cascade,
  clave text not null check (length(clave) <= 200),
  datos jsonb check (pg_column_size(datos) <= 20000),
  actualizado timestamptz not null default clock_timestamp(),
  primary key (usuario, clave)
);

create index elementos_cambios on public.elementos (usuario, actualizado, clave);

-- La hora la pone siempre el servidor: los relojes de los dispositivos pueden diferir.
create function public.elementos_sellar() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.actualizado := clock_timestamp();
  return new;
end $$;

create trigger elementos_sellar before insert or update on public.elementos
for each row execute function public.elementos_sellar();

revoke all on public.elementos from anon, authenticated;
grant select, insert, update on public.elementos to authenticated;
grant select, insert, update, delete on public.elementos to service_role;

alter table public.elementos enable row level security;

create policy "cada quien ve lo suyo" on public.elementos
  for select to authenticated using ((select auth.uid()) = usuario);
create policy "cada quien crea lo suyo" on public.elementos
  for insert to authenticated with check ((select auth.uid()) = usuario);
create policy "cada quien cambia lo suyo" on public.elementos
  for update to authenticated using ((select auth.uid()) = usuario) with check ((select auth.uid()) = usuario);

alter publication supabase_realtime add table public.elementos;

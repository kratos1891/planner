-- Un dispositivo con una versión de la app anterior al perfil lo daría por borrado.
create or replace function public.elementos_sellar() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.clave like 'perfil|%' and new.datos is null then
    return null;
  end if;
  new.actualizado := clock_timestamp();
  return new;
end $$;

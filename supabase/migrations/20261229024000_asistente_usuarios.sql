-- Quién puede usar el asistente con Groq. La clave tiene un cupo diario y el registro es
-- abierto, así que cada cuenta se habilita a mano:
--   insert into public.asistente_usuarios values ('<id de la cuenta>');
create table public.asistente_usuarios (
  usuario uuid primary key references auth.users on delete cascade
);
alter table public.asistente_usuarios enable row level security;
revoke all on public.asistente_usuarios from anon, authenticated;
grant select on public.asistente_usuarios to authenticated;
create policy "cada cuenta ve si está habilitada" on public.asistente_usuarios
  for select to authenticated using (usuario = (select auth.uid()));

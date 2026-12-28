-- Información de emergencia de cada integrante. Los DATOS y la CLAVE no van en este repo (es público).
-- La app no tiene login y su clave publicable está a la vista: por eso nadie puede leer estas tablas.
-- Solo responde viaje.emergencias(clave), con la clave que se pasa el grupo.
begin;

create table if not exists viaje.emergencia (
  member text primary key references viaje.members(id),
  nombre text check (length(nombre) <= 80),
  dni text check (length(dni) <= 20),
  cobertura text check (length(cobertura) <= 60),
  plan text check (length(plan) <= 40),
  socio text check (length(socio) <= 40),
  tel_ar text check (length(tel_ar) <= 60),        -- urgencias de la obra social: solo sirve dentro de Argentina
  salud text check (length(salud) <= 300),         -- alergias, medicación, grupo sanguíneo
  contactos jsonb not null default '[]' check (jsonb_typeof(contactos) = 'array'),  -- [{nombre, tel}]
  dato_de date not null default current_date       -- de cuándo es el dato
);
create table if not exists viaje.emergencia_clave (id int primary key default 1 check (id = 1), hash text not null);

alter table viaje.emergencia enable row level security;
alter table viaje.emergencia_clave enable row level security;
revoke all on viaje.emergencia, viaje.emergencia_clave from public, anon, authenticated;

-- bcrypt hace lenta cada prueba y la clave es al azar (31^8): adivinarla no es viable.
create or replace function viaje.emergencias(p_clave text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare h text; c text := regexp_replace(lower(coalesce(p_clave, '')), '[^a-z0-9]', '', 'g');
begin
  select hash into h from viaje.emergencia_clave;
  if h is null or length(c) > 40 or extensions.crypt(c, h) <> h then raise exception 'clave_incorrecta'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(e) order by e.member), '[]') from viaje.emergencia e);
end $$;
revoke all on function viaje.emergencias(text) from public, anon, authenticated;
grant execute on function viaje.emergencias(text) to anon;

commit;
notify pgrst, 'reload schema';

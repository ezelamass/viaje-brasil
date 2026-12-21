-- Agregado después de la PR #1: previa del viaje, fotos y datos clave.
-- Se corre con execute_sql, igual que viaje.sql. Todo dentro de `viaje`.
begin;

-- Foto de perfil chica (data URL JPEG de 160 px, unos 5 KB). Va en la base y no en
-- el repo porque el repo es público.
alter table viaje.members add column photo text check (photo like 'data:image/jpeg;base64,%' and length(photo) < 40000);

-- Link para unirse al chat del Airbnb. La tarjeta se muestra solo antes de start_date.
alter table viaje.trip add column chat_url text check (chat_url like 'https://%');

-- Datos clave de la previa (vuelos, horarios, qué llevar…). Solo lectura desde la app:
-- se cargan desde acá. Nada de dirección exacta, documentos, datos bancarios ni teléfonos.
create table viaje.info (
  id serial primary key,
  sort int not null default 0,
  icon text not null default 'info',
  title text not null check (length(title) between 1 and 60),
  body text not null check (length(body) between 1 and 600)
);
alter table viaje.info enable row level security;
revoke all on viaje.info from anon, authenticated;
grant select on viaje.info to anon;
create policy r on viaje.info for select to anon using (true);

commit;

-- Hora en que despega el vuelo de ida: la cuenta regresiva de la previa apunta acá.
alter table viaje.trip add column if not exists departs_at timestamptz;

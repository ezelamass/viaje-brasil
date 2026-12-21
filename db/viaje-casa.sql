-- Detalles y fotos de la casa para la previa. Se corre con execute_sql. Todo dentro de `viaje`.
-- Los datos se cargan aparte y no están en este repo porque es público. Nunca la dirección
-- ni las coordenadas: eso va por WhatsApp.
begin;

create table if not exists viaje.casa (
  id int primary key default 1 check (id = 1),
  data jsonb not null
);

-- Las fotos van como data URL (igual que viaje.retos): la miniatura para la grilla y la
-- grande, que se pide recién al abrirla.
create table if not exists viaje.casa_fotos (
  id int primary key,
  sort int not null,
  room text not null check (length(room) between 1 and 60),
  w int not null,
  h int not null,
  thumb text not null check (thumb like 'data:image/webp;base64,%' and length(thumb) < 120000),
  photo text not null check (photo like 'data:image/webp;base64,%' and length(photo) < 900000)
);

alter table viaje.casa enable row level security;
alter table viaje.casa_fotos enable row level security;
revoke all on viaje.casa, viaje.casa_fotos from anon, authenticated;
grant select on viaje.casa, viaje.casa_fotos to anon;
drop policy if exists r on viaje.casa;
drop policy if exists r on viaje.casa_fotos;
create policy r on viaje.casa for select to anon using (true);
create policy r on viaje.casa_fotos for select to anon using (true);

commit;

-- Minijuegos, tabla individual y carpeta de fotos de cada uno.
-- Se corre una vez con execute_sql, después de viaje.sql y viaje-previa.sql.
-- Todo dentro del esquema viaje; nada fuera.
set search_path = viaje;

-- Link a la carpeta de Drive de cada viajero. El link NO va en este repo (es público):
-- se carga aparte, directo en la base. El check evita que alguien meta cualquier URL.
alter table members add column if not exists photos_url text
  check (photos_url like 'https://drive.google.com/%');

-- Premio para el primero de la tabla individual. Lo decide el grupo; la app solo lo muestra.
alter table trip add column if not exists prize text check (length(prize) <= 120);

-- Una fila por ganador. Los puntos son individuales y se suman en todo el viaje.
create table if not exists wins (
  id uuid primary key default gen_random_uuid(),
  game text not null check (length(game) between 1 and 40),
  member text not null references members(id),
  points int not null check (points between 1 and 10),
  created_by text not null references members(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table wins enable row level security;
revoke all on wins from anon, authenticated;
grant select, insert on wins to anon;
-- Solo-alta, como points: el único cambio permitido es la baja lógica ("Deshacer").
grant update (deleted_at) on wins to anon;
create policy r on wins for select to anon using (true);
create policy i on wins for insert to anon with check (true);
create policy u on wins for update to anon using (true) with check (true);

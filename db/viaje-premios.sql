-- Premios que se pagan con los gastos: el que ganó participa pero no pone.
-- Se corre una vez con execute_sql, después de viaje-juegos.sql. Todo dentro de viaje.
set search_path = viaje;

-- Una fila por premio dado. No guarda si se usó: eso lo dice el gasto (expenses.premios),
-- así borrar o deshacer un gasto devuelve el premio solo.
create table if not exists premios (
  id uuid primary key default gen_random_uuid(),
  member text not null references members(id),
  title text not null check (length(title) between 1 and 60),
  created_by text not null references members(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
alter table premios enable row level security;
revoke all on premios from anon, authenticated;
grant select, insert on premios to anon;
grant update (deleted_at) on premios to anon;
drop policy if exists r on premios;
drop policy if exists i on premios;
drop policy if exists u on premios;
create policy r on premios for select to anon using (true);
create policy i on premios for insert to anon with check (true);
create policy u on premios for update to anon using (true) with check (true);

-- Premios usados en este gasto. El ganador queda afuera de split, así el saldo
-- se calcula igual que siempre y ningún celular con la versión vieja da otra cuenta.
alter table expenses add column if not exists premios uuid[] not null default '{}'
  check (cardinality(premios) <= 12);

-- El premio del primero de la tabla lo elige el grupo desde la app.
grant update (prize) on trip to anon;

notify pgrst, 'reload schema';

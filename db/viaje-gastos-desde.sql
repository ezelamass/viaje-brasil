-- Los gastos se cargan desde el primer día del viaje, hora de Brasil (misma regla que isPrevia en lib/previa.ts).
-- Correr después de viaje.sql, que crea la política abierta. Se puede repetir.
drop policy if exists i on viaje.expenses;
create policy i on viaje.expenses for insert to anon with check (
  (now() at time zone 'America/Sao_Paulo')::date >= (select t.start_date from viaje.trip t limit 1)
);

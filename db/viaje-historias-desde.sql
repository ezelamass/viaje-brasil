-- Las historias se habilitan cuando faltan 24 horas para el vuelo (misma regla que lib/previa.ts).
-- Va en la base para que una app vieja abierta no suba (ni avise) una historia que el resto todavía no ve.
-- Correr después de viaje-historias.sql, que crea la política abierta. Se puede repetir.
drop policy if exists i on viaje.historias;
create policy i on viaje.historias for insert to anon with check (
  now() >= (select coalesce(t.departs_at, t.start_date::timestamp at time zone 'America/Sao_Paulo') - interval '24 hours' from viaje.trip t limit 1)
);

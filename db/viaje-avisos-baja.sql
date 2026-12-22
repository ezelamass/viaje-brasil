-- Después del viaje: saca los avisos push. No toca planes, gastos ni historias.
-- Además, en Supabase (Edge Functions): borrar la función `viaje-push` y los secrets
-- VIAJE_VAPID_PUBLIC, VIAJE_VAPID_PRIVATE y VIAJE_PUSH_TOKEN.
begin;
drop trigger if exists push_plan on viaje.itinerary;
drop trigger if exists push_gasto on viaje.expenses;
drop trigger if exists push_historia on viaje.historias;
drop trigger if exists push_pago on viaje.pagos;
drop function if exists viaje.push_pago();
drop function if exists viaje.push_avisar();
drop function if exists viaje.push_mandar(text[], text, text, text, text);
drop function if exists viaje.push_alta(text, text, text, text);
drop function if exists viaje.push_baja(text);
drop table if exists viaje.push_subs;
drop table if exists viaje.push_config;
commit;
notify pgrst, 'reload schema';

-- Dónde va el texto de una historia, en fracciones de la foto. Se corre con execute_sql, antes de publicar la app.
-- Y cómo se ve: letra (0 a 4, ver LETRAS en lib/historias.ts) y fondo negro.
-- Solo agrega columnas opcionales: las historias viejas y los celulares sin actualizar siguen igual (texto abajo).
begin;
alter table viaje.historias add column if not exists caption_x real, add column if not exists caption_y real;
alter table viaje.historias drop constraint if exists historias_texto_lugar;
alter table viaje.historias add constraint historias_texto_lugar
  check ((caption_x is null) = (caption_y is null) and coalesce(caption_x between -5 and 6 and caption_y between -5 and 6, true));
alter table viaje.historias add column if not exists caption_font smallint check (caption_font between 0 and 4),
  add column if not exists caption_bg boolean not null default false;
commit;
notify pgrst, 'reload schema';

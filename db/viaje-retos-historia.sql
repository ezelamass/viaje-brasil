-- Al publicar la foto del desafío del día, la base suma los puntos de los dos y la sube como historia.
-- Se corre con execute_sql, después de viaje-retos.sql, viaje-historias.sql y viaje-avisos.sql. Se puede repetir.
-- Todo en una operación: con mala señal no puede quedar el desafío cumplido sin sus puntos o sin historia.
-- El aviso «X subió una historia» sale solo, por push_historia.
begin;

-- Corre con los permisos de quien sube (sin security definer): valen las mismas reglas que a mano.
create or replace function viaje.reto_publicado()
returns trigger language plpgsql set search_path = '' as $$
declare
  -- Los ids salen del desafío: reintentar no duplica y «Deshacer» sabe qué sacar.
  dupla uuid := md5(new.id::text || 'dupla')::uuid;
begin
  if tg_op = 'INSERT' then
    -- Mismo juego y puntos que RETO_GAME y RETO_POINTS (src/lib/retos.ts).
    insert into viaje.wins (id, game, member, points, created_by)
    values (new.id, 'Desafío del día', new.member, 3, new.member), (dupla, 'Desafío del día', new.partner, 3, new.member)
    on conflict (id) do nothing;
    begin
      -- Sin nombrar a la dupla: el texto va en el aviso y le arruinaría la ruleta a quien no desbloqueó.
      insert into viaje.historias (id, member, photo, caption)
      values (new.id, new.member, new.photo, 'Desafío del día')
      on conflict (id) do nothing;
    exception when others then
      raise warning 'reto_publicado: %', sqlerrm; -- sin historia, el desafío y sus puntos se guardan igual
    end;
  elsif new.deleted_at is not null and old.deleted_at is null then
    update viaje.wins set deleted_at = new.deleted_at where id in (new.id, dupla) and deleted_at is null;
    update viaje.historias set deleted_at = new.deleted_at where id = new.id and deleted_at is null;
  end if;
  return null;
end $$;
revoke all on function viaje.reto_publicado() from public, anon, authenticated;

drop trigger if exists historia on viaje.retos;
drop trigger if exists publicado on viaje.retos;
create trigger publicado after insert or update of deleted_at on viaje.retos for each row execute function viaje.reto_publicado();
drop function if exists viaje.reto_historia(); -- primera versión

commit;

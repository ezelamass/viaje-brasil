-- La foto del desafío del día sale también como historia de quien la subió. Se corre con execute_sql,
-- después de viaje-retos.sql, viaje-historias.sql y viaje-avisos.sql. Se puede repetir.
-- En la base y no en la app: la foto viaja una sola vez y no puede quedar el desafío sin su historia.
-- El aviso «X subió una historia» sale solo, por push_historia.
begin;

-- Corre con los permisos de quien sube (sin security definer): valen las mismas reglas que para una historia a mano.
create or replace function viaje.reto_historia()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    -- Mismo id que el desafío: reintentar no duplica y «Deshacer» sabe cuál sacar.
    insert into viaje.historias (id, member, photo, caption)
    values (new.id, new.member, new.photo, 'Desafío del día con ' || (select name from viaje.members where id = new.partner))
    on conflict (id) do nothing;
  elsif new.deleted_at is not null and old.deleted_at is null then
    update viaje.historias set deleted_at = new.deleted_at where id = new.id and deleted_at is null;
  end if;
  return null;
end $$;
revoke all on function viaje.reto_historia() from public, anon, authenticated;

drop trigger if exists historia on viaje.retos;
create trigger historia after insert or update of deleted_at on viaje.retos for each row execute function viaje.reto_historia();

commit;

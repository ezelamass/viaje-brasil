-- Chat de cada historia, quién la vio y registro de fallas de los celulares.
-- Se corre con execute_sql después de viaje-avisos-muertas.sql. Se puede repetir. Todo dentro de `viaje`.
begin;

create table if not exists viaje.historia_comentarios (
  id uuid primary key,                       -- lo pone el celular: reintentar no duplica
  historia uuid not null references viaje.historias(id),
  member text not null references viaje.members(id),
  texto text not null check (length(btrim(texto)) between 1 and 300),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists historia_comentarios_h on viaje.historia_comentarios (historia, created_at);

create table if not exists viaje.historia_vistas (
  historia uuid not null references viaje.historias(id),
  member text not null references viaje.members(id),
  at timestamptz not null default now(),
  primary key (historia, member)
);

alter table viaje.historia_comentarios enable row level security;
alter table viaje.historia_vistas enable row level security;
revoke all on viaje.historia_comentarios, viaje.historia_vistas from public, anon, authenticated;
grant select on viaje.historia_comentarios, viaje.historia_vistas to anon;
grant insert (id, historia, member, texto) on viaje.historia_comentarios to anon;
grant update (deleted_at) on viaje.historia_comentarios to anon;
grant insert (historia, member) on viaje.historia_vistas to anon;
drop policy if exists r on viaje.historia_comentarios;
drop policy if exists i on viaje.historia_comentarios;
drop policy if exists u on viaje.historia_comentarios;
drop policy if exists r on viaje.historia_vistas;
drop policy if exists i on viaje.historia_vistas;
create policy r on viaje.historia_comentarios for select to anon using (true);
create policy i on viaje.historia_comentarios for insert to anon with check (true);
create policy u on viaje.historia_comentarios for update to anon using (true) with check (true);
create policy r on viaje.historia_vistas for select to anon using (true);
create policy i on viaje.historia_vistas for insert to anon with check (true);

-- Avisa al dueño de la historia y a los que ya comentaron, nunca al que escribe.
create or replace function viaje.push_comentario()
returns trigger language plpgsql security definer set search_path = '' as $$
declare quien text; duenio text; duenio_n text; resto text[];
begin
  select name into quien from viaje.members where id = new.member;
  select h.member, m.name into duenio, duenio_n from viaje.historias h join viaje.members m on m.id = h.member where h.id = new.historia and h.deleted_at is null;
  if duenio is null then return null; end if;
  if duenio <> new.member then
    perform viaje.push_mandar(array[duenio], quien || ' comentó tu historia', new.texto, 'chat-' || new.historia, 'hoy:chat:' || new.historia);
  end if;
  select array_agg(distinct member) into resto from viaje.historia_comentarios
    where historia = new.historia and deleted_at is null and member not in (new.member, duenio);
  if resto is not null then
    perform viaje.push_mandar(resto, quien || case when duenio = new.member then ' respondió en su historia' else ' comentó la historia de ' || duenio_n end, new.texto, 'chat-' || new.historia, 'hoy:chat:' || new.historia);
  end if;
  return null;
exception when others then
  raise warning 'push_comentario: %', sqlerrm; -- un aviso que falla nunca frena el comentario
  return null;
end $$;
drop trigger if exists push_comentario on viaje.historia_comentarios;
create trigger push_comentario after insert on viaje.historia_comentarios for each row execute function viaje.push_comentario();

-- Lo que falla dentro del celular no deja rastro en el servidor: acá queda qué pasó. Nadie lo lee desde la app.
create table if not exists viaje.fallas (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  member text,
  donde text not null,
  detalle text,
  celular text
);
alter table viaje.fallas enable row level security;
revoke all on viaje.fallas from public, anon, authenticated;
create or replace function viaje.anotar_falla(p_member text, p_donde text, p_detalle text, p_celular text)
returns void language sql security definer set search_path = '' as $$
  insert into viaje.fallas (member, donde, detalle, celular) values (left(p_member, 20), left(p_donde, 40), left(p_detalle, 300), left(p_celular, 200));
  delete from viaje.fallas where id <= (select max(id) from viaje.fallas) - 500;
$$;
revoke all on function viaje.push_comentario(), viaje.anotar_falla(text, text, text, text) from public, anon, authenticated;
grant execute on function viaje.anotar_falla(text, text, text, text) to anon;

commit;
notify pgrst, 'reload schema';

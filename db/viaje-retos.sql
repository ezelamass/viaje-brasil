-- Desafío de foto del día. Se corre una vez con execute_sql, después de viaje-juegos.sql.
-- Todo dentro del esquema viaje; nada fuera.
set search_path = viaje;

-- Una fila por desafío cumplido. Cada día el grupo se arma en duplas y cada dupla
-- tiene un desafío: una sola foto lo cumple para los dos. Los puntos van a `wins`
-- (tabla individual), así no hay un segundo marcador que conciliar.
create table if not exists retos (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  member text not null references members(id),   -- quien subió la foto
  partner text not null references members(id),  -- su dupla de ese día
  slug text not null check (length(slug) between 1 and 40),
  -- Foto comprimida en el celular (lado largo 1080 px) y miniatura para la grilla.
  photo text not null check (photo like 'data:image/jpeg;base64,%' and length(photo) < 600000),
  thumb text not null check (thumb like 'data:image/jpeg;base64,%' and length(thumb) < 40000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Una dupla cumple su desafío una sola vez por día, la suba quien la suba:
-- sin esto, los dos suben la misma foto y suman el doble.
create unique index if not exists retos_dupla_dia on retos (day, least(member, partner), greatest(member, partner)) where deleted_at is null;

alter table retos enable row level security;
revoke all on retos from anon, authenticated;
grant select, insert on retos to anon;
-- Como wins: el único cambio permitido es la baja lógica ("Deshacer").
grant update (deleted_at) on retos to anon;
create policy r on retos for select to anon using (true);
create policy i on retos for insert to anon with check (true);
create policy u on retos for update to anon using (true) with check (true);

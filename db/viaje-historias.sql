-- Fotos de los planes e historias. Se corre con execute_sql. Todo dentro de `viaje`.
-- Las imágenes van como data URL ya comprimida en el celular, igual que viaje.retos: el
-- esquema `storage` de Chess no se toca y Bunny pediría una clave secreta en el front.
begin;

create table if not exists viaje.plan_fotos (
  id uuid primary key,                                   -- lo genera el cliente: reintentar no duplica
  plan_id uuid not null references viaje.itinerary(id),
  member text references viaje.members(id),
  photo text not null check (photo like 'data:image/jpeg;base64,%' and length(photo) < 600000),
  thumb text not null check (thumb like 'data:image/jpeg;base64,%' and length(thumb) < 40000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index if not exists plan_fotos_plan on viaje.plan_fotos (plan_id) where deleted_at is null;

create table if not exists viaje.historias (
  id uuid primary key,
  member text not null references viaje.members(id),
  photo text check (photo like 'data:image/jpeg;base64,%' and length(photo) < 600000),
  caption text check (length(caption) between 1 and 140),
  reply_to uuid references viaje.historias(id),          -- historia que se comparte o responde
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (photo is not null or reply_to is not null)
);
create index if not exists historias_fecha on viaje.historias (created_at desc) where deleted_at is null;
create index if not exists historias_reply on viaje.historias (reply_to) where reply_to is not null;

alter table viaje.plan_fotos enable row level security;
alter table viaje.historias enable row level security;
revoke all on viaje.plan_fotos, viaje.historias from anon, authenticated;
grant select, insert on viaje.plan_fotos, viaje.historias to anon;
-- Lo único que se puede cambiar es la baja lógica («Deshacer»).
grant update (deleted_at) on viaje.plan_fotos, viaje.historias to anon;
do $$ declare t text; begin
  foreach t in array array['plan_fotos','historias'] loop
    execute format('drop policy if exists r on viaje.%I', t);
    execute format('drop policy if exists i on viaje.%I', t);
    execute format('drop policy if exists u on viaje.%I', t);
    execute format('create policy r on viaje.%I for select to anon using (true)', t);
    execute format('create policy i on viaje.%I for insert to anon with check (true)', t);
    execute format('create policy u on viaje.%I for update to anon using (true) with check (true)', t);
  end loop;
end $$;

commit;
notify pgrst, 'reload schema';

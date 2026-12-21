-- App del viaje a Florianópolis (3 al 10 de enero de 2027).
-- Vive en el esquema `viaje` del proyecto Supabase de Chess. Nada de este
-- archivo toca `public`, `auth`, `storage` ni otro esquema, y no hay claves
-- foráneas hacia tablas de Chess. Se corre con `execute_sql`, no como
-- migración, para no ensuciar el historial de migraciones de Chess.
--
-- Diferencia con el brief: el itinerario no guarda una fecha sino un
-- BLOQUE (Día 1…8). `trip_days` dice qué fecha es cada bloque, y
-- `swap_days()` intercambia dos fechas. Así "el Día 4 pasa al jueves" es una
-- sola operación y ningún plan queda huérfano.

begin;
create schema viaje;
grant usage on schema viaje to anon;
set local search_path = viaje;

create table teams (
  id text primary key,
  name text not null
);

create table members (
  id text primary key,
  name text not null,
  team_id text not null references teams(id)
);

create table trip (
  id int primary key default 1 check (id = 1),
  name text not null,
  start_date date,
  end_date date,
  votes_reveal_at timestamptz,
  -- Último valor conocido (dólar cripto ÷ 5,7). La app lo usa cuando no
  -- llega a la API de cotización, por ejemplo sin señal.
  ars_per_brl numeric check (ars_per_brl > 0)
);

-- Qué fecha le toca a cada bloque. Única por fecha para que dos bloques no
-- caigan el mismo día; diferible para que swap_days() pueda cruzarlas en un
-- solo UPDATE.
create table trip_days (
  block int primary key check (block between 1 and 8),
  day date not null,
  constraint trip_days_day_key unique (day) deferrable initially immediate
);

create table itinerary (
  id uuid primary key default gen_random_uuid(),
  block int references trip_days(block),           -- null = Ideas (sin día)
  period text not null default 'dia' check (period in ('dia','manana','tarde','noche')),
  kind text not null check (kind in ('playa','trilha','barco','salida','otro')),
  title text not null check (length(title) between 1 and 80),
  place text,
  duration_min int check (duration_min > 0),
  duration_max int check (duration_max >= duration_min),
  cost_brl_cents int check (cost_brl_cents >= 0),
  difficulty text check (difficulty in ('facil','media','dificil')),
  how_to_get text,
  bring text,
  notes text,
  source_url text check (source_url like 'https://%'),
  confirmed boolean not null default false,
  created_by text references members(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table expenses (
  id uuid primary key,                               -- lo genera el cliente: el reintento no duplica
  kind text not null default 'expense' check (kind in ('expense','transfer')),
  title text not null check (length(title) between 1 and 80),
  amount_cents bigint not null check (amount_cents > 0),
  currency text not null default 'BRL' check (currency in ('BRL','ARS')),
  ars_per_brl numeric check (ars_per_brl > 0),       -- copia de la cotización al crear: cambiarla después no toca este gasto
  amount_brl_cents bigint generated always as (
    case when currency = 'BRL' then amount_cents
         else round(amount_cents / ars_per_brl)::bigint end
  ) stored,
  payer text not null references members(id),
  split text[] not null,
  spent_on date not null default (now() at time zone 'America/Sao_Paulo')::date,
  created_by text not null references members(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint rate_required check (currency = 'BRL' or ars_per_brl is not null),
  constraint split_valid check (
    cardinality(split) between 1 and 12
    and split <@ array['luli','mica','moli','juan','benito','fausti','sofi','eze','cande','tade','asconita','luan']
  ),
  constraint transfer_valid check (
    kind = 'expense' or (cardinality(split) = 1 and split[1] <> payer)
  )
);

create table meals (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  slot text not null check (slot in ('almuerzo','cena')),
  team_id text references teams(id),
  dish text check (length(dish) <= 60),
  unique (day, slot)
);

create table shopping (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 60),
  category text not null default 'comidas' check (category in ('comidas','desayuno','higiene')),
  qty text check (length(qty) <= 20),
  checked_by text references members(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table points (
  id uuid primary key default gen_random_uuid(),
  team_id text not null references teams(id),
  amount int not null check (amount between -100 and 100 and amount <> 0),
  reason text not null check (length(reason) between 1 and 80),
  created_by text not null references members(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table votes (
  meal_id uuid not null references meals(id),
  voter text not null references members(id),
  taste int not null check (taste between 1 and 5),
  presentation int not null check (presentation between 1 and 5),
  cleanliness int not null check (cleanliness between 1 and 5),
  primary key (meal_id, voter)
);

-- Permisos: se parte de cero y se abre solo lo necesario.
alter table teams enable row level security;
alter table members enable row level security;
alter table trip enable row level security;
alter table trip_days enable row level security;
alter table itinerary enable row level security;
alter table expenses enable row level security;
alter table meals enable row level security;
alter table shopping enable row level security;
alter table points enable row level security;
alter table votes enable row level security;

revoke all on teams, members, trip, trip_days, itinerary, expenses, meals, shopping, points, votes from anon, authenticated;

grant select on teams, members, trip, trip_days, itinerary, expenses, meals, shopping, points to anon;
grant insert, update on itinerary, expenses, meals, shopping to anon;
grant insert on points to anon;
grant update (deleted_at) on points to anon;
-- Solo la cotización: fechas y revelado de votos no se tocan desde la app.
grant update (ars_per_brl) on trip to anon;

create policy r on teams for select to anon using (true);
create policy r on members for select to anon using (true);
create policy r on trip for select to anon using (true);
create policy u on trip for update to anon using (true) with check (true);
create policy r on trip_days for select to anon using (true);
create policy r on itinerary for select to anon using (true);
create policy i on itinerary for insert to anon with check (true);
create policy u on itinerary for update to anon using (true) with check (true);
create policy r on expenses for select to anon using (true);
create policy i on expenses for insert to anon with check (true);
create policy u on expenses for update to anon using (true) with check (true);
create policy r on meals for select to anon using (true);
create policy i on meals for insert to anon with check (true);
create policy u on meals for update to anon using (true) with check (true);
create policy r on shopping for select to anon using (true);
create policy i on shopping for insert to anon with check (true);
create policy u on shopping for update to anon using (true) with check (true);
create policy r on points for select to anon using (true);
create policy i on points for insert to anon with check (true);
create policy u on points for update to anon using (true) with check (true);
-- votes: sin permisos ni políticas. Solo se accede por las funciones de abajo.

-- Cruza las fechas de dos bloques. Es la única forma de mover un día:
-- trip_days no tiene permiso de escritura para anon.
create function swap_days(p_a int, p_b int)
returns void language plpgsql security definer set search_path = '' as $$
declare
  da date;
  db date;
begin
  select day into da from viaje.trip_days where block = p_a;
  select day into db from viaje.trip_days where block = p_b;
  if da is null or db is null or p_a = p_b then raise exception 'dia_invalido'; end if;
  update viaje.trip_days
     set day = case block when p_a then db else da end
   where block in (p_a, p_b);
end $$;

create function cast_vote(p_meal uuid, p_voter text, p_taste int, p_presentation int, p_cleanliness int)
returns void language plpgsql security definer set search_path = '' as $$
declare
  cook text;
  voter_team text;
  reveal timestamptz;
begin
  select team_id into cook from viaje.meals
    where id = p_meal and day <= (now() at time zone 'America/Sao_Paulo')::date;
  select team_id into voter_team from viaje.members where id = p_voter;
  select votes_reveal_at into reveal from viaje.trip where id = 1;
  if cook is null or voter_team is null then raise exception 'voto_invalido'; end if;
  if cook = voter_team then raise exception 'equipo_propio'; end if;
  if reveal is not null and now() >= reveal then raise exception 'votacion_cerrada'; end if;
  insert into viaje.votes values (p_meal, p_voter, p_taste, p_presentation, p_cleanliness)
  on conflict (meal_id, voter) do update
    set taste = excluded.taste, presentation = excluded.presentation, cleanliness = excluded.cleanliness;
end $$;

-- Quién ya votó, sin puntajes.
create function vote_status()
returns table (meal_id uuid, voter text)
language sql stable security definer set search_path = '' as $$
  select v.meal_id, v.voter from viaje.votes v
$$;

-- Vacío hasta la fecha de revelado.
create function vote_results()
returns table (team_id text, average numeric, votes bigint)
language sql stable security definer set search_path = '' as $$
  select m.team_id, round(avg((v.taste + v.presentation + v.cleanliness) / 3.0), 2), count(*)
  from viaje.votes v join viaje.meals m on m.id = v.meal_id
  where exists (select 1 from viaje.trip t where t.id = 1 and now() >= t.votes_reveal_at)
  group by m.team_id
  order by 2 desc
$$;

-- Con votos, el equipo que cocinó queda fijo. vote_results atribuye cada voto por meals.team_id:
-- cambiarlo después movería votos ajenos al equipo que los emitió y saltearía 'equipo_propio'.
-- security definer porque anon no puede leer votes.
create function meal_team_locked()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.team_id is distinct from old.team_id
     and exists (select 1 from viaje.votes v where v.meal_id = old.id) then
    raise exception 'plato_con_votos';
  end if;
  return new;
end $$;

create trigger meal_team_locked before update on meals
  for each row execute function meal_team_locked();

revoke execute on function swap_days(int, int), cast_vote(uuid, text, int, int, int), vote_status(), vote_results(), meal_team_locked() from public;
grant execute on function swap_days(int, int), cast_vote(uuid, text, int, int, int), vote_status(), vote_results() to anon;
commit;

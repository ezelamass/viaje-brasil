-- Código secreto. Se corre con execute_sql después de viaje-historias-chat.sql. Se puede repetir. Todo en `viaje`.
-- La app NO lee estas tablas: todo pasa por funciones. El mapa sale solo por cs_mapa, para el celular del líder.
begin;

create table if not exists viaje.cs_partidas (
  id uuid primary key,
  estado text not null default 'sala' check (estado in ('sala','jugando','fin','cancelada')),
  modo text not null check (modo in ('palabras','dibujos')),
  tema text not null check (length(tema) between 1 and 20),
  cartas jsonb not null,
  equipos jsonb not null,                 -- {"a":[ids],"b":[ids]}
  lideres jsonb not null,                 -- {"a":id,"b":id}
  colores jsonb not null,                 -- {"a":"azul","b":"amarillo"}
  arranca text not null check (arranca in ('a','b')),
  turno text not null check (turno in ('a','b')),
  pista text,
  pista_n int,
  quedan_tiros int not null default 0,
  tiros int not null default 0,           -- los hechos en este turno: hay que arriesgar al menos uno
  abiertas jsonb not null default '{}',   -- {"12":"a"}: solo lo ya dado vuelta
  faltan jsonb not null,                  -- {"a":9,"b":8}
  ultima jsonb,
  mapas jsonb not null default '{}',      -- cuándo abrió el mapa cada líder; nunca el mapa
  espia jsonb,
  ganador text check (ganador in ('a','b')),
  motivo text check (motivo in ('completo','prohibida')),
  mapa_final jsonb,                       -- recién al terminar
  version int not null default 1,
  creada_por text not null references viaje.members(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Cuenta lo que no cambia la jugada (señalar, entrar): sirve para saber qué respuesta es más nueva.
alter table viaje.cs_partidas add column if not exists movs int not null default 0;
-- El secreto y a qué celular quedó atado. La clave del celular se guarda como hash.
create table if not exists viaje.cs_secreto (partida uuid primary key references viaje.cs_partidas(id), mapa text[] not null);
create table if not exists viaje.cs_celus (
  partida uuid not null references viaje.cs_partidas(id), lado text not null check (lado in ('a','b')), hash text not null, at timestamptz not null default now(),
  primary key (partida, lado)
);
create table if not exists viaje.cs_senas (partida uuid not null references viaje.cs_partidas(id), member text not null references viaje.members(id), carta int not null, primary key (partida, member));
create table if not exists viaje.cs_presentes (partida uuid not null references viaje.cs_partidas(id), member text not null references viaje.members(id), at timestamptz not null default now(), primary key (partida, member));

do $$ declare t text; begin
  foreach t in array array['cs_partidas','cs_secreto','cs_celus','cs_senas','cs_presentes'] loop
    execute format('alter table viaje.%I enable row level security', t);
    execute format('revoke all on viaje.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- Lo que ven todos: la partida en curso, o la que terminó hace poco. Sin mapa ni celulares.
create or replace function viaje.cs_ver() returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(p) || jsonb_build_object(
    'senas', (select coalesce(jsonb_object_agg(s.member, s.carta), '{}') from viaje.cs_senas s where s.partida = p.id),
    'presentes', (select coalesce(jsonb_agg(x.member order by x.at), '[]') from viaje.cs_presentes x where x.partida = p.id))
  from viaje.cs_partidas p
  where (p.estado in ('sala','jugando') and p.updated_at > now() - interval '3 hours') or (p.estado = 'fin' and p.updated_at > now() - interval '20 minutes'
      and not exists (select 1 from viaje.cs_partidas q where q.created_at > p.created_at)) -- cancelar la revancha no revive la anterior
  order by (p.estado <> 'fin') desc, p.created_at desc limit 1;
$$;

create or replace function viaje.cs_lado(p viaje.cs_partidas, p_member text) returns text language sql immutable set search_path = '' as $$
  select case when p.equipos->'a' ? p_member then 'a' when p.equipos->'b' ? p_member then 'b' end;
$$;

-- Un aviso que falla (o que ya se desarmó) nunca frena la partida.
create or replace function viaje.cs_avisar(p_para text[], p_title text, p_body text, p_tag text) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform viaje.push_mandar(p_para, p_title, p_body, p_tag, 'equipos:codigo');
exception when others then raise warning 'cs_avisar: %', sqlerrm;
end $$;

-- El mapa lo sortea la base: ni el celular que arma la partida lo conoce.
create or replace function viaje.cs_crear(p_id uuid, p_member text, p_modo text, p_tema text, p_cartas jsonb, p_equipos jsonb, p_lideres jsonb, p_colores jsonb, p_forzar boolean default false)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare n int; a int; b int; v_arranca text; otro text; m text[]; l text; nombre text; color text; todos text[];
begin
  if exists (select 1 from viaje.cs_partidas where id = p_id) then return viaje.cs_ver(); end if; -- reintento
  n := case p_modo when 'palabras' then 25 when 'dibujos' then 20 end;
  if n is null or jsonb_typeof(p_cartas) is distinct from 'array' or jsonb_array_length(p_cartas) <> n
     or (select count(distinct lower(c)) from jsonb_array_elements_text(p_cartas) c where length(c) between 1 and 24) <> n then raise exception 'cartas_invalidas'; end if;
  select array_agg(x) into todos from (select jsonb_array_elements_text(p_equipos->'a') x union all select jsonb_array_elements_text(p_equipos->'b')) q;
  if todos is null or jsonb_array_length(p_equipos->'a') < 2 or jsonb_array_length(p_equipos->'b') < 2
     or (select count(distinct x) from unnest(todos) x) <> cardinality(todos)
     or exists (select 1 from unnest(todos) x where not exists (select 1 from viaje.members where id = x))
     or not (p_equipos->'a' ? (p_lideres->>'a')) or not (p_equipos->'b' ? (p_lideres->>'b'))
     or p_colores->>'a' not in ('azul','verde','amarillo') or p_colores->>'b' not in ('azul','verde','amarillo') or p_colores->>'a' = p_colores->>'b'
  then raise exception 'equipos_invalidos'; end if;
  perform pg_advisory_xact_lock(hashtext('viaje.cs_crear')); -- dos que arrancan a la vez
  if exists (select 1 from viaje.cs_partidas where estado in ('sala','jugando') and updated_at > now() - interval '3 hours') then
    if not p_forzar then raise exception 'en_curso'; end if;
  end if;
  update viaje.cs_partidas set estado = 'cancelada', version = version + 1, updated_at = now() where estado in ('sala','jugando');

  v_arranca := case when get_byte(extensions.gen_random_bytes(1), 0) < 128 then 'a' else 'b' end;
  otro := case v_arranca when 'a' then 'b' else 'a' end;
  a := case n when 25 then 9 else 8 end; b := a - 1;
  select array_agg(c order by gen_random_uuid()) into m from (
    select v_arranca c from generate_series(1, a) union all select otro from generate_series(1, b)
    union all select 'x' union all select 'n' from generate_series(1, n - a - b - 1)) q;
  insert into viaje.cs_partidas (id, modo, tema, cartas, equipos, lideres, colores, arranca, turno, faltan, creada_por)
    values (p_id, p_modo, p_tema, p_cartas, p_equipos, p_lideres, p_colores, v_arranca, v_arranca, jsonb_build_object(v_arranca, a, otro, b), p_member);
  insert into viaje.cs_secreto values (p_id, m);
  insert into viaje.cs_presentes (partida, member) values (p_id, p_member) on conflict do nothing;

  select name into nombre from viaje.members where id = p_member;
  foreach l in array array['a','b'] loop
    color := initcap(p_colores->>l);
    if p_lideres->>l <> p_member then
      perform viaje.cs_avisar(array[p_lideres->>l], 'Sos líder del ' || color, 'Entrá a Código secreto y abrí tu mapa', 'cs-' || p_id);
    end if;
    perform viaje.cs_avisar(array(select x from jsonb_array_elements_text(p_equipos->l) x where x <> p_member and x <> p_lideres->>l), nombre || ' armó un Código secreto', 'Jugás en el ' || color || '. Entrá', 'cs-' || p_id);
  end loop;
  return viaje.cs_ver();
end $$;

create or replace function viaje.cs_presente(p_id uuid, p_member text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  insert into viaje.cs_presentes (partida, member) select p.id, p_member from viaje.cs_partidas p where p.id = p_id and viaje.cs_lado(p, p_member) is not null on conflict do nothing;
  if found then update viaje.cs_partidas set movs = movs + 1 where id = p_id; end if;
  return viaje.cs_ver();
end $$;

-- El primer celular del líder que lo abre se lo queda. Cualquier otro recibe quién lo tiene, y el líder un aviso.
create or replace function viaje.cs_mapa(p_id uuid, p_member text, p_token text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.cs_partidas; l text; h text; mio text := encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex');
begin
  select * into p from viaje.cs_partidas where id = p_id for update;
  if not found or p.estado not in ('sala','jugando') then raise exception 'terminada'; end if;
  if length(coalesce(p_token, '')) < 20 then raise exception 'token_invalido'; end if;
  l := case p_member when p.lideres->>'a' then 'a' when p.lideres->>'b' then 'b' end;
  if l is null then return jsonb_build_object('ok', false); end if;
  select hash into h from viaje.cs_celus where partida = p_id and lado = l;
  if h is null then
    insert into viaje.cs_celus (partida, lado, hash) values (p_id, l, mio);
    update viaje.cs_partidas set mapas = mapas || jsonb_build_object(l, now()), version = version + 1, updated_at = now() where id = p_id;
  elsif h <> mio then
    if p.espia is null or (p.espia->>'at')::timestamptz < now() - interval '30 seconds' then
      update viaje.cs_partidas set espia = jsonb_build_object('lado', l, 'at', now()), version = version + 1 where id = p_id;
      perform viaje.cs_avisar(array[p_member], 'Quisieron abrir tu mapa', 'Desde otro celu. No lo vieron', 'cs-espia-' || p_id);
    end if;
    return jsonb_build_object('ok', false);
  end if;
  return jsonb_build_object('ok', true, 'mapa', (select to_jsonb(mapa) from viaje.cs_secreto where partida = p_id));
end $$;

create or replace function viaje.cs_empezar(p_id uuid, p_member text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.cs_partidas;
begin
  select * into p from viaje.cs_partidas where id = p_id for update;
  if p.estado = 'sala' then
    if viaje.cs_lado(p, p_member) is null then raise exception 'no_juega'; end if;
    if not (p.mapas ? 'a' and p.mapas ? 'b') then raise exception 'falta_mapa'; end if;
    update viaje.cs_partidas set estado = 'jugando', version = version + 1, updated_at = now() where id = p_id;
  end if;
  return viaje.cs_ver();
end $$;

create or replace function viaje.cs_llana(t text) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(translate(lower(btrim(t)), 'áéíóúüñ', 'aeiouun'), '(es|s)$', '');
$$;

create or replace function viaje.cs_pista(p_id uuid, p_member text, p_token text, p_pista text, p_n int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.cs_partidas; t text := btrim(coalesce(p_pista, ''));
begin
  select * into p from viaje.cs_partidas where id = p_id for update;
  if not found or p.estado <> 'jugando' then raise exception 'terminada'; end if;
  if p.lideres->>p.turno <> p_member then raise exception 'no_es_tu_turno'; end if;
  if not exists (select 1 from viaje.cs_celus where partida = p_id and lado = p.turno and hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')) then raise exception 'mapa_ajeno'; end if;
  if p.pista is not null then raise exception 'ya_hay_pista'; end if;
  if t !~ '^\S{1,20}$' then raise exception 'una_palabra'; end if;
  if p_n is null or p_n not between 1 and 9 then raise exception 'numero_invalido'; end if;
  if p.modo = 'palabras' and exists (select 1 from jsonb_array_elements_text(p.cartas) with ordinality c(w, i) where not p.abiertas ? (i - 1)::text and viaje.cs_llana(w) = viaje.cs_llana(t)) then raise exception 'pista_en_mesa'; end if;
  delete from viaje.cs_senas where partida = p_id;
  update viaje.cs_partidas set pista = t, pista_n = p_n, quedan_tiros = p_n + 1, tiros = 0, version = version + 1, updated_at = now() where id = p_id;
  return viaje.cs_ver();
end $$;

-- Señalar no da vuelta nada: es el dedo sobre la carta. p_carta null lo saca.
create or replace function viaje.cs_senalar(p_id uuid, p_member text, p_carta int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.cs_partidas;
begin
  select * into p from viaje.cs_partidas where id = p_id for update; -- si no, el dedo cae después de que otro abrió la carta
  if not found or p.estado <> 'jugando' then raise exception 'terminada'; end if;
  if viaje.cs_lado(p, p_member) is distinct from p.turno or p.lideres->>p.turno = p_member then raise exception 'no_es_tu_turno'; end if;
  if p.pista is null then raise exception 'falta_pista'; end if;
  if p_carta is null then
    delete from viaje.cs_senas where partida = p_id and member = p_member;
  else
    if p_carta < 0 or p_carta >= jsonb_array_length(p.cartas) or p.abiertas ? p_carta::text then raise exception 'ya_abierta'; end if;
    insert into viaje.cs_senas values (p_id, p_member, p_carta) on conflict (partida, member) do update set carta = excluded.carta;
  end if;
  update viaje.cs_partidas set movs = movs + 1 where id = p_id;
  return viaje.cs_ver();
end $$;

-- p_version: lo que ese celular estaba viendo. Si otro ya dio vuelta una carta, no se abre una segunda sin querer.
create or replace function viaje.cs_abrir(p_id uuid, p_member text, p_carta int, p_version int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.cs_partidas; c text; otro text; f jsonb; gana text; porque text; sigue boolean;
begin
  select * into p from viaje.cs_partidas where id = p_id for update;
  if not found or p.estado <> 'jugando' then raise exception 'terminada'; end if;
  if viaje.cs_lado(p, p_member) is distinct from p.turno or p.lideres->>p.turno = p_member then raise exception 'no_es_tu_turno'; end if;
  if p.pista is null then raise exception 'falta_pista'; end if;
  if p.version <> p_version then raise exception 'cambio'; end if;
  if p_carta is null or p_carta < 0 or p_carta >= jsonb_array_length(p.cartas) or p.abiertas ? p_carta::text then raise exception 'ya_abierta'; end if;
  select mapa[p_carta + 1] into c from viaje.cs_secreto where partida = p_id;
  otro := case p.turno when 'a' then 'b' else 'a' end;
  f := p.faltan;
  if c in ('a','b') then f := jsonb_set(f, array[c], to_jsonb((f->>c)::int - 1)); end if;
  if c = 'x' then gana := otro; porque := 'prohibida';
  elsif (f->>'a')::int = 0 then gana := 'a'; porque := 'completo';
  elsif (f->>'b')::int = 0 then gana := 'b'; porque := 'completo'; end if;
  sigue := gana is null and c = p.turno and p.quedan_tiros > 1;
  delete from viaje.cs_senas where partida = p_id;
  update viaje.cs_partidas set
    abiertas = abiertas || jsonb_build_object(p_carta::text, c), faltan = f,
    ultima = jsonb_build_object('carta', p_carta, 'color', c, 'lado', p.turno, 'member', p_member, 'sigue', sigue, 'v', p.version + 1),
    turno = case when sigue or gana is not null then turno else otro end,
    pista = case when sigue or gana is not null then pista end, pista_n = case when sigue or gana is not null then pista_n end,
    quedan_tiros = case when sigue then quedan_tiros - 1 else 0 end, tiros = case when sigue then tiros + 1 else 0 end,
    ganador = gana, motivo = porque, estado = case when gana is null then estado else 'fin' end,
    mapa_final = case when gana is not null then (select to_jsonb(mapa) from viaje.cs_secreto where partida = p_id) end,
    version = version + 1, updated_at = now()
  where id = p_id;
  if gana is not null then
    insert into viaje.wins (id, game, member, points, created_by)
      select md5(p_id::text || x)::uuid, 'Código secreto', x, 3, p_member from jsonb_array_elements_text(p.equipos->gana) x on conflict (id) do nothing;
  end if;
  return viaje.cs_ver();
end $$;

create or replace function viaje.cs_pasar(p_id uuid, p_member text, p_version int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.cs_partidas;
begin
  select * into p from viaje.cs_partidas where id = p_id for update;
  if not found or p.estado <> 'jugando' then raise exception 'terminada'; end if;
  if viaje.cs_lado(p, p_member) is distinct from p.turno or p.lideres->>p.turno = p_member then raise exception 'no_es_tu_turno'; end if;
  if p.version <> p_version then raise exception 'cambio'; end if;
  if p.pista is null then raise exception 'falta_pista'; end if;
  if p.tiros = 0 then raise exception 'falta_un_tiro'; end if;
  delete from viaje.cs_senas where partida = p_id;
  update viaje.cs_partidas set turno = case turno when 'a' then 'b' else 'a' end, pista = null, pista_n = null, quedan_tiros = 0, tiros = 0, version = version + 1, updated_at = now() where id = p_id;
  return viaje.cs_ver();
end $$;

create or replace function viaje.cs_terminar(p_id uuid, p_member text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  update viaje.cs_partidas p set estado = 'cancelada', version = version + 1, updated_at = now() where p.id = p_id and p.estado in ('sala','jugando') and (viaje.cs_lado(p, p_member) is not null or p.creada_por = p_member);
  if not found and exists (select 1 from viaje.cs_partidas where id = p_id and estado in ('sala','jugando')) then raise exception 'no_juega'; end if;
  return viaje.cs_ver();
end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'viaje' and p.proname like 'cs\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    if f::text !~ 'cs_(lado|llana|avisar)\(' then execute format('grant execute on function %s to anon', f); end if;
  end loop;
end $$;
commit;
notify pgrst, 'reload schema';

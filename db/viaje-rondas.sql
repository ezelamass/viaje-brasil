-- Unánimo y Tutti Frutti: un solo motor de rondas. Se corre con execute_sql después de viaje-codigo.sql. Se puede repetir. Todo en `viaje`.
-- La app NO lee estas tablas: todo pasa por funciones. Lo que escribe cada uno sale recién cuando cierra la ronda,
-- y desde ahí no se edita. Los puntos los anota cada uno a mano: la base nunca los calcula.
-- rd_*: las llama la app. rdx_*: internas.
begin;

create table if not exists viaje.rd_partidas (
  id uuid primary key,
  juego text not null check (juego in ('unanimo','tutti')),
  estado text not null default 'jugando' check (estado in ('jugando','fin','cancelada')),
  fase text not null default 'previa' check (fase in ('previa','escribiendo','revision','tabla')),
  jugadores jsonb not null,                    -- ["eze","luli",…], en orden de mesa
  rondas int not null check (rondas between 1 and 30),
  ronda int not null default 1,
  segundos int check (segundos between 20 and 300), -- null: sin límite
  categorias jsonb not null default '[]',      -- Tutti Frutti
  consigna text,                               -- Unánimo: la consigna. Tutti Frutti: la letra, que sale al empezar
  usadas jsonb not null default '[]',
  lector text not null references viaje.members(id),  -- lee la consigna y abre la puesta en común
  empieza_at timestamptz,
  corta_at timestamptz,                        -- hasta cuándo se escribe; null: todavía no se sabe
  corto text references viaje.members(id),     -- quién cantó STOP o ¡Basta!
  turno text,                                  -- Unánimo: quién lee ahora; null: ya se leyó todo
  cantadas jsonb not null default '[]',        -- Unánimo: [{"de":"eze","palabra":"…","manos":{"eze":0,"luli":3}}]; con "anulada" si se leyó por error
  cat int not null default 0,                  -- Tutti Frutti: qué categoría se revisa
  tachadas jsonb not null default '{}',        -- Tutti Frutti: {"0:luli":true}, lo que la mesa no aceptó
  ganadores jsonb,
  movs int not null default 1,                 -- sube con cada cambio: dice qué respuesta es más nueva
  creada_por text not null references viaje.members(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- La hoja de cada uno. Queda atada al celular que la empezó (hash), solo por esa ronda.
create table if not exists viaje.rd_hojas (
  partida uuid not null references viaje.rd_partidas(id), ronda int not null, member text not null references viaje.members(id),
  hash text not null, seq bigint not null, palabras jsonb not null, listo boolean not null default false, at timestamptz not null default now(),
  primary key (partida, ronda, member)
);
-- item: en Unánimo el número de palabra cantada; en Tutti Frutti la categoría.
create table if not exists viaje.rd_puntos (
  partida uuid not null references viaje.rd_partidas(id), ronda int not null, member text not null references viaje.members(id), item int not null, pts int not null check (pts between 0 and 20),
  primary key (partida, ronda, member, item)
);
create table if not exists viaje.rd_presentes (partida uuid not null references viaje.rd_partidas(id), member text not null references viaje.members(id), at timestamptz not null default now(), primary key (partida, member));

do $$ declare t text; begin
  foreach t in array array['rd_partidas','rd_hojas','rd_puntos','rd_presentes'] loop
    execute format('alter table viaje.%I enable row level security', t);
    execute format('revoke all on viaje.%I from public, anon, authenticated', t);
  end loop;
end $$;

-- Los celulares dejan de escribir en corta_at; la base espera 2 s más a las hojas que vienen en camino. Recién ahí
-- se ven. Nadie tiene que apretar nada para que la ronda cierre, así que no se traba si se cae un celular.
create or replace function viaje.rdx_fase(p viaje.rd_partidas) returns text language sql volatile set search_path = '' as $$
  select case when p.fase = 'escribiendo' and clock_timestamp() > p.corta_at + interval '2 seconds' then 'revision' else p.fase end;
$$;

-- Cuántas palabras suyas no se dijeron todavía.
create or replace function viaje.rdx_sin_leer(p viaje.rd_partidas, m text) returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from viaje.rd_hojas h, jsonb_array_elements_text(h.palabras) with ordinality w(t, i)
  where h.partida = p.id and h.ronda = p.ronda and h.member = m and w.t <> ''
    and not exists (select 1 from jsonb_array_elements(p.cantadas) c where (c->'manos'->>m)::int = w.i - 1);
$$;

-- A quién le toca leer después de `p_de` (null: el primero), dando una sola vuelta desde el lector. Saltea al que no tiene nada nuevo.
create or replace function viaje.rdx_proximo(p viaje.rd_partidas, p_de text) returns text language sql stable security definer set search_path = '' as $$
  with j as (select x.m, x.o from jsonb_array_elements_text(p.jugadores) with ordinality x(m, o)),
  v as (select m, (o - (select o from j where m = p.lector) + jsonb_array_length(p.jugadores)) % jsonb_array_length(p.jugadores) pos from j)
  select m from v where (p_de is null or pos > (select pos from v where m = p_de)) and viaje.rdx_sin_leer(p, m) > 0 order by pos limit 1;
$$;

create or replace function viaje.rdx_ver(p viaje.rd_partidas) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare f text := viaje.rdx_fase(p);
begin
  return to_jsonb(p) || jsonb_build_object(
    'fase', f,
    'turno', case when f = 'revision' and p.fase = 'escribiendo' and p.juego = 'unanimo' then viaje.rdx_proximo(p, null) else p.turno end,
    'ahora', clock_timestamp(),
    'presentes', (select coalesce(jsonb_agg(x.member order by x.at), '[]') from viaje.rd_presentes x where x.partida = p.id),
    'listos', (select coalesce(jsonb_agg(h.member), '[]') from viaje.rd_hojas h where h.partida = p.id and h.ronda = p.ronda and h.listo),
    -- Acá está el secreto: mientras se escribe, las hojas no salen de la base.
    'hojas', case when f in ('revision','tabla') or p.estado = 'fin' then (select coalesce(jsonb_object_agg(h.member, h.palabras), '{}') from viaje.rd_hojas h where h.partida = p.id and h.ronda = p.ronda) else '{}' end,
    'puntos', (select coalesce(jsonb_object_agg(q.member, q.j), '{}') from (select member, jsonb_object_agg(item::text, pts) j from viaje.rd_puntos where partida = p.id and ronda = p.ronda group by member) q),
    'sumas', (select coalesce(jsonb_object_agg(q.ronda::text, q.j), '{}') from (
        select s.ronda, jsonb_object_agg(s.member, s.t) j from (select ronda, member, sum(pts) t from viaje.rd_puntos where partida = p.id group by 1, 2) s group by s.ronda) q));
end $$;

create or replace function viaje.rdx_por_id(p_id uuid) returns jsonb language sql volatile security definer set search_path = '' as $$
  select viaje.rdx_ver(p) from viaje.rd_partidas p where p.id = p_id;
$$;

-- Lo que ven todos: la partida en curso de ese juego, o la que terminó hace poco.
create or replace function viaje.rd_ver(p_juego text) returns jsonb language sql stable security definer set search_path = '' as $$
  select viaje.rdx_ver(p) from viaje.rd_partidas p
  where p.juego = p_juego and ((p.estado = 'jugando' and p.updated_at > now() - interval '3 hours') or (p.estado = 'fin' and p.updated_at > now() - interval '20 minutes'
      and not exists (select 1 from viaje.rd_partidas q where q.juego = p.juego and q.created_at > p.created_at))) -- cancelar la revancha no revive la anterior
  order by (p.estado <> 'fin') desc, p.created_at desc limit 1;
$$;

-- Traba la partida y controla que la jugada sea para lo que está pasando ahora. Si otro se adelantó: 'cambio'.
create or replace function viaje.rdx_tomar(p_id uuid, p_member text, p_ronda int, p_fases text[]) returns viaje.rd_partidas language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.rd_partidas;
begin
  select * into p from viaje.rd_partidas where id = p_id for update;
  if not found or p.estado <> 'jugando' then raise exception 'terminada'; end if;
  if not p.jugadores ? p_member then raise exception 'no_juega'; end if;
  if p.fase = 'escribiendo' and viaje.rdx_fase(p) = 'revision' then
    update viaje.rd_partidas set fase = 'revision', turno = case when p.juego = 'unanimo' then viaje.rdx_proximo(p, null) end, movs = movs + 1 where id = p_id returning * into p;
  end if;
  if p.ronda is distinct from p_ronda or not p.fase = any (p_fases) then raise exception 'cambio'; end if;
  return p;
end $$;

-- Un aviso que falla (o que ya se desarmó) nunca frena la partida.
create or replace function viaje.rdx_avisar(p_para text[], p_title text, p_body text, p_tag text, p_ir text) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform viaje.push_mandar(p_para, p_title, p_body, p_tag, p_ir);
exception when others then raise warning 'rdx_avisar: %', sqlerrm;
end $$;

-- p_avisar: en la revancha ya están todos en la mesa.
create or replace function viaje.rd_crear(p_id uuid, p_member text, p_juego text, p_jugadores jsonb, p_rondas int, p_segundos int, p_categorias jsonb, p_consigna text, p_avisar boolean default true)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare n int; cats jsonb := '[]'; c text := btrim(coalesce(p_consigna, '')); nombre text;
begin
  if exists (select 1 from viaje.rd_partidas where id = p_id) then return viaje.rd_ver(p_juego); end if; -- reintento
  if p_juego is null or p_juego not in ('unanimo','tutti') then raise exception 'juego_invalido'; end if;
  if jsonb_typeof(p_jugadores) is distinct from 'array' then raise exception 'jugadores_invalidos'; end if;
  n := jsonb_array_length(p_jugadores);
  if n < (case p_juego when 'unanimo' then 3 else 2 end) or n <> (select count(distinct x) from jsonb_array_elements_text(p_jugadores) x)
     or exists (select 1 from jsonb_array_elements_text(p_jugadores) x where not exists (select 1 from viaje.members where id = x)) then raise exception 'jugadores_invalidos'; end if;
  if p_rondas is null or p_rondas not between 1 and 10 then raise exception 'rondas_invalidas'; end if;
  if p_juego = 'unanimo' then
    if length(c) not between 3 and 120 then raise exception 'consigna_invalida'; end if;
  else
    c := null;
    if jsonb_typeof(p_categorias) is distinct from 'array' then raise exception 'categorias_invalidas'; end if;
    select jsonb_agg(btrim(x) order by o) into cats from jsonb_array_elements_text(p_categorias) with ordinality q(x, o);
    if cats is null or jsonb_array_length(cats) not between 2 and 10 or (select count(distinct lower(x)) from jsonb_array_elements_text(cats) x where length(x) between 1 and 30) <> jsonb_array_length(cats) then raise exception 'categorias_invalidas'; end if;
  end if;
  perform pg_advisory_xact_lock(hashtext('viaje.rd_crear.' || p_juego)); -- dos que arman a la vez
  if exists (select 1 from viaje.rd_partidas where juego = p_juego and estado = 'jugando' and updated_at > now() - interval '3 hours') then raise exception 'en_curso'; end if;
  update viaje.rd_partidas set estado = 'cancelada', movs = movs + 1, updated_at = now() where juego = p_juego and estado = 'jugando';
  insert into viaje.rd_partidas (id, juego, jugadores, rondas, segundos, categorias, consigna, usadas, lector, creada_por)
    values (p_id, p_juego, p_jugadores, p_rondas, case p_juego when 'unanimo' then p_segundos end, cats, c, case when c is null then '[]' else jsonb_build_array(c) end,
      case when p_jugadores ? p_member then p_member else p_jugadores->>0 end, p_member);
  insert into viaje.rd_presentes (partida, member) select p_id, p_member where p_jugadores ? p_member on conflict do nothing;
  if p_avisar then
    select name into nombre from viaje.members where id = p_member;
    perform viaje.rdx_avisar(array(select x from jsonb_array_elements_text(p_jugadores) x where x <> p_member), nombre || ' armó un ' || case p_juego when 'unanimo' then 'Unánimo' else 'Tutti Frutti' end, 'Jugás. Entrá', 'rd-' || p_id, 'equipos:' || p_juego);
  end if;
  return viaje.rd_ver(p_juego);
end $$;

create or replace function viaje.rd_presente(p_id uuid, p_member text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  insert into viaje.rd_presentes (partida, member) select p.id, p_member from viaje.rd_partidas p where p.id = p_id and p.jugadores ? p_member on conflict do nothing;
  if found then update viaje.rd_partidas set movs = movs + 1 where id = p_id; end if;
  return viaje.rdx_por_id(p_id);
end $$;

-- Cambiar la consigna, antes de empezar a escribir.
create or replace function viaje.rd_consigna(p_id uuid, p_member text, p_ronda int, p_texto text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.rd_partidas; t text := btrim(coalesce(p_texto, ''));
begin
  p := viaje.rdx_tomar(p_id, p_member, p_ronda, '{previa}');
  if p.juego <> 'unanimo' or length(t) not between 3 and 120 then raise exception 'consigna_invalida'; end if;
  update viaje.rd_partidas set consigna = t, usadas = case when usadas ? t then usadas else usadas || to_jsonb(t) end, movs = movs + 1, updated_at = now() where id = p_id;
  return viaje.rdx_por_id(p_id);
end $$;

-- Arranca la ronda para todos. En Tutti Frutti la letra la sortea la base y deja 4 s para la ruleta.
create or replace function viaje.rd_escribir(p_id uuid, p_member text, p_ronda int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.rd_partidas; l text; t0 timestamptz := clock_timestamp();
begin
  p := viaje.rdx_tomar(p_id, p_member, p_ronda, '{previa}');
  if p.juego = 'tutti' then
    select x into l from unnest(string_to_array('A B C D E F G H I J L M N O P R S T U V Z', ' ')) x where not p.usadas ? x order by gen_random_uuid() limit 1;
    if l is null then raise exception 'sin_letras'; end if;
    t0 := t0 + interval '4 seconds';
  end if;
  update viaje.rd_partidas set fase = 'escribiendo', consigna = coalesce(l, consigna), usadas = case when l is null then usadas else usadas || to_jsonb(l) end,
    empieza_at = t0, corta_at = t0 + make_interval(secs => segundos), corto = null, turno = null, cantadas = '[]', cat = 0, tachadas = '{}', movs = movs + 1, updated_at = now() where id = p_id;
  return viaje.rdx_por_id(p_id);
end $$;

-- Guarda la hoja mientras se pueda escribir. p_seq: una copia vieja que llega tarde no pisa a la nueva.
create or replace function viaje.rdx_hoja(p viaje.rd_partidas, p_member text, p_token text, p_seq bigint, p_palabras jsonb, p_listo boolean) returns void language plpgsql volatile security definer set search_path = '' as $$
declare h text := encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex'); w jsonb; viejo text;
begin
  if length(coalesce(p_token, '')) < 20 then raise exception 'token_invalido'; end if;
  if p.fase <> 'escribiendo' or viaje.rdx_fase(p) <> 'escribiendo' then raise exception 'cerrada'; end if;
  if jsonb_typeof(p_palabras) is distinct from 'array' or jsonb_array_length(p_palabras) <> (case p.juego when 'unanimo' then 5 else jsonb_array_length(p.categorias) end) then raise exception 'hoja_invalida'; end if;
  select jsonb_agg(btrim(regexp_replace(left(coalesce(x, ''), 60), '\s+', ' ', 'g')) order by o) into w from jsonb_array_elements_text(p_palabras) with ordinality q(x, o);
  insert into viaje.rd_hojas as j (partida, ronda, member, hash, seq, palabras, listo) values (p.id, p.ronda, p_member, h, p_seq, w, p_listo)
    on conflict (partida, ronda, member) do update set seq = excluded.seq, palabras = excluded.palabras, listo = excluded.listo, at = now() where j.hash = excluded.hash and j.seq <= excluded.seq;
  if not found then
    select hash into viejo from viaje.rd_hojas where partida = p.id and ronda = p.ronda and member = p_member;
    if viejo is distinct from h then raise exception 'otro_celu'; end if;
  end if;
end $$;

-- p_listo solo en Unánimo sin límite: cuando están todos, cierra sola.
create or replace function viaje.rd_guardar(p_id uuid, p_member text, p_token text, p_ronda int, p_seq bigint, p_palabras jsonb, p_listo boolean default false) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.rd_partidas; estaba boolean;
begin
  select * into p from viaje.rd_partidas where id = p_id;
  if not found or p.estado <> 'jugando' then raise exception 'terminada'; end if;
  if not p.jugadores ? p_member then raise exception 'no_juega'; end if;
  if p.ronda is distinct from p_ronda then raise exception 'cerrada'; end if;
  select listo into estaba from viaje.rd_hojas where partida = p_id and ronda = p_ronda and member = p_member;
  if coalesce(p_listo, false) is distinct from coalesce(estaba, false) then -- los dos últimos a la vez
    select * into p from viaje.rd_partidas where id = p_id for update;
    if p.ronda is distinct from p_ronda then raise exception 'cerrada'; end if;
  end if;
  perform viaje.rdx_hoja(p, p_member, p_token, p_seq, p_palabras, coalesce(p_listo, false));
  if coalesce(p_listo, false) is distinct from coalesce(estaba, false) then
    update viaje.rd_partidas set movs = movs + 1, updated_at = now(),
      corta_at = case when p.juego = 'unanimo' and p_listo and (select count(*) from viaje.rd_hojas where partida = p_id and ronda = p_ronda and listo) = jsonb_array_length(p.jugadores) then clock_timestamp() - interval '3 seconds' else corta_at end
    where id = p_id;
  end if;
  return viaje.rdx_por_id(p_id);
end $$;

-- STOP y ¡Basta! (p_completa: hay que tener todo lleno) o cerrar igual porque falta alguien. Los demás tienen unos 3 s: el cuarto es lo que tardan en enterarse.
create or replace function viaje.rd_cortar(p_id uuid, p_member text, p_token text, p_ronda int, p_seq bigint, p_palabras jsonb, p_completa boolean) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.rd_partidas; fin timestamptz := clock_timestamp() + interval '4 seconds';
begin
  p := viaje.rdx_tomar(p_id, p_member, p_ronda, '{escribiendo}');
  if clock_timestamp() < p.empieza_at then raise exception 'cambio'; end if;
  if p_palabras is not null then perform viaje.rdx_hoja(p, p_member, p_token, p_seq, p_palabras, false); end if;
  if p_completa and (p_palabras is null or exists (select 1 from jsonb_array_elements_text(p_palabras) x where btrim(coalesce(x, '')) = '')) then raise exception 'falta_completar'; end if;
  if p.corta_at is null or p.corta_at > fin then
    update viaje.rd_partidas set corta_at = fin, corto = case when p_completa then p_member end, movs = movs + 1, updated_at = now() where id = p_id;
  end if;
  return viaje.rdx_por_id(p_id);
end $$;

-- Unánimo: el que tiene el turno dice una palabra suya en voz alta. p_i null: se equivocó, anula la última. No se borra:
-- si otra ocupara su lugar, una mano levantada para la anterior caería en la nueva.
create or replace function viaje.rd_leer(p_id uuid, p_member text, p_ronda int, p_i int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.rd_partidas; t text; n int;
begin
  p := viaje.rdx_tomar(p_id, p_member, p_ronda, '{revision}');
  if p.turno is distinct from p_member then raise exception 'no_es_tu_turno'; end if;
  n := jsonb_array_length(p.cantadas);
  if p_i is null then
    if n = 0 or p.cantadas->(n - 1)->>'de' <> p_member or p.cantadas->(n - 1) ? 'anulada' then raise exception 'cambio'; end if;
    delete from viaje.rd_puntos where partida = p_id and ronda = p_ronda and item = n - 1;
    update viaje.rd_partidas set cantadas = jsonb_set(cantadas, array[(n - 1)::text], (cantadas->(n - 1)) || '{"manos":{},"anulada":true}'), movs = movs + 1, updated_at = now() where id = p_id;
  else
    select palabras->>p_i into t from viaje.rd_hojas where partida = p_id and ronda = p_ronda and member = p_member;
    if p_i < 0 or coalesce(t, '') = '' or exists (select 1 from jsonb_array_elements(p.cantadas) c where (c->'manos'->>p_member)::int = p_i) then raise exception 'ya_dicha'; end if;
    update viaje.rd_partidas set cantadas = cantadas || jsonb_build_array(jsonb_build_object('de', p_member, 'palabra', t, 'manos', jsonb_build_object(p_member, p_i))), movs = movs + 1, updated_at = now() where id = p_id;
  end if;
  return viaje.rdx_por_id(p_id);
end $$;

-- Levantar la mano con una palabra propia (p_i), o bajarla (null). También sirve para una que ya pasó.
create or replace function viaje.rd_mano(p_id uuid, p_member text, p_ronda int, p_n int, p_i int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.rd_partidas; c jsonb; t text;
begin
  p := viaje.rdx_tomar(p_id, p_member, p_ronda, '{revision,tabla}');
  c := case when p_n >= 0 then p.cantadas->p_n end;
  if p.juego <> 'unanimo' or c is null or c ? 'anulada' or c->>'de' = p_member then raise exception 'cambio'; end if;
  if p_i is null then
    delete from viaje.rd_puntos where partida = p_id and ronda = p_ronda and member = p_member and item = p_n;
    c := jsonb_set(c, '{manos}', (c->'manos') - p_member);
  else
    select palabras->>p_i into t from viaje.rd_hojas where partida = p_id and ronda = p_ronda and member = p_member;
    if p_i < 0 or coalesce(t, '') = '' or exists (select 1 from jsonb_array_elements(p.cantadas) with ordinality x(j, o) where o - 1 <> p_n and (j->'manos'->>p_member)::int = p_i) then raise exception 'ya_dicha'; end if;
    c := jsonb_set(c, array['manos', p_member], to_jsonb(p_i));
  end if;
  update viaje.rd_partidas set cantadas = jsonb_set(cantadas, array[p_n::text], c), movs = movs + 1, updated_at = now() where id = p_id;
  return viaje.rdx_por_id(p_id);
end $$;

-- Pasa el turno de leer. Lo puede hacer cualquiera: si al que le toca se le murió el celular, no se traba. p_a: volver a alguien que quedó con palabras.
create or replace function viaje.rd_turno(p_id uuid, p_member text, p_ronda int, p_de text, p_a text default null) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.rd_partidas;
begin
  p := viaje.rdx_tomar(p_id, p_member, p_ronda, '{revision}');
  if p.juego <> 'unanimo' or p.turno is distinct from p_de then raise exception 'cambio'; end if;
  if p_a is null and p_de is null then raise exception 'cambio'; end if;
  if p_a is not null and (not p.jugadores ? p_a or viaje.rdx_sin_leer(p, p_a) = 0) then raise exception 'cambio'; end if;
  update viaje.rd_partidas set turno = coalesce(p_a, viaje.rdx_proximo(p, p_de)), movs = movs + 1, updated_at = now() where id = p_id;
  return viaje.rdx_por_id(p_id);
end $$;

-- Tutti Frutti: qué categoría mira toda la mesa. p_de: la que veía el que tocó.
create or replace function viaje.rd_categoria(p_id uuid, p_member text, p_ronda int, p_de int, p_a int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.rd_partidas;
begin
  p := viaje.rdx_tomar(p_id, p_member, p_ronda, '{revision}');
  if p.juego <> 'tutti' or p.cat is distinct from p_de or p_a is null or p_a < 0 or p_a >= jsonb_array_length(p.categorias) then raise exception 'cambio'; end if;
  update viaje.rd_partidas set cat = p_a, movs = movs + 1, updated_at = now() where id = p_id;
  return viaje.rdx_por_id(p_id);
end $$;

-- La mesa no acepta una palabra (o la vuelve a aceptar).
create or replace function viaje.rd_tachar(p_id uuid, p_member text, p_ronda int, p_cat int, p_de text, p_si boolean) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.rd_partidas; k text := p_cat || ':' || p_de;
begin
  p := viaje.rdx_tomar(p_id, p_member, p_ronda, '{revision,tabla}');
  if p.juego <> 'tutti' or k is null or not p.jugadores ? p_de or p_cat < 0 or p_cat >= jsonb_array_length(p.categorias) then raise exception 'cambio'; end if;
  update viaje.rd_partidas set tachadas = case when p_si then tachadas || jsonb_build_object(k, true) else tachadas - k end, movs = movs + 1, updated_at = now() where id = p_id;
  return viaje.rdx_por_id(p_id);
end $$;

-- Cada uno anota lo suyo. No se compara con nada: si no cierra, avisa la app y decide la mesa. p_pts null: lo borra.
create or replace function viaje.rd_anotar(p_id uuid, p_member text, p_ronda int, p_item int, p_pts int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.rd_partidas;
begin
  p := viaje.rdx_tomar(p_id, p_member, p_ronda, '{revision,tabla}');
  if p.juego = 'unanimo' then
    if p_item is null or p_item < 0 or not coalesce(p.cantadas->p_item->'manos' ? p_member, false) then raise exception 'falta_mano'; end if;
    if p_pts is not null and (p_pts = 1 or p_pts not between 0 and jsonb_array_length(p.jugadores)) then raise exception 'puntos_invalidos'; end if;
  else
    if p_item is null or p_item < 0 or p_item >= jsonb_array_length(p.categorias) or (p_pts is not null and p_pts not in (0, 5, 10, 20)) then raise exception 'puntos_invalidos'; end if;
  end if;
  if p_pts is null then
    delete from viaje.rd_puntos where partida = p_id and ronda = p_ronda and member = p_member and item = p_item;
  else
    insert into viaje.rd_puntos values (p_id, p_ronda, p_member, p_item, p_pts) on conflict (partida, ronda, member, item) do update set pts = excluded.pts;
  end if;
  update viaje.rd_partidas set movs = movs + 1, updated_at = now() where id = p_id;
  return viaje.rdx_por_id(p_id);
end $$;

-- Cierra la puesta en común y muestra la tabla. p_si false: vuelve, si alguien se apuró.
create or replace function viaje.rd_tabla(p_id uuid, p_member text, p_ronda int, p_si boolean default true) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.rd_partidas;
begin
  p := viaje.rdx_tomar(p_id, p_member, p_ronda, case when p_si then '{revision}'::text[] else '{tabla}'::text[] end);
  if p_si and p.turno is not null then raise exception 'falta_leer'; end if;
  update viaje.rd_partidas set fase = case when p_si then 'tabla' else 'revision' end, movs = movs + 1, updated_at = now() where id = p_id;
  return viaje.rdx_por_id(p_id);
end $$;

-- Los que van primeros, con algún punto.
create or replace function viaje.rdx_punta(p_id uuid) returns text[] language sql stable security definer set search_path = '' as $$
  with t as (select member, sum(pts) s from viaje.rd_puntos where partida = p_id group by member)
  select coalesce(array_agg(member order by member), '{}') from t where s > 0 and s = (select max(s) from t);
$$;

-- Ronda siguiente, o la extra si terminaron empatados.
create or replace function viaje.rd_seguir(p_id uuid, p_member text, p_ronda int, p_consigna text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.rd_partidas; c text := btrim(coalesce(p_consigna, '')); n int; i int;
begin
  p := viaje.rdx_tomar(p_id, p_member, p_ronda, '{tabla}');
  if p.ronda >= p.rondas and (cardinality(viaje.rdx_punta(p_id)) < 2 or p.ronda >= 20) then raise exception 'cambio'; end if;
  if p.juego = 'unanimo' and length(c) not between 3 and 120 then raise exception 'consigna_invalida'; end if;
  n := jsonb_array_length(p.jugadores);
  select o into i from jsonb_array_elements_text(p.jugadores) with ordinality x(m, o) where m = p.lector; -- desde 1: ya es el índice del siguiente
  update viaje.rd_partidas set ronda = ronda + 1, rondas = greatest(rondas, ronda + 1), fase = 'previa', lector = jugadores->>(i % n), consigna = case when juego = 'unanimo' then c end,
    usadas = case when juego = 'unanimo' and not usadas ? c then usadas || to_jsonb(c) else usadas end,
    empieza_at = null, corta_at = null, corto = null, turno = null, cantadas = '[]', cat = 0, tachadas = '{}', movs = movs + 1, updated_at = now() where id = p_id;
  return viaje.rdx_por_id(p_id);
end $$;

-- Podio. Ganan todos los que quedaron primeros. Se puede cortar antes de la última ronda: cuenta lo jugado.
create or replace function viaje.rd_final(p_id uuid, p_member text, p_ronda int) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare p viaje.rd_partidas; g text[];
begin
  p := viaje.rdx_tomar(p_id, p_member, p_ronda, '{tabla}');
  g := viaje.rdx_punta(p_id);
  update viaje.rd_partidas set estado = 'fin', ganadores = to_jsonb(g), movs = movs + 1, updated_at = now() where id = p_id;
  insert into viaje.wins (id, game, member, points, created_by)
    select md5(p_id::text || x)::uuid, case p.juego when 'unanimo' then 'Unánimo' else 'Tutti Frutti' end, x, 3, p_member from unnest(g) x on conflict (id) do nothing;
  return viaje.rdx_por_id(p_id);
end $$;

create or replace function viaje.rd_terminar(p_id uuid, p_member text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  update viaje.rd_partidas p set estado = 'cancelada', movs = movs + 1, updated_at = now() where p.id = p_id and p.estado = 'jugando' and (p.jugadores ? p_member or p.creada_por = p_member);
  if not found and exists (select 1 from viaje.rd_partidas where id = p_id and estado = 'jugando') then raise exception 'no_juega'; end if;
  return viaje.rdx_por_id(p_id);
end $$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'viaje' and p.proname ~ '^rdx?_' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    if f::text !~ 'rdx_' then execute format('grant execute on function %s to anon', f); end if;
  end loop;
end $$;
commit;
notify pgrst, 'reload schema';

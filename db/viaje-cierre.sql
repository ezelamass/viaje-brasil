-- Cierre de los gastos: quién le pasa cuánto a quién, en pesos. Se corre con execute_sql,
-- después de viaje-premios.sql y viaje-avisos.sql. Todo dentro de `viaje`.
begin;

-- ---------- Estado del cierre ----------
alter table viaje.trip
  add column if not exists gastos_cierran date not null default '2027-01-11',
  add column if not exists gastos_cerrados_at timestamptz,
  -- Si se reabrió, no se vuelve a cerrar solo: lo cierra alguien cuando terminan de cargar.
  add column if not exists gastos_reabiertos_at timestamptz;
-- En producción quedó además trip.gastos_ars_per_brl, de una primera versión que congelaba una cotización al cerrar. No se usa.

-- ---------- Premios: valen plata y se descuentan al cierre, no en un gasto ----------
alter table viaje.premios add column if not exists amount_brl_cents bigint check (amount_brl_cents between 1 and 10000000);
alter table viaje.premios add column if not exists ars_per_brl numeric check (ars_per_brl > 0); -- la del momento en que se dio
grant update (amount_brl_cents) on viaje.premios to anon;
-- Un celular con la versión anterior no puede además ponerlo en un gasto: se descontaría dos veces.
alter table viaje.expenses drop constraint if exists expenses_premios_check;
alter table viaje.expenses add constraint expenses_premios_check check (cardinality(premios) = 0);

-- ---------- Pagos del cierre ----------
create table if not exists viaje.pagos (
  id uuid primary key default gen_random_uuid(),
  de text not null references viaje.members(id),
  para text not null references viaje.members(id),
  ars bigint not null check (ars > 0),                 -- pesos enteros: lo que se transfiere
  pagado_at timestamptz,
  pagado_por text references viaje.members(id),
  con_comprobante boolean not null default false,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (de <> para)
);
-- Aparte y sin permiso de lectura: un comprobante tiene nombre y cuenta de alguien.
create table if not exists viaje.comprobantes (
  pago uuid primary key references viaje.pagos(id),
  photo text not null check (photo like 'data:image/jpeg;base64,%' and length(photo) < 600000),
  created_at timestamptz not null default now()
);
alter table viaje.pagos enable row level security;
alter table viaje.comprobantes enable row level security;
revoke all on viaje.pagos, viaje.comprobantes from public, anon, authenticated;
grant select on viaje.pagos to anon;                   -- escribir, solo con las funciones de abajo
drop policy if exists r on viaje.pagos;
create policy r on viaje.pagos for select to anon using (true);

-- ---------- Con las cuentas cerradas no se toca nada que cambie el resultado ----------
create or replace function viaje.gastos_candado()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  c timestamptz;
  r numeric;
begin
  -- El lock ordena un alta que llega justo mientras otro cierra: entra antes, o se rechaza.
  select gastos_cerrados_at, ars_per_brl into c, r from viaje.trip where id = 1 for key share;
  if c is not null then raise exception 'gastos_cerrados'; end if;
  -- La cotización es la del momento en que se cargó y no se toca más: editar el gasto no le cambia la deuda a nadie.
  if tg_op = 'UPDATE' and old.ars_per_brl is not null then
    new.ars_per_brl := old.ars_per_brl;
  else
    new.ars_per_brl := round(coalesce(new.ars_per_brl, r), 4); -- sin señal en vivo (o con la app vieja), la última conocida
  end if;
  return new;
end $$;
drop trigger if exists candado on viaje.expenses;
drop trigger if exists candado on viaje.premios;
create trigger candado before insert or update on viaje.expenses for each row execute function viaje.gastos_candado();
create trigger candado before insert or update on viaje.premios for each row execute function viaje.gastos_candado();

-- ---------- La cuenta ----------
-- Misma cuenta que src/lib/balances.ts. 27720 es divisible por todos los números del 1 al 12:
-- con esa unidad ninguna división tiene resto y se redondea una sola vez, al final.
-- Cada gasto entra en pesos con su propia cotización; lo cargado en pesos, tal cual.
drop function if exists viaje.saldos_ars(numeric); -- la versión de una sola cotización
create or replace function viaje.saldos_ars()
returns table (member text, ars bigint)
language sql stable security definer set search_path = '' as $$
  with t as (
    select ars_per_brl as r from viaje.trip where id = 1
  ), g as (
    select payer, 27720 * amount_cents::numeric * case currency when 'ARS' then 10000 else round(coalesce(ars_per_brl, t.r) * 10000) end as u, (select array_agg(distinct s) from unnest(split) s) as entre
      from viaje.expenses, t where deleted_at is null
  ), p as (
    select premios.member as gana, 27720 * amount_brl_cents::numeric * round(coalesce(ars_per_brl, t.r) * 10000) as u
      from viaje.premios, t where deleted_at is null and amount_brl_cents is not null
  ), otros as (
    select count(*) - 1 as n from viaje.members
  ), mov as (
    select payer as m, u from g
    union all select s, -div(u, cardinality(entre)) from g, unnest(entre) s
    union all select gana, u from p
    union all select x.id, -div(p.u, otros.n) from p, otros, viaje.members x where x.id <> p.gana
  ), ex as (  -- pesos exactos = num / 27720000000
    select x.id, coalesce(sum(mov.u), 0) as num
      from viaje.members x left join mov on mov.m = x.id group by x.id
  ), r as (
    select id, num, mod(mod(num, 27720000000) + 27720000000, 27720000000) as resto from ex
  ), f as (
    select id, div(num - resto, 27720000000) as piso,
           row_number() over (order by resto desc, id collate "C") as orden,
           div(sum(resto) over (), 27720000000) as faltan
      from r
  )
  select f.id, (f.piso + case when f.orden <= f.faltan then 1 else 0 end)::bigint
         -- Lo que ya se pagó antes de reabrir cuenta como pagado.
         + coalesce((select sum(a.ars) from viaje.pagos a where a.de = f.id and a.pagado_at is not null and a.deleted_at is null), 0)::bigint
         - coalesce((select sum(a.ars) from viaje.pagos a where a.para = f.id and a.pagado_at is not null and a.deleted_at is null), 0)::bigint
    from f
$$;

-- p_auto: la app lo llama sola desde el día de cierre. Llamarla de más no hace nada.
create or replace function viaje.cerrar_gastos(p_auto boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  t viaje.trip;
  ids text[];
  v bigint[];
  i int;
  j int;
  m bigint;
begin
  select * into t from viaje.trip where id = 1 for update;
  if t.gastos_cerrados_at is not null then return; end if;
  if (now() at time zone 'America/Sao_Paulo')::date < t.gastos_cierran then raise exception 'cierre_temprano'; end if;
  if p_auto and t.gastos_reabiertos_at is not null then return; end if;
  if t.ars_per_brl is null and (exists (select 1 from viaje.expenses where deleted_at is null and currency = 'BRL' and ars_per_brl is null)
     or exists (select 1 from viaje.premios where deleted_at is null and amount_brl_cents is not null and ars_per_brl is null)) then
    raise exception 'sin_cotizacion';
  end if;

  update viaje.pagos set deleted_at = now() where pagado_at is null and deleted_at is null;
  select array_agg(s.member order by s.member collate "C"), array_agg(s.ars order by s.member collate "C")
    into ids, v from viaje.saldos_ars() s;
  if (select sum(x) from unnest(v) x) <> 0 then raise exception 'no_cierra'; end if;
  -- El que más debe le paga al que más le deben: como máximo 11 transferencias.
  loop
    i := null; j := null;
    for k in 1 .. cardinality(ids) loop
      if v[k] < 0 and (i is null or v[k] < v[i]) then i := k; end if;
      if v[k] > 0 and (j is null or v[k] > v[j]) then j := k; end if;
    end loop;
    exit when i is null;
    m := least(-v[i], v[j]);
    insert into viaje.pagos (de, para, ars) values (ids[i], ids[j], m);
    v[i] := v[i] + m;
    v[j] := v[j] - m;
  end loop;
  update viaje.trip set gastos_cerrados_at = now() where id = 1;
end $$;

-- «Falta un gasto»: lo pendiente se descarta y se recalcula al cerrar de nuevo. Lo pagado queda.
create or replace function viaje.reabrir_gastos()
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from viaje.trip where id = 1 and gastos_cerrados_at is not null for update;
  if not found then return; end if;
  update viaje.pagos set deleted_at = now() where pagado_at is null and deleted_at is null;
  update viaje.trip set gastos_cerrados_at = null, gastos_reabiertos_at = now()
   where id = 1;
end $$;

-- Lo marca el que paga o el que cobra. Reintentar no lo duplica, y sirve para sumar el comprobante después.
create or replace function viaje.marcar_pago(p_pago uuid, p_quien text, p_foto text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update viaje.pagos set pagado_at = coalesce(pagado_at, now()), pagado_por = coalesce(pagado_por, p_quien),
         con_comprobante = con_comprobante or p_foto is not null
   where id = p_pago and deleted_at is null and p_quien in (de, para);
  if not found then raise exception 'pago_viejo'; end if;
  if p_foto is not null then
    insert into viaje.comprobantes (pago, photo) values (p_pago, p_foto)
    on conflict (pago) do update set photo = excluded.photo, created_at = now();
  end if;
end $$;

create or replace function viaje.desmarcar_pago(p_pago uuid, p_quien text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  -- Con las cuentas reabiertas no: ese pago ya está descontado en lo que se va a recalcular.
  perform 1 from viaje.trip where id = 1 and gastos_cerrados_at is not null for key share;
  if not found then raise exception 'pago_viejo'; end if;
  update viaje.pagos set pagado_at = null, pagado_por = null, con_comprobante = false
   where id = p_pago and deleted_at is null and p_quien in (de, para);
  if not found then raise exception 'pago_viejo'; end if;
end $$;

-- La app no tiene login: esto evita que se liste o se abra por curiosidad, no que alguien se haga pasar por otro.
create or replace function viaje.comprobante(p_pago uuid, p_quien text)
returns text language sql stable security definer set search_path = '' as $$
  select c.photo from viaje.comprobantes c join viaje.pagos p on p.id = c.pago
   where p.id = p_pago and p.con_comprobante and p.deleted_at is null and p_quien in (p.de, p.para)
$$;

-- ---------- Avisos ----------
create or replace function viaje.push_pago()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  plata text := '$ ' || translate(to_char(new.ars, 'FM999,999,999,990'), ',', '.');
  de text := (select name from viaje.members where id = new.de);
  para text := (select name from viaje.members where id = new.para);
begin
  if tg_op = 'INSERT' then
    perform viaje.push_mandar(array[new.de], 'Cerraron las cuentas', 'Le tenés que pasar ' || plata || ' a ' || para, 'pago-' || new.id, 'gastos');
  elsif old.pagado_at is null and new.pagado_at is not null then
    if new.pagado_por = new.de then
      perform viaje.push_mandar(array[new.para], de || ' te pagó', plata || case when new.con_comprobante then ' · con comprobante' else '' end, 'pago-' || new.id, 'gastos');
    else
      perform viaje.push_mandar(array[new.de], para || ' anotó tu pago', plata, 'pago-' || new.id, 'gastos');
    end if;
  end if;
  return null;
exception when others then
  raise warning 'push_pago: %', sqlerrm;
  return null;
end $$;
drop trigger if exists push_pago on viaje.pagos;
create trigger push_pago after insert or update on viaje.pagos for each row execute function viaje.push_pago();

revoke all on function viaje.gastos_candado(), viaje.saldos_ars(), viaje.push_pago(), viaje.cerrar_gastos(boolean), viaje.reabrir_gastos(),
  viaje.marcar_pago(uuid, text, text), viaje.desmarcar_pago(uuid, text), viaje.comprobante(uuid, text) from public, anon, authenticated;
grant execute on function viaje.cerrar_gastos(boolean), viaje.reabrir_gastos(), viaje.marcar_pago(uuid, text, text),
  viaje.desmarcar_pago(uuid, text), viaje.comprobante(uuid, text) to anon;

commit;
notify pgrst, 'reload schema';

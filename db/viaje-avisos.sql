-- Avisos push: plan nuevo, gasto e historia. Se corre con execute_sql. Todo dentro de `viaje`.
-- La base arma el aviso y le pasa los celulares a la función `viaje-push`, que solo lo firma y lo manda.
-- Desarmarlo después del viaje: db/viaje-avisos-baja.sql.
begin;

create table if not exists viaje.push_subs (
  endpoint text primary key check (
    length(endpoint) < 1000
    -- Solo los servidores de avisos de verdad: si no, cualquiera nos haría pegarle a la URL que quiera.
    and endpoint ~ '^https://(fcm\.googleapis\.com|web\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)/'
  ),
  member text not null references viaje.members(id),
  p256dh text not null check (length(p256dh) between 80 and 100),
  auth text not null check (length(auth) between 16 and 40),
  updated_at timestamptz not null default now()
);
create index if not exists push_subs_member on viaje.push_subs (member);

-- A dónde llamar y con qué clave. La clave no va al repo: se carga a mano al desplegar.
create table if not exists viaje.push_config (
  id int primary key default 1 check (id = 1),
  url text not null,
  token text not null
);

-- La app no lee ni escribe estas tablas: solo puede anotar o borrar su celular con las dos funciones de abajo.
alter table viaje.push_subs enable row level security;
alter table viaje.push_config enable row level security;
revoke all on viaje.push_subs, viaje.push_config from public, anon, authenticated;

create or replace function viaje.push_alta(p_member text, p_endpoint text, p_p256dh text, p_auth text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into viaje.push_subs (endpoint, member, p256dh, auth) values (p_endpoint, p_member, p_p256dh, p_auth)
  on conflict (endpoint) do update set member = excluded.member, p256dh = excluded.p256dh, auth = excluded.auth, updated_at = now();
  -- Tope por persona: reinstalar deja celulares viejos.
  delete from viaje.push_subs where member = p_member and endpoint not in (
    select endpoint from viaje.push_subs where member = p_member order by updated_at desc limit 5);
end $$;

create or replace function viaje.push_baja(p_endpoint text)
returns void language sql security definer set search_path = '' as $$
  delete from viaje.push_subs where endpoint = p_endpoint;
$$;

create or replace function viaje.push_mandar(p_para text[], p_title text, p_body text, p_tag text, p_ir text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  subs jsonb;
  c viaje.push_config;
begin
  select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'keys', jsonb_build_object('p256dh', p256dh, 'auth', auth)))
    into subs from viaje.push_subs where member = any (p_para);
  if subs is null then return; end if;
  select * into c from viaje.push_config where id = 1;
  if not found then return; end if;
  -- pg_net lo manda después del commit: el alta no espera a que salga el aviso.
  perform net.http_post(
    url := c.url,
    body := jsonb_build_object('subs', subs, 'aviso', jsonb_build_object('title', p_title, 'body', p_body, 'tag', p_tag, 'ir', p_ir)),
    headers := jsonb_build_object('content-type', 'application/json', 'x-viaje-token', c.token),
    timeout_milliseconds := 20000);
end $$;

create or replace function viaje.push_avisar()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  todos text[];
  quien text;
  autor text;
  original text;
  plata text;
begin
  if tg_table_name = 'historias' then autor := new.member; else autor := new.created_by; end if;
  if autor is null then return null; end if; -- itinerario original: no lo cargó nadie desde la app
  select name into quien from viaje.members where id = autor;
  select array_agg(id) into todos from viaje.members where id <> autor;

  if tg_table_name = 'itinerary' then
    perform viaje.push_mandar(todos, quien || ' sumó un plan', new.title || coalesce(' · Día ' || new.block, ''), 'plan-' || new.id, 'plan');

  elsif tg_table_name = 'expenses' then
    plata := case new.currency when 'BRL' then 'R$ ' else '$ ' end || translate(to_char(new.amount_cents / 100.0, 'FM999,999,999,990.00'), ',.', '.,');
    if new.kind = 'transfer' then
      perform viaje.push_mandar(array_remove(new.split || new.payer, autor), 'Pago anotado',
        (select name from viaje.members where id = new.payer) || ' le pagó ' || plata || ' a ' || (select name from viaje.members where id = new.split[1]), 'gasto-' || new.id, 'gastos');
    else
      -- Solo a los que entran en el gasto.
      perform viaje.push_mandar(array_remove(new.split || new.payer, autor), quien || ' cargó un gasto',
        new.title || ' · ' || plata || case when cardinality(new.split) > 1 then ' entre ' || cardinality(new.split) else '' end, 'gasto-' || new.id, 'gastos');
    end if;

  elsif tg_table_name = 'historias' then
    if new.reply_to is not null then
      select member into original from viaje.historias where id = new.reply_to and member <> autor;
      if original is not null then
        perform viaje.push_mandar(array[original], quien || ' respondió tu historia', coalesce(new.caption, 'Tocá para verla'), 'resp-' || new.id, 'hoy');
        todos := array_remove(todos, original);
      end if;
    end if;
    -- Misma etiqueta por persona: la segunda foto reemplaza el aviso en vez de sumar otro.
    perform viaje.push_mandar(todos, quien || ' subió una historia', coalesce(new.caption, 'Dura 24 horas'), 'hist-' || autor, 'hoy');
  end if;
  return null;
exception when others then
  raise warning 'push_avisar: %', sqlerrm; -- un aviso que falla nunca frena lo que se está guardando
  return null;
end $$;

revoke all on function viaje.push_alta(text, text, text, text), viaje.push_baja(text),
  viaje.push_mandar(text[], text, text, text, text), viaje.push_avisar() from public, anon, authenticated;
grant execute on function viaje.push_alta(text, text, text, text), viaje.push_baja(text) to anon;

-- Solo al insertar: editar un plan o reintentar con mala señal no avisa de nuevo.
drop trigger if exists push_plan on viaje.itinerary;
drop trigger if exists push_gasto on viaje.expenses;
drop trigger if exists push_historia on viaje.historias;
create trigger push_plan after insert on viaje.itinerary for each row execute function viaje.push_avisar();
create trigger push_gasto after insert on viaje.expenses for each row execute function viaje.push_avisar();
create trigger push_historia after insert on viaje.historias for each row execute function viaje.push_avisar();

commit;
notify pgrst, 'reload schema';

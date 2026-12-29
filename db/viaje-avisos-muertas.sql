-- Celulares que dejaron de recibir avisos. Correr después de viaje-avisos.sql. Se puede repetir.
-- Cuando Google da de baja un celular (404/410), Android puede seguir entregando la misma suscripción muerta:
-- la app la volvía a anotar en cada apertura, rebotaba siempre y decía «Avisos prendidos».
-- Ahora la baja queda marcada, y push_alta contesta false para que el celular pida una nueva.
begin;

alter table viaje.push_subs add column if not exists muerta_at timestamptz;

-- La llaman la función viaje-push, si el aviso rebota, y la app al apagar los avisos.
create or replace function viaje.push_baja(p_endpoint text)
returns void language sql security definer set search_path = '' as $$
  update viaje.push_subs set muerta_at = now() where endpoint = p_endpoint and muerta_at is null;
$$;

drop function if exists viaje.push_alta(text, text, text, text); -- cambia lo que devuelve
create function viaje.push_alta(p_member text, p_endpoint text, p_p256dh text, p_auth text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from viaje.push_subs where endpoint = p_endpoint and muerta_at is not null) then return false; end if;
  insert into viaje.push_subs (endpoint, member, p256dh, auth) values (p_endpoint, p_member, p_p256dh, p_auth)
  on conflict (endpoint) do update set member = excluded.member, p256dh = excluded.p256dh, auth = excluded.auth, updated_at = now();
  -- Tope por persona: reinstalar deja celulares viejos.
  delete from viaje.push_subs where member = p_member and muerta_at is null and endpoint not in (
    select endpoint from viaje.push_subs where member = p_member and muerta_at is null order by updated_at desc limit 5);
  return true;
end $$;

create or replace function viaje.push_mandar(p_para text[], p_title text, p_body text, p_tag text, p_ir text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  subs jsonb;
  c viaje.push_config;
begin
  select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'keys', jsonb_build_object('p256dh', p256dh, 'auth', auth)))
    into subs from viaje.push_subs where member = any (p_para) and muerta_at is null;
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

revoke all on function viaje.push_alta(text, text, text, text), viaje.push_baja(text), viaje.push_mandar(text[], text, text, text, text) from public, anon, authenticated;
grant execute on function viaje.push_alta(text, text, text, text), viaje.push_baja(text) to anon;

commit;
notify pgrst, 'reload schema';

-- Cada uno carga y corrige su información de emergencia desde la app, con la misma clave del grupo.
begin;

-- Nada se pierde: antes de cada cambio queda copia de la ficha anterior. Nadie la lee desde la app.
create table if not exists viaje.emergencia_antes (
  id bigint generated always as identity primary key,
  fila jsonb not null,
  at timestamptz not null default now()
);
alter table viaje.emergencia_antes enable row level security;
revoke all on viaje.emergencia_antes from public, anon, authenticated;

-- p_datos trae SOLO lo que la persona cambió: así un celular con datos viejos no pisa lo demás.
create or replace function viaje.guardar_emergencia(p_clave text, p_member text, p_datos jsonb)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare c jsonb; v_contactos jsonb;
begin
  perform viaje.emergencias(p_clave); -- corta acá si la clave no es
  if jsonb_typeof(p_datos) is distinct from 'object' then raise exception 'datos_invalidos'; end if;
  if p_datos ? 'contactos' then
    if jsonb_typeof(p_datos->'contactos') <> 'array' or jsonb_array_length(p_datos->'contactos') > 4 then raise exception 'datos_invalidos'; end if;
    v_contactos := '[]';
    for c in select * from jsonb_array_elements(p_datos->'contactos') loop
      if coalesce(length(btrim(c->>'nombre')), 0) not between 1 and 60 or coalesce(c->>'tel', '') !~ '^\+[0-9]{8,15}$' then raise exception 'datos_invalidos'; end if;
      v_contactos := v_contactos || jsonb_build_array(jsonb_build_object('nombre', btrim(c->>'nombre'), 'tel', c->>'tel'));
    end loop;
  end if;

  insert into viaje.emergencia (member) values (p_member) on conflict (member) do nothing;
  insert into viaje.emergencia_antes (fila) select to_jsonb(e) from viaje.emergencia e where e.member = p_member for update;
  update viaje.emergencia e set
    nombre    = case when p_datos ? 'nombre'    then nullif(btrim(p_datos->>'nombre'), '')    else e.nombre end,
    dni       = case when p_datos ? 'dni'       then nullif(btrim(p_datos->>'dni'), '')       else e.dni end,
    cobertura = case when p_datos ? 'cobertura' then nullif(btrim(p_datos->>'cobertura'), '') else e.cobertura end,
    plan      = case when p_datos ? 'plan'      then nullif(btrim(p_datos->>'plan'), '')      else e.plan end,
    socio     = case when p_datos ? 'socio'     then nullif(btrim(p_datos->>'socio'), '')     else e.socio end,
    salud     = case when p_datos ? 'salud'     then nullif(btrim(p_datos->>'salud'), '')     else e.salud end,
    contactos = coalesce(v_contactos, e.contactos),
    dato_de   = (now() at time zone 'America/Sao_Paulo')::date
  where e.member = p_member;
  return viaje.emergencias(p_clave);
end $$;
revoke all on function viaje.guardar_emergencia(text, text, jsonb) from public, anon, authenticated;
grant execute on function viaje.guardar_emergencia(text, text, jsonb) to anon;

commit;
notify pgrst, 'reload schema';

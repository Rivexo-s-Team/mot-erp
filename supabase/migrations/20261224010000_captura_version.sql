-- Captura de una orden desde dos teléfonos (revisión de código, DISENO §8 bis, D79).
--
-- Cada envío reemplaza toda la captura, así que si dos personas abrían la
-- misma orden, la última en guardar pisaba lo de la otra sin aviso. Ahora la
-- orden lleva un contador de capturas y recuerda qué teléfono guardó al
-- último. Quien envía dice sobre qué contador capturó: si ya cambió y lo
-- cambió otro teléfono, el envío se rechaza y esa persona decide.
--
-- El reintento del mismo teléfono (por ejemplo, si se perdió la respuesta por
-- mala señal) nunca se rechaza.

alter table public.ordenes_servicio
  add column captura_version integer not null default 0,
  add column captura_dispositivo text;
comment on column public.ordenes_servicio.captura_version is
  'Cuántas veces se ha guardado la captura. Sirve para detectar que otro teléfono guardó antes.';
comment on column public.ordenes_servicio.captura_dispositivo is
  'Identificador del teléfono que guardó la captura al último (no es un dato personal).';

-- p_base: el contador sobre el que se capturó. Null = guardar de todos modos.
-- Devuelve el contador nuevo.
create function public.guardar_captura_versionada(
  p_orden uuid, p_captura jsonb, p_base integer, p_dispositivo text
)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_version integer;
  v_dispositivo text;
begin
  select captura_version, captura_dispositivo into v_version, v_dispositivo
  from public.ordenes_servicio where id = p_orden
  for update;

  if p_base is not null and v_version is not null and v_version <> p_base
     and v_dispositivo is distinct from p_dispositivo then
    raise exception 'Otra persona guardó cambios en esta orden.' using errcode = 'MT001';
  end if;

  -- Valida permisos y estado de la orden, y guarda todo.
  perform public.guardar_captura_orden(p_orden, p_captura);

  update public.ordenes_servicio
  set captura_version = captura_version + 1,
      captura_dispositivo = nullif(left(btrim(p_dispositivo), 64), '')
  where id = p_orden
  returning captura_version into v_version;
  return v_version;
end;
$$;
comment on function public.guardar_captura_versionada(uuid, jsonb, integer, text) is
  'Guarda la captura de una orden si nadie más la guardó desde que se abrió; si no, falla con MT001.';

revoke execute on function public.guardar_captura_versionada(uuid, jsonb, integer, text) from public, anon;
grant execute on function public.guardar_captura_versionada(uuid, jsonb, integer, text) to authenticated;

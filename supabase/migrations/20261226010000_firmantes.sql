-- Nombre de quien firma (revisión de código, DISENO §8 bis, D81).
--
-- En os_firmas solo hay renglón cuando la persona ya dibujó su firma, así que
-- un nombre y cargo escritos antes de firmar no llegaban al sistema: quedaban
-- solo en el teléfono. Ahora la orden guarda aparte lo escrito de quien va a
-- firmar. No cuenta como firma: cerrar la orden sigue exigiendo el trazo.

alter table public.ordenes_servicio add column firmantes jsonb;
comment on column public.ordenes_servicio.firmantes is
  'Nombre y cargo escritos de quienes van a firmar: {"tecnico": {"nombre", "cargo"}, "cliente": {…}}. La firma en sí está en os_firmas.';

create or replace function public.guardar_captura_versionada(
  p_orden uuid, p_captura jsonb, p_base integer, p_dispositivo text
)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_version integer;
  v_dispositivo text;
  v_firmantes jsonb;
  v_rol text;
  v_nombre text;
  v_cargo text;
begin
  select captura_version, captura_dispositivo, firmantes
  into v_version, v_dispositivo, v_firmantes
  from public.ordenes_servicio where id = p_orden
  for update;

  if p_base is not null and v_version is not null and v_version <> p_base
     and v_dispositivo is distinct from p_dispositivo then
    raise exception 'Otra persona guardó cambios en esta orden.' using errcode = 'MT001';
  end if;

  -- Valida permisos y estado de la orden, y guarda todo.
  perform public.guardar_captura_orden(p_orden, p_captura);

  -- Como las firmas: si la captura no trae la llave "firmas", no se tocan.
  if p_captura ? 'firmas' then
    v_firmantes := '{}'::jsonb;
    foreach v_rol in array array['tecnico', 'cliente'] loop
      v_nombre := left(btrim(coalesce(p_captura->'firmas'->v_rol->>'nombre', '')), 150);
      v_cargo := left(btrim(coalesce(p_captura->'firmas'->v_rol->>'cargo', '')), 150);
      if v_nombre <> '' or v_cargo <> '' then
        v_firmantes := v_firmantes
          || jsonb_build_object(v_rol, jsonb_build_object('nombre', v_nombre, 'cargo', v_cargo));
      end if;
    end loop;
    if v_firmantes = '{}'::jsonb then
      v_firmantes := null;
    end if;
  end if;

  update public.ordenes_servicio
  set captura_version = captura_version + 1,
      captura_dispositivo = nullif(left(btrim(p_dispositivo), 64), ''),
      firmantes = v_firmantes
  where id = p_orden
  returning captura_version into v_version;
  return v_version;
end;
$$;

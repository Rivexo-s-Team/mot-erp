-- Detalles de la revisión de código del 26 nov 2026 (DISENO §8 bis, D80).

-- ---------------------------------------------------------------------------
-- 1. Una cotización siempre nace en borrador
-- ---------------------------------------------------------------------------
-- El trigger de actualización ya impide saltarse "enviada"; al dar de alta
-- faltaba lo mismo (regla de D71: lo que se protege al actualizar se protege
-- al insertar).
create function public.cotizaciones_alta()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.estado := 'borrador';
  return new;
end;
$$;
revoke execute on function public.cotizaciones_alta() from public, anon, authenticated;
create trigger cotizaciones_alta before insert on public.cotizaciones
  for each row execute function public.cotizaciones_alta();

-- ---------------------------------------------------------------------------
-- 2. Una visita mensual del día 31 ya no se recorre al 28
-- ---------------------------------------------------------------------------
-- Antes cada fecha salía de sumar el periodo a la anterior: 31 ene → 28 feb →
-- 28 mar. Ahora sale de una fecha ancla más N periodos: 31 ene → 28 feb →
-- 31 mar. Si alguien cambia la próxima fecha a mano, esa fecha es el ancla nueva.
alter table public.visitas_programadas
  add column fecha_ancla date,
  add column periodos integer not null default 0 check (periodos >= 0);
update public.visitas_programadas set fecha_ancla = proxima_fecha;
alter table public.visitas_programadas alter column fecha_ancla set not null;
comment on column public.visitas_programadas.fecha_ancla is
  'Fecha de la que parten las siguientes: próxima = ancla + periodos × frecuencia.';
comment on column public.visitas_programadas.periodos is
  'Cuántos periodos han pasado desde la fecha ancla.';

create function public.visitas_programadas_ancla()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.fecha_ancla := new.proxima_fecha;
    new.periodos := 0;
  elsif new.periodos = old.periodos and (
          new.proxima_fecha is distinct from old.proxima_fecha
          or new.cada_cantidad is distinct from old.cada_cantidad
          or new.cada_unidad is distinct from old.cada_unidad) then
    -- Cambio a mano de la fecha o de la frecuencia: se empieza a contar de nuevo.
    new.fecha_ancla := new.proxima_fecha;
    new.periodos := 0;
  end if;
  return new;
end;
$$;
revoke execute on function public.visitas_programadas_ancla() from public, anon, authenticated;
create trigger visitas_programadas_ancla before insert or update on public.visitas_programadas
  for each row execute function public.visitas_programadas_ancla();

create or replace function public.programar_visita(p_visita uuid, p_tecnico uuid default null)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v public.visitas_programadas;
  v_cuenta uuid;
  v_orden uuid;
begin
  select * into v from public.visitas_programadas
  where id = p_visita and activa and deleted_at is null
  for update;
  if not found then
    raise exception 'Esa visita recurrente no existe o está pausada.' using errcode = 'P0001';
  end if;
  select cuenta_id into v_cuenta from public.contratos where id = v.contrato_id;

  insert into public.ordenes_servicio (
    tipo, cuenta_id, planta_id, contrato_id, equipo_cliente_id, robox_id,
    tecnico_id, fecha_programada, visita_programada_id
  ) values (
    'visita', v_cuenta, v.planta_id, v.contrato_id, v.equipo_cliente_id, v.robox_id,
    coalesce(p_tecnico, v.tecnico_id, (select auth.uid())), v.proxima_fecha, v.id
  ) returning id into v_orden;

  -- La siguiente sale del ancla, no de la fecha anterior: así un día 31 no se pierde.
  update public.visitas_programadas
  set periodos = periodos + 1,
      proxima_fecha = (fecha_ancla + case cada_unidad
        when 'dias' then make_interval(days => cada_cantidad * (periodos + 1))
        when 'semanas' then make_interval(weeks => cada_cantidad * (periodos + 1))
        else make_interval(months => cada_cantidad * (periodos + 1))
      end)::date
  where id = v.id;

  return v_orden;
end;
$$;

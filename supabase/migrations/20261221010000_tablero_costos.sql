-- Costeo simple, paso 2 (D76): costos del periodo por cliente y planta.
-- Un renglón por cuenta, planta y moneda. El costo de una planta va a esa
-- planta. El de un Robox va a la planta donde estaba asignado en la fecha del
-- costo; si ese día no estaba con ningún cliente, cuenta como general. Los
-- generales salen en un renglón sin cuenta. Nada se reparte ni se convierte.
-- Respeta RLS de quien la llama (solo quien ve costos obtiene algo) y pide
-- además el permiso direccion.ver.
--
-- PENDIENTE(P25): MOT debe confirmar esta regla y cómo repartir los generales.

create function public.tablero_costos(p_desde date, p_hasta date)
returns table (
  cuenta_id uuid, cuenta text, planta_id uuid, planta text, moneda text, costo numeric
)
language sql
stable
set search_path = ''
as $$
  with c as (
    select coalesce(co.planta_id, a.planta_id) as planta_id, co.moneda, co.importe
    from public.costos co
    left join lateral (
      select ar.planta_id
      from public.asignaciones_robox ar
      where ar.robox_id = co.robox_id and ar.deleted_at is null
        and ar.fecha_inicio <= co.fecha
        and (ar.fecha_fin is null or ar.fecha_fin >= co.fecha)
      order by ar.fecha_inicio desc
      limit 1
    ) a on co.robox_id is not null
    where co.deleted_at is null and co.fecha >= p_desde and co.fecha <= p_hasta
  )
  select p.cuenta_id, cu.nombre, c.planta_id, p.nombre, c.moneda, sum(c.importe)
  from c
  left join public.plantas p on p.id = c.planta_id
  left join public.cuentas cu on cu.id = p.cuenta_id
  where (select public.tiene_permiso('direccion.ver'))
  group by p.cuenta_id, cu.nombre, c.planta_id, p.nombre, c.moneda
  order by cu.nombre nulls last, p.nombre, c.moneda;
$$;
comment on function public.tablero_costos(date, date) is
  'Tablero: costos del periodo (sin IVA) por cuenta, planta y moneda; los generales, sin cuenta.';

revoke execute on function public.tablero_costos(date, date) from public, anon;
grant execute on function public.tablero_costos(date, date) to authenticated;

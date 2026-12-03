-- Tarifas con fechas (revisión de código, DISENO §8 bis, D82).
--
-- Las rentas se generan a mes vencido. Sin fechas, una renta que se agregaba
-- en diciembre ya contaba para noviembre (aún sin generar), y una que se
-- eliminaba dejaba de contar para el mes que sí se debía. Ahora cada tarifa
-- puede decir desde cuándo y hasta cuándo aplica: cuenta para un mes si su
-- vigencia lo toca. Vacías = todo el contrato, como hasta hoy.
--
-- Aplican a las rentas mensuales. El mes incompleto se sigue cobrando
-- completo y el cargo lo avisa (D51).

alter table public.contrato_tarifas
  add column vigente_desde date,
  add column vigente_hasta date,
  add constraint contrato_tarifas_vigencia_check
    check (vigente_desde is null or vigente_hasta is null or vigente_hasta >= vigente_desde);
comment on column public.contrato_tarifas.vigente_desde is
  'Primer día en que la tarifa aplica. Vacío = desde que empieza el contrato.';
comment on column public.contrato_tarifas.vigente_hasta is
  'Último día en que la tarifa aplica. Vacío = mientras dure el contrato.';

-- Qué rentas tocan a un mes: ahora también según la vigencia de cada tarifa.
create or replace function public.rentas_del_mes(p_periodo date)
returns table (
  tarifa_id uuid, contrato_id uuid, cuenta_id uuid, cuenta text, planta text, concepto text,
  precio numeric, moneda text, orden_compra_id uuid, parcial boolean, cargo_id uuid, cargo_estado text
)
language sql
stable
set search_path = ''
as $$
  with mes as (
    select date_trunc('month', p_periodo)::date as inicio,
           (date_trunc('month', p_periodo) + interval '1 month - 1 day')::date as fin
  )
  select
    t.id, c.id, c.cuenta_id, cu.nombre, p.nombre, t.concepto, t.precio, c.moneda, t.orden_compra_id,
    coalesce(c.fecha_inicio > mes.inicio, false) or coalesce(c.fecha_termino < mes.fin, false)
      or coalesce(t.vigente_desde > mes.inicio, false) or coalesce(t.vigente_hasta < mes.fin, false),
    k.id, k.estado
  from mes
  join public.contratos c
    on c.deleted_at is null
   and (c.estado = 'vigente' or (c.estado = 'terminado' and c.fecha_termino >= mes.inicio))
   and (c.fecha_inicio is null or c.fecha_inicio <= mes.fin)
   and (c.fecha_termino is null or c.fecha_termino >= mes.inicio)
  join public.contrato_tarifas t on t.contrato_id = c.id and t.unidad = 'mes' and t.deleted_at is null
   and (t.vigente_desde is null or t.vigente_desde <= mes.fin)
   and (t.vigente_hasta is null or t.vigente_hasta >= mes.inicio)
  join public.cuentas cu on cu.id = c.cuenta_id
  join public.plantas p on p.id = c.planta_id
  left join public.cargos k
    on k.tarifa_id = t.id and k.periodo = mes.inicio and k.tipo = 'renta' and k.deleted_at is null
  order by cu.nombre, p.nombre, t.orden, t.created_at;
$$;

-- El aviso del cargo menciona también la renta.
create or replace function public.generar_rentas_mes(p_periodo date)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_inicio date := date_trunc('month', p_periodo)::date;
  v_mes text := (array['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
                       'septiembre', 'octubre', 'noviembre', 'diciembre'])[extract(month from p_periodo)::integer]
                || ' de ' || extract(year from p_periodo)::integer;
  v_creados integer;
begin
  if p_periodo is null then
    raise exception 'Falta el mes.' using errcode = 'P0001';
  end if;
  if not ((select public.tiene_permiso('cargos.editar')) and (select public.tiene_permiso('precios.ver'))) then
    raise exception 'Tu rol no puede generar las rentas.' using errcode = '42501';
  end if;

  insert into public.cargos
    (cuenta_id, contrato_id, tipo, concepto, cantidad, unidad, precio_unitario, moneda,
     tarifa_id, periodo, orden_compra_id, notas)
  select
    r.cuenta_id, r.contrato_id, 'renta', r.concepto || ' · ' || v_mes, 1, 'mes', r.precio, r.moneda,
    r.tarifa_id, v_inicio, r.orden_compra_id,
    case when r.parcial
      then 'El contrato o esta renta empieza o termina dentro de este mes: revisa si se cobra completo.' end
  from public.rentas_del_mes(v_inicio) r
  where r.cargo_id is null
  on conflict do nothing;
  get diagnostics v_creados = row_count;
  return v_creados;
end;
$$;

-- En el tablero, la renta mensual vigente es la de las tarifas que aplican hoy.
create or replace function public.tablero_rentas_vigentes()
returns table (moneda text, contratos integer, rentas integer, renta_mensual numeric)
language sql
stable
set search_path = ''
as $$
  select c.moneda, count(distinct c.id)::integer, count(t.id)::integer, sum(t.precio)
  from public.contratos c
  join public.contrato_tarifas t on t.contrato_id = c.id and t.unidad = 'mes' and t.deleted_at is null
   and (t.vigente_desde is null or t.vigente_desde <= (now() at time zone 'America/Mexico_City')::date) and (t.vigente_hasta is null or t.vigente_hasta >= (now() at time zone 'America/Mexico_City')::date)
  where c.estado = 'vigente' and c.deleted_at is null
    and (select public.tiene_permiso('direccion.ver'))
  group by c.moneda
  order by c.moneda;
$$;

create or replace function public.tablero_por_planta(p_desde date, p_hasta date)
returns table (
  cuenta_id uuid, cuenta text, planta_id uuid, planta text, moneda text,
  facturado numeric, renta_mensual numeric, robox integer
)
language sql
stable
set search_path = ''
as $$
  with fac as (
    select f.cuenta_id, coalesce(k.planta_id, o.planta_id) as planta_id, f.moneda, sum(fc.importe) as facturado
    from public.facturas f
    join public.factura_conceptos fc on fc.factura_id = f.id
    join public.cargos ca on ca.id = fc.cargo_id
    left join public.contratos k on k.id = ca.contrato_id
    left join public.ordenes_servicio o on o.id = ca.orden_id
    where f.estado = 'emitida' and f.deleted_at is null
      and f.fecha >= p_desde and f.fecha <= p_hasta
    group by 1, 2, 3
  ),
  ren as (
    select c.cuenta_id, c.planta_id, c.moneda, sum(t.precio) as renta
    from public.contratos c
    join public.contrato_tarifas t on t.contrato_id = c.id and t.unidad = 'mes' and t.deleted_at is null
     and (t.vigente_desde is null or t.vigente_desde <= (now() at time zone 'America/Mexico_City')::date) and (t.vigente_hasta is null or t.vigente_hasta >= (now() at time zone 'America/Mexico_City')::date)
    where c.estado = 'vigente' and c.deleted_at is null
    group by 1, 2, 3
  ),
  asig as (
    select c.cuenta_id, a.planta_id, c.moneda, count(*)::integer as n
    from public.asignaciones_robox a
    join public.contratos c on c.id = a.contrato_id
    where a.fecha_fin is null and a.deleted_at is null
    group by 1, 2, 3
  ),
  llaves as (
    select fac.cuenta_id, fac.planta_id, fac.moneda from fac
    union select ren.cuenta_id, ren.planta_id, ren.moneda from ren
    union select asig.cuenta_id, asig.planta_id, asig.moneda from asig
  )
  select l.cuenta_id, cu.nombre, l.planta_id, p.nombre, l.moneda,
         coalesce(fac.facturado, 0), coalesce(ren.renta, 0), coalesce(asig.n, 0)
  from llaves l
  join public.cuentas cu on cu.id = l.cuenta_id
  left join public.plantas p on p.id = l.planta_id
  left join fac on fac.cuenta_id = l.cuenta_id and fac.planta_id is not distinct from l.planta_id and fac.moneda = l.moneda
  left join ren on ren.cuenta_id = l.cuenta_id and ren.planta_id is not distinct from l.planta_id and ren.moneda = l.moneda
  left join asig on asig.cuenta_id = l.cuenta_id and asig.planta_id is not distinct from l.planta_id and asig.moneda = l.moneda
  where (select public.tiene_permiso('direccion.ver'))
  order by cu.nombre, p.nombre nulls last, l.moneda;
$$;

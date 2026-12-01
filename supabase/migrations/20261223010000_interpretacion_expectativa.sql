-- Laboratorio: interpretación del informe y expectativa de calidad de la
-- muestra (reunión del 27 nov 2026, D78).
--
-- Interpretación: lo que el analista concluye, aparte de las observaciones.
-- Va en el informe, en su PDF y en el portal del cliente. Como todo lo demás
-- del informe, queda fijo al validarlo (trigger informes_proteger).
--
-- Expectativa: qué calidad espera el cliente al tomar la muestra, para
-- compararla con el resultado. Es interna: no sale en el informe ni en el
-- portal.
--
-- PENDIENTE(P27, P28): texto libre en los dos casos, hasta que MOT diga si la
-- expectativa debe ser un objetivo por parámetro.

alter table public.informes add column interpretacion text;
comment on column public.informes.interpretacion is
  'Interpretación o conclusión del analista. Sale en el informe, su PDF y el portal.';

alter table public.muestras add column expectativa text;
comment on column public.muestras.expectativa is
  'Qué calidad espera el cliente de esta muestra. Interna: no sale en el informe ni en el portal.';

-- El portal entrega también la interpretación.
create or replace function public.portal_informe(p_informe uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', i.id,
    'folio', i.folio,
    'fecha_emision', i.fecha_emision,
    'observaciones', i.observaciones,
    'interpretacion', i.interpretacion,
    'recomienda_cambio_filtro', i.recomienda_cambio_filtro,
    'validado_at', i.validado_at,
    'contenido', i.contenido,
    'cliente', c.nombre,
    'planta', p.nombre,
    'direccion', jsonb_build_object(
      'calle', p.calle, 'numero_exterior', p.numero_exterior, 'numero_interior', p.numero_interior,
      'colonia', p.colonia, 'municipio', p.municipio, 'estado', p.estado, 'codigo_postal', p.codigo_postal),
    'equipo', jsonb_build_object(
      'identificador', e.identificador, 'alias', e.alias, 'aplicacion', e.aplicacion,
      'volumen_reservorio_l', e.volumen_reservorio_l,
      'aceite', (select a.marca || ' ' || a.nombre_comercial from public.aceites a where a.id = e.aceite_id)),
    'elaboro', (select pf.nombre from public.perfiles pf where pf.id = i.elaboro_id),
    'valido', (select pf.nombre from public.perfiles pf where pf.id = i.valido_id),
    'id_caso', (select m.id_caso from public.muestras m
                where m.id = (i.contenido -> 'muestras' -> -1 ->> 'id')::uuid)
  )
  from public.informes i
  join public.cuentas c on c.id = i.cuenta_id
  join public.plantas p on p.id = i.planta_id
  join public.equipos_cliente e on e.id = i.equipo_cliente_id
  where i.id = p_informe
    and i.cuenta_id = public.mi_cuenta_portal()
    and i.estado = 'validado'
    and i.publicado_at is not null
    and i.deleted_at is null;
$$;

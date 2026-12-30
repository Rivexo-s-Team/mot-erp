-- Cortes de facturación (D86): la facturación se lleva con avisos por contrato.
-- El sistema avisa qué toca cobrar a cada contrato cuando llega su corte; la
-- factura la hace una persona. No se guarda nada del aviso: se calcula al consultar.
alter table public.contratos
  add column dia_corte smallint check (dia_corte between 1 and 31),
  add column condiciones_facturacion text;
comment on column public.contratos.dia_corte is
  'Día del mes en que se hace el corte para facturar. Vacío: el último día del mes (D70). En un mes más corto, su último día.';
comment on column public.contratos.condiciones_facturacion is
  'Cómo se factura este contrato según lo firmado (texto libre). Se muestra en el aviso de corte.';

-- Cuántos días después del corte se sigue avisando un contrato por litro que no tiene cargos.
-- PENDIENTE(P37): 5 días es un valor inicial; MOT lo ajusta en Parámetros.
insert into public.parametros_negocio (clave, valor, unidad, moneda, descripcion) values
  ('corte_aviso_dias', 5, 'dias', null,
   'Días después del corte en que un contrato por litro sigue en "Cortes por facturar" aunque no tenga cargos, para revisar los litros.');

-- Quien ve los cargos necesita ese número aunque no vea los demás parámetros.
create function public.corte_aviso_dias()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case when (select public.tiene_permiso('cargos.ver')) then (
    select valor::integer from public.parametros_negocio where clave = 'corte_aviso_dias'
  ) end;
$$;
comment on function public.corte_aviso_dias() is
  'Días que dura el aviso de corte de un contrato por litro sin cargos, para quien ve los cargos.';
revoke execute on function public.corte_aviso_dias() from public, anon;
grant execute on function public.corte_aviso_dias() to authenticated;

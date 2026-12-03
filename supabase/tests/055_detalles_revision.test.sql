-- Detalles de la revisión de código: la cotización nace en borrador y la visita del día 31 no se recorre.
begin;
select plan(9);

create schema pruebas;
grant usage on schema pruebas to authenticated;

create function pruebas.crear_usuario(p_rol text, p_nombre text) returns uuid language plpgsql as $$
declare v_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, instance_id, aud, role, email)
  values (v_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          'prueba-' || v_id || '@mot.test');
  insert into public.perfiles (id, nombre, correo, rol_id)
  select v_id, p_nombre, 'prueba-' || v_id || '@mot.test', id
  from public.roles where clave = p_rol;
  return v_id;
end $$;

create table pruebas.u (rol text primary key, id uuid);
insert into pruebas.u select clave, pruebas.crear_usuario(clave, 'Prueba ' || clave) from public.roles;
insert into pruebas.u values ('cliente_b', pruebas.crear_usuario('cliente', 'Prueba cliente B'));
grant select on pruebas.u to authenticated;

create function pruebas.entrar(p_rol text) returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', (select id from pruebas.u where rol = p_rol), 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;
create function pruebas.uid(p_rol text) returns uuid language sql stable as
  $$select id from pruebas.u where rol = p_rol$$;

create table pruebas.d (clave text primary key, id uuid);
grant select, insert on pruebas.d to authenticated;
create function pruebas.id(p_clave text) returns uuid language sql stable as
  $$select id from pruebas.d where clave = p_clave$$;

with c as (insert into public.cuentas (nombre) values ('ZZ Detalles') returning id)
insert into pruebas.d select 'cuenta', id from c;
with p as (insert into public.plantas (cuenta_id, nombre) values (pruebas.id('cuenta'), 'Planta') returning id)
insert into pruebas.d select 'planta', id from p;
with o as (insert into public.oportunidades (cuenta_id, nombre, responsable_id, tipo, origen)
  values (pruebas.id('cuenta'), 'ZZ Oportunidad', pruebas.uid('comercial'), 'nuevo', 'prospeccion') returning id)
insert into pruebas.d select 'op', id from o;
with k as (insert into public.contratos (cuenta_id, planta_id, tipo, estado, moneda)
  values (pruebas.id('cuenta'), pruebas.id('planta'), 'renta', 'vigente', 'USD') returning id)
insert into pruebas.d select 'contrato', id from k;

-- Cotización -----------------------------------------------------------------
select pruebas.entrar('comercial');
insert into public.cotizaciones (oportunidad_id, version, estado) values (pruebas.id('op'), 1, 'aceptada');
select is(
  (select estado from public.cotizaciones where oportunidad_id = pruebas.id('op')), 'borrador',
  'una cotización no nace aceptada: siempre empieza en borrador');
select throws_ok(
  $$update public.cotizaciones set estado = 'aceptada' where oportunidad_id = pruebas.id('op')$$,
  'P0001', null, 'y sigue sin poder saltarse el envío');

-- Visita del día 31 ------------------------------------------------------------
select pruebas.entrar('direccion');
with v as (insert into public.visitas_programadas (contrato_id, planta_id, cada_cantidad, cada_unidad, proxima_fecha)
  values (pruebas.id('contrato'), pruebas.id('planta'), 1, 'meses', '2037-01-31') returning id)
insert into pruebas.d select 'visita', id from v;
select is(
  (select row(fecha_ancla, periodos)::text from public.visitas_programadas where id = pruebas.id('visita')),
  '(2037-01-31,0)', 'la primera fecha es el ancla');
select public.programar_visita(pruebas.id('visita'));
select is((select proxima_fecha from public.visitas_programadas where id = pruebas.id('visita')),
  '2037-02-28'::date, 'febrero no tiene 31: toca el 28');
select public.programar_visita(pruebas.id('visita'));
select is((select proxima_fecha from public.visitas_programadas where id = pruebas.id('visita')),
  '2037-03-31'::date, 'y en marzo vuelve al 31, no se queda en 28');
select is(
  (select string_agg(fecha_programada::text, ',' order by fecha_programada) from public.ordenes_servicio
   where visita_programada_id = pruebas.id('visita')),
  '2037-01-31,2037-02-28', 'las órdenes nacen con la fecha que tocaba');

-- Cambiar la fecha a mano vuelve a empezar la cuenta.
update public.visitas_programadas set proxima_fecha = '2037-04-15' where id = pruebas.id('visita');
select is(
  (select row(fecha_ancla, periodos)::text from public.visitas_programadas where id = pruebas.id('visita')),
  '(2037-04-15,0)', 'una fecha puesta a mano es el ancla nueva');
select public.programar_visita(pruebas.id('visita'));
select is((select proxima_fecha from public.visitas_programadas where id = pruebas.id('visita')),
  '2037-05-15'::date, 'y de ahí sigue cada mes');
update public.visitas_programadas set notas = 'sin tocar fechas' where id = pruebas.id('visita');
select is(
  (select row(fecha_ancla, periodos, proxima_fecha)::text from public.visitas_programadas where id = pruebas.id('visita')),
  '(2037-04-15,1,2037-05-15)', 'editar otra cosa no mueve las fechas');

select * from finish();
rollback;

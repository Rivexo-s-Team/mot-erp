-- Costos: quién los registra y los ve, a qué se ligan y qué protege la base.
begin;
select plan(19);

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

with c as (insert into public.cuentas (nombre) values ('ZZ Costos A') returning id)
insert into pruebas.d select 'cuenta_a', id from c;
with c as (insert into public.cuentas (nombre) values ('ZZ Costos B') returning id)
insert into pruebas.d select 'cuenta_b', id from c;
with p as (insert into public.plantas (cuenta_id, nombre) values (pruebas.id('cuenta_a'), 'Planta A') returning id)
insert into pruebas.d select 'planta_a', id from p;
with r as (insert into public.robox (numero_serie) values ('ZZ-COSTOS-1') returning id)
insert into pruebas.d select 'robox', id from r;
insert into pruebas.d select 'cat', id from public.categorias_costo where nombre = 'Viáticos';

select cmp_ok((select count(*)::int from public.categorias_costo), '>=', 7, 'hay categorías iniciales');

-- Administración registra los tres tipos ---------------------------------
select pruebas.entrar('administracion');
select lives_ok(
  $$insert into public.costos (fecha, concepto, categoria_id, importe, moneda)
    values ('2026-11-10', 'Renta de oficina', pruebas.id('cat'), 1000, 'MXN')$$,
  'administración registra un gasto general');
select lives_ok(
  $$insert into public.costos (fecha, concepto, categoria_id, importe, moneda, robox_id)
    values ('2026-11-11', 'Bomba', pruebas.id('cat'), 250.50, 'USD', pruebas.id('robox'))$$,
  'administración registra un costo de un Robox');
select lives_ok(
  $$insert into public.costos (fecha, concepto, categoria_id, importe, moneda, planta_id)
    values ('2026-11-12', 'Viaje a planta', pruebas.id('cat'), 300, 'MXN', pruebas.id('planta_a'))$$,
  'administración registra un costo de una planta');
select is(
  (select cuenta_id from public.costos where concepto = 'Viaje a planta'),
  pruebas.id('cuenta_a'), 'el cliente sale de la planta');
select is(
  (select created_by from public.costos where concepto = 'Bomba'),
  pruebas.uid('administracion'), 'queda quién lo registró');

-- Lo que la base no acepta ------------------------------------------------
select throws_ok(
  $$insert into public.costos (fecha, concepto, categoria_id, importe, robox_id, planta_id)
    values ('2026-11-12', 'Dos destinos', pruebas.id('cat'), 10, pruebas.id('robox'), pruebas.id('planta_a'))$$,
  '23514', null, 'un costo no va a un Robox y a una planta a la vez');
select throws_ok(
  $$insert into public.costos (fecha, concepto, categoria_id, importe)
    values ('2026-11-12', 'Cero', pruebas.id('cat'), 0)$$,
  '23514', null, 'el importe debe ser positivo');
select lives_ok(
  $$insert into public.costos (fecha, concepto, categoria_id, importe, planta_id, cuenta_id)
    values ('2026-11-13', 'Cuenta equivocada', pruebas.id('cat'), 10, pruebas.id('planta_a'), pruebas.id('cuenta_b'))$$,
  'una cuenta que no es la de la planta se corrige sola');
select is(
  (select cuenta_id from public.costos where concepto = 'Cuenta equivocada'),
  pruebas.id('cuenta_a'), 'manda la cuenta de la planta');

-- El comprobante se sube una vez -------------------------------------------
update public.costos set comprobante_ruta = id::text || '/nota.pdf', comprobante_nombre = 'nota.pdf'
where concepto = 'Bomba';
select throws_ok(
  $$update public.costos set comprobante_ruta = id::text || '/otra.pdf' where concepto = 'Bomba'$$,
  'P0001', null, 'el comprobante no se reemplaza');

-- Bitácora -----------------------------------------------------------------
select pruebas.entrar('direccion');
select cmp_ok(
  (select count(*)::int from public.bitacora where tabla = 'costos'), '>=', 4,
  'los costos dejan rastro en la bitácora');
select is((select count(*)::int from public.costos where concepto like '%'
  and created_by = pruebas.uid('administracion')), 4, 'dirección ve los costos');

-- Quién no los ve -----------------------------------------------------------
select pruebas.entrar('comercial');
select is((select count(*)::int from public.costos), 0, 'comercial no ve costos');
select is((select count(*)::int from public.categorias_costo), 0, 'comercial no ve las categorías');
select throws_ok(
  $$insert into public.costos (fecha, concepto, categoria_id, importe)
    values ('2026-11-12', 'No', gen_random_uuid(), 10)$$,
  '42501', null, 'comercial no registra costos');
select pruebas.entrar('tecnico');
select is((select count(*)::int from public.costos), 0, 'técnico no ve costos');
select pruebas.entrar('cliente');
select is((select count(*)::int from public.costos), 0, 'el cliente del portal no ve costos');

select pruebas.entrar('administracion_coordinacion');
select is((select count(*)::int from public.costos), 4, 'administración y coordinación ve los costos');

select * from finish();
rollback;

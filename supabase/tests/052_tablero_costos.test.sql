-- Tablero: costos del periodo por cliente y planta; el de un Robox va a donde estaba ese día.
begin;
select plan(11);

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

with c as (insert into public.cuentas (nombre) values ('ZZ Costeo') returning id)
insert into pruebas.d select 'cuenta', id from c;
with p as (insert into public.plantas (cuenta_id, nombre) values (pruebas.id('cuenta'), 'Planta Norte') returning id)
insert into pruebas.d select 'norte', id from p;
with p as (insert into public.plantas (cuenta_id, nombre) values (pruebas.id('cuenta'), 'Planta Sur') returning id)
insert into pruebas.d select 'sur', id from p;
with k as (insert into public.contratos (cuenta_id, planta_id, tipo, estado, moneda)
  values (pruebas.id('cuenta'), pruebas.id('norte'), 'renta', 'vigente', 'USD') returning id)
insert into pruebas.d select 'k_norte', id from k;
with k as (insert into public.contratos (cuenta_id, planta_id, tipo, estado, moneda)
  values (pruebas.id('cuenta'), pruebas.id('sur'), 'renta', 'vigente', 'USD') returning id)
insert into pruebas.d select 'k_sur', id from k;
with r as (insert into public.robox (numero_serie) values ('ZZ-TC-1') returning id)
insert into pruebas.d select 'robox', id from r;
-- El Robox estuvo en Norte de enero a junio y está en Sur desde agosto.
insert into public.asignaciones_robox (robox_id, contrato_id, planta_id, fecha_inicio, fecha_fin)
values (pruebas.id('robox'), pruebas.id('k_norte'), pruebas.id('norte'), '2037-01-10', '2037-06-30');
insert into public.asignaciones_robox (robox_id, contrato_id, planta_id, fecha_inicio)
values (pruebas.id('robox'), pruebas.id('k_sur'), pruebas.id('sur'), '2037-08-01');
insert into pruebas.d select 'cat', id from public.categorias_costo order by orden limit 1;

create function pruebas.costo(p_planta text) returns numeric language sql stable as $$
  select sum(costo) from public.tablero_costos('2037-01-01', '2037-12-31')
  where moneda = 'USD' and planta_id is not distinct from pruebas.id(p_planta)
$$;
grant execute on all functions in schema pruebas to authenticated;

select pruebas.entrar('administracion');
insert into public.costos (fecha, concepto, categoria_id, importe, moneda, robox_id, planta_id) values
  ('2037-03-01', 'Robox en Norte', pruebas.id('cat'), 100, 'USD', pruebas.id('robox'), null),
  ('2037-07-15', 'Robox en almacén', pruebas.id('cat'), 40, 'USD', pruebas.id('robox'), null),
  ('2037-09-01', 'Robox en Sur', pruebas.id('cat'), 60, 'USD', pruebas.id('robox'), null),
  ('2037-09-02', 'Viaje a Sur', pruebas.id('cat'), 25.50, 'USD', null, pruebas.id('sur')),
  ('2037-09-03', 'Renta de bodega', pruebas.id('cat'), 500, 'USD', null, null),
  ('2037-09-04', 'En pesos', pruebas.id('cat'), 900, 'MXN', null, pruebas.id('sur')),
  ('2036-12-31', 'Fuera del periodo', pruebas.id('cat'), 999, 'USD', null, pruebas.id('norte'));
insert into public.costos (fecha, concepto, categoria_id, importe, moneda, planta_id, deleted_at)
values ('2037-09-05', 'Quitado', pruebas.id('cat'), 777, 'USD', pruebas.id('norte'), now());

select is(pruebas.costo('norte'), 100::numeric, 'el costo del Robox va a la planta donde estaba ese día');
select is(pruebas.costo('sur'), 85.50::numeric, 'la otra planta: su Robox desde agosto y su costo directo');
select is(pruebas.costo('nada'), 540::numeric, 'generales: sin liga, y el Robox cuando no estaba con un cliente');
select is(
  (select cuenta from public.tablero_costos('2037-01-01', '2037-12-31') where planta_id = pruebas.id('norte')),
  'ZZ Costeo', 'cada renglón trae su cliente');
select is(
  (select costo from public.tablero_costos('2037-01-01', '2037-12-31') where moneda = 'MXN'),
  900::numeric, 'cada moneda va aparte');
select is(
  (select sum(costo) from public.tablero_costos('2037-09-01', '2037-09-30') where moneda = 'USD'),
  585.50::numeric, 'el periodo acota los costos y los quitados no cuentan');

select pruebas.entrar('direccion');
select is(pruebas.costo('norte'), 100::numeric, 'dirección ve las mismas cifras');
select pruebas.entrar('administracion_coordinacion');
select is(pruebas.costo('sur'), 85.50::numeric, 'administración y coordinación también');
select pruebas.entrar('comercial');
select is((select count(*)::int from public.tablero_costos('2037-01-01', '2037-12-31')), 0,
  'comercial ve el tablero pero no los costos');
select pruebas.entrar('tecnico');
select is((select count(*)::int from public.tablero_costos('2037-01-01', '2037-12-31')), 0, 'técnico no obtiene nada');
select pruebas.entrar('cliente');
select is((select count(*)::int from public.tablero_costos('2037-01-01', '2037-12-31')), 0, 'ni un usuario del portal');

select * from finish();
rollback;

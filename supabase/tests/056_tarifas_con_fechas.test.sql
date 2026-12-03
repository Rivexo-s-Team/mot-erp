-- Tarifas con fechas: una renta cuenta para un mes solo si su vigencia lo toca.
begin;
select plan(12);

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

with c as (insert into public.cuentas (nombre) values ('ZZ Fechas') returning id)
insert into pruebas.d select 'cuenta', id from c;
with p as (insert into public.plantas (cuenta_id, nombre) values (pruebas.id('cuenta'), 'Planta') returning id)
insert into pruebas.d select 'planta', id from p;
with k as (insert into public.contratos (cuenta_id, planta_id, tipo, estado, moneda)
  values (pruebas.id('cuenta'), pruebas.id('planta'), 'renta', 'vigente', 'USD') returning id)
insert into pruebas.d select 'contrato', id from k;
insert into public.contrato_tarifas (contrato_id, planta_id, concepto, unidad, precio, vigente_desde, vigente_hasta) values
  (pruebas.id('contrato'), pruebas.id('planta'), 'A sin fechas', 'mes', 100, null, null),
  (pruebas.id('contrato'), pruebas.id('planta'), 'B desde junio', 'mes', 200, '2037-06-15', null),
  (pruebas.id('contrato'), pruebas.id('planta'), 'C hasta mayo', 'mes', 300, null, '2037-05-10'),
  (pruebas.id('contrato'), pruebas.id('planta'), 'D desde julio', 'mes', 400, '2037-07-01', null);

create function pruebas.rentas(p_mes date) returns text language sql stable as $$
  select string_agg(left(concepto, 1) || case when parcial then '*' else '' end, ',' order by concepto)
  from public.rentas_del_mes(p_mes) where cuenta_id = pruebas.id('cuenta')
$$;
grant execute on all functions in schema pruebas to authenticated;

select pruebas.entrar('administracion');
select is(pruebas.rentas('2037-04-01'), 'A,C', 'abril: la de siempre y la que aún no termina');
select is(pruebas.rentas('2037-05-01'), 'A,C*', 'mayo: la que termina a medio mes se cobra y se avisa');
select is(pruebas.rentas('2037-06-01'), 'A,B*', 'junio: la que terminó ya no; la que empieza a medio mes, sí y con aviso');
select is(pruebas.rentas('2037-07-01'), 'A,B,D', 'julio: la que empieza el día 1 entra completa');

-- El caso que motivó el cambio: en julio se generan las rentas de junio (mes vencido).
select is(public.generar_rentas_mes('2037-06-01'), 2, 'se generan solo las rentas que tocaban a junio');
select is(
  (select string_agg(left(concepto, 1), ',' order by concepto) from public.cargos
   where cuenta_id = pruebas.id('cuenta') and periodo = '2037-06-01'),
  'A,B', 'la renta que empieza en julio no se cobra de junio');
select ok(
  (select notas like '%empieza o termina dentro de este mes%' from public.cargos
   where cuenta_id = pruebas.id('cuenta') and periodo = '2037-06-01' and concepto like 'B%'),
  'el cargo del mes incompleto lo avisa');
select is(
  (select notas from public.cargos
   where cuenta_id = pruebas.id('cuenta') and periodo = '2037-06-01' and concepto like 'A%'),
  null, 'el del mes completo no lleva aviso');

select throws_ok(
  $$update public.contrato_tarifas set vigente_desde = '2037-08-01', vigente_hasta = '2037-07-01'
    where concepto = 'A sin fechas' and contrato_id = pruebas.id('contrato')$$,
  '23514', null, 'el último día no puede ser anterior al primero');

-- Tablero: la renta mensual vigente es la de hoy.
update public.contrato_tarifas set vigente_hasta = current_date - 40 where concepto = 'C hasta mayo' and contrato_id = pruebas.id('contrato');
update public.contrato_tarifas set vigente_desde = current_date + 40 where concepto in ('B desde junio', 'D desde julio') and contrato_id = pruebas.id('contrato');
select pruebas.entrar('direccion');
select is(
  (select renta_mensual from public.tablero_por_planta(current_date - 30, current_date)
   where cuenta_id = pruebas.id('cuenta')),
  100::numeric, 'el tablero por planta cuenta solo la renta que aplica hoy');
update public.contrato_tarifas set vigente_desde = current_date - 5 where concepto = 'B desde junio' and contrato_id = pruebas.id('contrato');
select is(
  (select renta_mensual from public.tablero_por_planta(current_date - 30, current_date)
   where cuenta_id = pruebas.id('cuenta')),
  300::numeric, 'y suma la que ya empezó');
select cmp_ok(
  (select renta_mensual from public.tablero_rentas_vigentes() where moneda = 'USD'), '>=', 300::numeric,
  'la renta vigente por moneda también');

select * from finish();
rollback;

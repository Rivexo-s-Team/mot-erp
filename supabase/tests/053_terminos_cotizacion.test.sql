-- Términos y condiciones: catálogo de textos y columna en la cotización.
begin;
select plan(8);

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

with c as (insert into public.cuentas (nombre) values ('ZZ Términos') returning id)
insert into pruebas.d select 'cuenta', id from c;
with o as (insert into public.oportunidades (cuenta_id, nombre, responsable_id, tipo, origen)
  values (pruebas.id('cuenta'), 'ZZ Oportunidad', pruebas.uid('comercial'), 'nuevo', 'prospeccion') returning id)
insert into pruebas.d select 'op', id from o;

select is((select count(*)::int from public.terminos_condiciones), 0, 'el catálogo nace vacío: el texto lo da MOT');

select pruebas.entrar('comercial');
select lives_ok(
  $$insert into public.terminos_condiciones (nombre, texto) values ('General', 'Vigencia de 15 días.')$$,
  'comercial captura un texto estándar');
select lives_ok(
  $$insert into public.cotizaciones (oportunidad_id, version, terminos)
    values (pruebas.id('op'), 1, 'Texto de esta propuesta')$$,
  'la cotización guarda sus términos');
update public.terminos_condiciones set texto = 'Otro texto' where nombre = 'General';
select is(
  (select terminos from public.cotizaciones where oportunidad_id = pruebas.id('op')),
  'Texto de esta propuesta', 'cambiar el catálogo no cambia la cotización');
select throws_ok(
  $$insert into public.terminos_condiciones (nombre, texto) values ('Vacío', '  ')$$,
  '23514', null, 'un texto vacío no se acepta');

select pruebas.entrar('administracion');
select is((select count(*)::int from public.terminos_condiciones), 0, 'administración no ve oportunidades ni sus textos');
select pruebas.entrar('tecnico');
select throws_ok(
  $$insert into public.terminos_condiciones (nombre, texto) values ('No', 'No')$$,
  '42501', null, 'técnico no captura textos');
select pruebas.entrar('cliente');
select is((select count(*)::int from public.terminos_condiciones), 0, 'el cliente del portal no los ve');

select * from finish();
rollback;

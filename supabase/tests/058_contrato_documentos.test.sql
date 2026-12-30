-- Documentos del contrato (D87): los ve quien ve contratos y precios; los
-- registra quien edita contratos y ve precios; el PDF no se reemplaza.
begin;
select plan(20);

create schema pruebas;
grant usage on schema pruebas to authenticated;

create function pruebas.crear_usuario(p_rol text) returns uuid language plpgsql as $$
declare v_id uuid := gen_random_uuid();
begin
  insert into auth.users (id, instance_id, aud, role, email)
  values (v_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
          'prueba-' || v_id || '@mot.test');
  insert into public.perfiles (id, nombre, correo, rol_id)
  select v_id, 'Prueba ' || p_rol, 'prueba-' || v_id || '@mot.test', id
  from public.roles where clave = p_rol;
  return v_id;
end $$;

create table pruebas.u (rol text primary key, id uuid);
insert into pruebas.u select clave, pruebas.crear_usuario(clave) from public.roles;
grant select on pruebas.u to authenticated;

create function pruebas.entrar(p_rol text) returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', (select id from pruebas.u where rol = p_rol), 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create table pruebas.d (clave text primary key, id uuid);
grant select on pruebas.d to authenticated;
with c as (insert into public.cuentas (nombre) values ('ZZ Documentos A') returning id)
insert into pruebas.d select 'cuenta', id from c;
with p as (insert into public.plantas (cuenta_id, nombre)
  select id, 'Planta A' from pruebas.d where clave = 'cuenta' returning id)
insert into pruebas.d select 'planta', id from p;
with k as (insert into public.contratos (cuenta_id, planta_id, tipo, estado)
  select c.id, p.id, 'renta', 'vigente' from pruebas.d c, pruebas.d p
  where c.clave = 'cuenta' and p.clave = 'planta' returning id)
insert into pruebas.d select 'contrato', id from k;
with k as (insert into public.contratos (cuenta_id, planta_id, tipo, estado)
  select c.id, p.id, 'por_evento', 'vigente' from pruebas.d c, pruebas.d p
  where c.clave = 'cuenta' and p.clave = 'planta' returning id)
insert into pruebas.d select 'contrato_b', id from k;

create function pruebas.id(p_clave text) returns uuid language sql stable as
  $$select id from pruebas.d where clave = p_clave$$;
create function pruebas.cuenta() returns integer language sql as
  $$select count(*)::int from public.contrato_documentos$$;
grant execute on all functions in schema pruebas to authenticated;

-- Quién registra -------------------------------------------------------------
select pruebas.entrar('administracion');
select lives_ok(
  $$insert into public.contrato_documentos (contrato_id, tipo, titulo, fecha_documento)
    values (pruebas.id('contrato'), 'contrato', 'Contrato de renta', '2024-04-01')$$,
  'administración registra el contrato firmado'
);
select throws_ok(
  $$insert into public.contrato_documentos (contrato_id, tipo, titulo)
    values (pruebas.id('contrato'), 'carta', 'Carta')$$,
  '23514', null, 'solo se aceptan los tipos de documento definidos'
);
select throws_ok(
  $$insert into public.contrato_documentos (contrato_id, tipo, titulo)
    values (pruebas.id('contrato'), 'anexo', '  ')$$,
  '23514', null, 'el título no queda en blanco'
);

select pruebas.entrar('comercial');
select is(pruebas.cuenta(), 1, 'comercial consulta los documentos');
select throws_ok(
  $$insert into public.contrato_documentos (contrato_id, tipo, titulo)
    values (pruebas.id('contrato'), 'anexo', 'Anexo A')$$,
  '42501', null, 'comercial no registra documentos'
);

select pruebas.entrar('tecnico');
select is(pruebas.cuenta(), 0, 'técnico no ve los documentos: traen precios');
select pruebas.entrar('laboratorio');
select is(pruebas.cuenta(), 0, 'laboratorio no ve los documentos');
select pruebas.entrar('coordinacion');
select is(pruebas.cuenta(), 0, 'coordinación no ve los documentos');
select pruebas.entrar('cliente');
select is(pruebas.cuenta(), 0, 'cliente no ve los documentos');

-- El PDF ---------------------------------------------------------------------
select pruebas.entrar('direccion');
select throws_ok(
  $$update public.contrato_documentos
    set archivo_ruta = pruebas.id('contrato_b') || '/x.pdf', archivo_nombre = 'x.pdf'$$,
  '23514', null, 'el PDF va en la carpeta de su contrato'
);
select lives_ok(
  $$update public.contrato_documentos
    set archivo_ruta = pruebas.id('contrato') || '/contrato.pdf', archivo_nombre = 'Contrato firmado.pdf'$$,
  'dirección sube el PDF'
);
select is(
  (select archivo_subido_por from public.contrato_documentos),
  (select id from pruebas.u where rol = 'direccion'),
  'queda anotado quién subió el PDF'
);
select isnt((select archivo_subido_at from public.contrato_documentos), null, 'y cuándo');
select throws_ok(
  $$update public.contrato_documentos set archivo_ruta = pruebas.id('contrato') || '/otro.pdf'$$,
  'P0001', null, 'el PDF no se reemplaza'
);
select throws_ok(
  $$update public.contrato_documentos set contrato_id = pruebas.id('contrato_b')$$,
  'P0001', null, 'un documento no cambia de contrato'
);

select pruebas.entrar('administracion');
select lives_ok(
  $$update public.contrato_documentos set notas = 'Vigencia de 3 años', archivo_subido_por = null$$,
  'se corrigen sus datos después de subir el PDF'
);
select is(
  (select archivo_subido_por from public.contrato_documentos),
  (select id from pruebas.u where rol = 'direccion'),
  'sin perder quién lo subió'
);
select throws_ok(
  $$delete from public.contrato_documentos$$, '42501', null,
  'nadie borra documentos: se marcan con deleted_at'
);

-- Bitácora y archivos ---------------------------------------------------------
select pruebas.entrar('direccion');
select cmp_ok(
  (select count(*)::int from public.bitacora where tabla = 'contrato_documentos'), '>=', 3,
  'los cambios quedan en la bitácora'
);
reset role;
select is(
  (select allowed_mime_types from storage.buckets where id = 'contratos' and not public),
  array['application/pdf'], 'el bucket de contratos es privado y solo acepta PDF'
);

select * from finish();
rollback;

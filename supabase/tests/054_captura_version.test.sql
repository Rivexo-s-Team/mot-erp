-- Captura desde dos teléfonos: el segundo en guardar recibe un aviso en lugar de pisar al primero.
begin;
select plan(15);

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
insert into pruebas.u values ('tecnico_2', pruebas.crear_usuario('tecnico', 'Otro Técnico'));
grant select on pruebas.u to authenticated;

create function pruebas.entrar(p_rol text) returns void language plpgsql as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims',
    json_build_object('sub', (select id from pruebas.u where rol = p_rol), 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create table pruebas.d (clave text primary key, id uuid, datos jsonb);
grant select on pruebas.d to authenticated;
with o as (insert into public.ordenes_servicio (tipo, tecnico_id, fecha_programada, estado)
  select 'taller', id, '2032-01-10', 'en_curso' from pruebas.u where rol = 'tecnico' returning id)
insert into pruebas.d select 'orden', id from o;
insert into pruebas.d select 'muestras', id from public.actividades where nombre = 'Toma de muestras';
insert into pruebas.d select 'rotacion', id from public.actividades where nombre = 'Rotación o movilización';
insert into pruebas.d select 'fuga', id from public.fallas where nombre = 'Fuga de aceite';

create function pruebas.id(p_clave text) returns uuid language sql stable as
  $$select id from pruebas.d where clave = p_clave$$;

-- La captura del formato en papel del 2 nov 2026 (Rassini, 11B116).
insert into pruebas.d (clave, datos) values ('captura', jsonb_build_object(
  'id_caso', ' RAS1-08 ', 'temperatura_aceite_c', '22.3', 'volumen_reservorio_l', '280',
  'observaciones', '',
  'lecturas', jsonb_build_object(
    'inicial', jsonb_build_object(
      'modelo', 'L15', 'numero_serie', '545592', 'programa', '6.5', 'presion_filtro', '3.5 / HY',
      'filter_used_dias', '74', 'filter_lifetime_dias', '365', 'runtime_dias', '74',
      'ack_flow_l', '138.278', 'presion_bar', '3.51', 'flujo_l_min', '0.683', 'temperatura_c', '20.8'),
    'posterior', jsonb_build_object('modelo', '', 'presion_bar', '')),
  'actividades', jsonb_build_array(
    jsonb_build_object('id', pruebas.id('muestras'), 'cantidad', '1'),
    jsonb_build_object('id', pruebas.id('rotacion'), 'cantidad', '')),
  'fallas', jsonb_build_array(pruebas.id('fuga'))
));
create function pruebas.captura() returns jsonb language sql stable as
  $$select datos from pruebas.d where clave = 'captura'$$;
grant execute on all functions in schema pruebas to authenticated;

-- Guardar ------------------------------------------------------------------------
select pruebas.entrar('tecnico');
select is(
  public.guardar_captura_versionada(pruebas.id('orden'), pruebas.captura(), 0, 'tel-A'), 1,
  'el primer guardado sube el contador a 1');
select is(
  public.guardar_captura_versionada(pruebas.id('orden'), pruebas.captura(), 1, 'tel-A'), 2,
  'el mismo teléfono sigue guardando sobre su contador');
select is(
  public.guardar_captura_versionada(pruebas.id('orden'), pruebas.captura(), 1, 'tel-A'), 3,
  'si se perdió la respuesta, el reintento del mismo teléfono no se rechaza');

-- Otro teléfono que abrió la orden antes (contador 0) intenta guardar.
select throws_ok(
  $$select public.guardar_captura_versionada(pruebas.id('orden'),
      pruebas.captura() || '{"observaciones": "del teléfono B"}'::jsonb, 0, 'tel-B')$$,
  'MT001', null, 'otro teléfono con el contador viejo no pisa lo guardado');
select isnt(
  (select observaciones from public.ordenes_servicio where id = pruebas.id('orden')),
  'del teléfono B', 'lo del primero sigue intacto');
select is(
  (select row(captura_version, captura_dispositivo)::text from public.ordenes_servicio where id = pruebas.id('orden')),
  '(3,tel-A)', 'y el contador no se movió');

-- Si esa persona decide guardar lo suyo, entra sin comparar.
select is(
  public.guardar_captura_versionada(pruebas.id('orden'),
    pruebas.captura() || '{"observaciones": "del teléfono B"}'::jsonb, null, 'tel-B'), 4,
  'guardar de todos modos reemplaza la captura');
select is(
  (select observaciones from public.ordenes_servicio where id = pruebas.id('orden')),
  'del teléfono B', 'queda lo del segundo teléfono');
select throws_ok(
  $$select public.guardar_captura_versionada(pruebas.id('orden'), pruebas.captura(), 3, 'tel-A')$$,
  'MT001', null, 'y ahora es el primero quien recibe el aviso');

-- Nombre de quien todavía no firma ----------------------------------------------
select pruebas.entrar('tecnico');
select public.guardar_captura_versionada(pruebas.id('orden'),
  pruebas.captura() || '{"firmas": {"tecnico": {"nombre": "  Tomás  ", "cargo": "", "trazos": []},
                                    "cliente": {"nombre": "Ana Ruiz", "cargo": "Mantenimiento", "trazos": []}}}'::jsonb,
  null, 'tel-A');
select is(
  (select firmantes from public.ordenes_servicio where id = pruebas.id('orden')),
  '{"tecnico": {"nombre": "Tomás", "cargo": ""}, "cliente": {"nombre": "Ana Ruiz", "cargo": "Mantenimiento"}}'::jsonb,
  'el nombre y el cargo escritos se guardan aunque no haya firma');
select is((select count(*)::int from public.os_firmas where orden_id = pruebas.id('orden')), 0,
  'y no cuentan como firma');
select public.guardar_captura_versionada(pruebas.id('orden'), pruebas.captura() - 'firmas', null, 'tel-A');
select isnt((select firmantes from public.ordenes_servicio where id = pruebas.id('orden')), null,
  'una captura sin la llave de firmas no los borra');
select public.guardar_captura_versionada(pruebas.id('orden'),
  pruebas.captura() || '{"firmas": {"tecnico": {"nombre": "", "trazos": []}, "cliente": {"nombre": "", "trazos": []}}}'::jsonb,
  null, 'tel-A');
select is((select firmantes from public.ordenes_servicio where id = pruebas.id('orden')), null,
  'borrar los nombres los quita');

-- Los permisos son los de siempre.
select pruebas.entrar('tecnico_2');
select throws_ok(
  $$select public.guardar_captura_versionada(pruebas.id('orden'), pruebas.captura(), null, 'tel-C')$$,
  null, null, 'quien no participa en la orden no guarda, ni forzando');
select pruebas.entrar('cliente');
select throws_ok(
  $$select public.guardar_captura_versionada(pruebas.id('orden'), pruebas.captura(), null, 'tel-D')$$,
  null, null, 'ni un usuario del portal');

select * from finish();
rollback;

-- Quien llega sin sesión no puede leer ni ejecutar nada del esquema público.
begin;
select plan(6);

select is(
  (select string_agg(p.proname, ', ' order by p.proname)
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')),
  null, 'ninguna función se puede ejecutar sin sesión');
select is(
  (select string_agg(p.proname, ', ' order by p.proname)
   from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.prorettype = 'trigger'::regtype
     and has_function_privilege('authenticated', p.oid, 'execute')),
  null, 'las funciones de disparador no se invocan ni con sesión');
select is(
  (select string_agg(distinct table_name, ', ')
   from information_schema.role_table_grants
   where table_schema = 'public' and grantee = 'anon'),
  null, 'ninguna tabla ni vista tiene permisos sin sesión');
select is(
  (select string_agg(c.relname, ', ' order by c.relname)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
  null, 'todas las tablas tienen RLS');
select is(
  (select string_agg(c.relname, ', ' order by c.relname)
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'v'
     and not coalesce(c.reloptions::text like '%security_invoker=true%'
                      or c.reloptions::text like '%security_invoker=on%', false)),
  null, 'todas las vistas respetan los permisos de quien consulta');
select is(
  (select string_agg(id, ', ' order by id) from storage.buckets where public),
  null, 'ningún bucket de archivos es público');

select * from finish();
rollback;

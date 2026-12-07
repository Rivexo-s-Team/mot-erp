-- Limpieza de permisos (comparación con una auditoría externa, D83).
--
-- Postgres da permiso de ejecutar cada función nueva a todos (public), y con
-- eso también a quien llega sin sesión. Las funciones de disparador no se
-- pueden invocar desde fuera y siguen corriendo en sus tablas sin ese
-- permiso, así que no era una fuga; se les quita para que nada quede abierto
-- de más. Una prueba vigila que una función nueva no lo vuelva a traer.

do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as firma
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prorettype = 'trigger'::regtype
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.firma);
  end loop;
end;
$$;

-- Lo mismo con las vistas de saldos: nacieron con permiso para quien llega
-- sin sesión. No devolvían nada (leen tablas que sí están cerradas), pero el
-- permiso sobraba.
do $$
declare
  v record;
begin
  for v in
    select c.oid::regclass as nombre
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'v', 'm')
  loop
    execute format('revoke all on %s from anon', v.nombre);
  end loop;
end;
$$;

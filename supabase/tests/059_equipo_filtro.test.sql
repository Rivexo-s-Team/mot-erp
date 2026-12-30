-- Filtro que le corresponde al equipo del cliente (D89): solo una parte
-- marcada como filtro.
begin;
select plan(4);

insert into public.cuentas (id, nombre) values ('00000000-0000-0000-0000-0000000f0001', 'ZZ Filtro');
insert into public.plantas (id, cuenta_id, nombre)
values ('00000000-0000-0000-0000-0000000f0002', '00000000-0000-0000-0000-0000000f0001', 'Planta');
insert into public.partes (id, nombre, tipo, es_filtro) values
  ('00000000-0000-0000-0000-0000000f0003', 'ZZ Filtro con DST', 'parte', true),
  ('00000000-0000-0000-0000-0000000f0004', 'ZZ Manguera', 'parte', false);

select lives_ok(
  $$insert into public.equipos_cliente (planta_id, identificador, filtro_parte_id)
    values ('00000000-0000-0000-0000-0000000f0002', 'EQ-1', '00000000-0000-0000-0000-0000000f0003')$$,
  'el equipo guarda su filtro'
);
select throws_ok(
  $$insert into public.equipos_cliente (planta_id, identificador, filtro_parte_id)
    values ('00000000-0000-0000-0000-0000000f0002', 'EQ-2', '00000000-0000-0000-0000-0000000f0004')$$,
  'P0001', null, 'una parte que no es filtro no se acepta'
);
select throws_ok(
  $$update public.equipos_cliente set filtro_parte_id = '00000000-0000-0000-0000-0000000f0004'
    where identificador = 'EQ-1' and planta_id = '00000000-0000-0000-0000-0000000f0002'$$,
  'P0001', null, 'tampoco al cambiarlo'
);
select lives_ok(
  $$update public.equipos_cliente set filtro_parte_id = null, alias = 'Prensa'
    where identificador = 'EQ-1' and planta_id = '00000000-0000-0000-0000-0000000f0002'$$,
  'el filtro se puede dejar sin definir'
);

select * from finish();
rollback;

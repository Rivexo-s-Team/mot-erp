-- Filtro que le corresponde a la máquina del cliente (D89, capacitación
-- comercial de diciembre de 2026). Se elige de las partes del inventario
-- marcadas como filtro (con DST para emulsionados o sin él).
-- PENDIENTE(P34): cuál aplica a cada aceite lo dirá la tabla de MOT; por ahora
-- solo se anota, el sistema no lo sugiere ni lo exige.

alter table public.equipos_cliente
  add column filtro_parte_id uuid references public.partes (id);
comment on column public.equipos_cliente.filtro_parte_id is
  'Filtro que le corresponde a este equipo: una parte del catálogo marcada como filtro.';
create index equipos_cliente_filtro_idx on public.equipos_cliente (filtro_parte_id);

create function public.equipos_cliente_filtro_valido()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.filtro_parte_id is not null
     and (tg_op = 'INSERT' or new.filtro_parte_id is distinct from old.filtro_parte_id)
     and not exists (select 1 from public.partes where id = new.filtro_parte_id and es_filtro) then
    raise exception 'La parte elegida no está marcada como filtro.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.equipos_cliente_filtro_valido() from public, anon, authenticated;
create trigger equipos_cliente_filtro_valido before insert or update on public.equipos_cliente
  for each row execute function public.equipos_cliente_filtro_valido();

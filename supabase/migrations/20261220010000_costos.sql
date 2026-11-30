-- Costeo, primera versión (DISENO §7, D69 y D75): un registro simple de lo
-- que MOT gasta. Un costo puede ir ligado a un Robox (su reparación, sus
-- filtros), a una planta de un cliente, o quedar como gasto general.
--
-- PENDIENTE(P25): accesos tentativos. Capturan y consultan Dirección y
-- Administración (y el rol combinado con Coordinación).

-- ---------------------------------------------------------------------------
-- Categorías (catálogo)
-- ---------------------------------------------------------------------------
create table public.categorias_costo (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique check (length(btrim(nombre)) > 0),
  orden integer not null default 0,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);
comment on table public.categorias_costo is
  'Categorías para clasificar los costos de MOT (refacciones, viáticos, gastos generales).';

-- PENDIENTE(P25): lista inicial; MOT la ajusta en Catálogos.
insert into public.categorias_costo (nombre, orden) values
  ('Refacciones y filtros', 10),
  ('Reparación y mantenimiento', 20),
  ('Mano de obra', 30),
  ('Viáticos', 40),
  ('Fletes y traslados', 50),
  ('Laboratorio', 60),
  ('Gastos generales', 70);

create trigger categorias_costo_set_updated_at before update on public.categorias_costo
  for each row execute function public.set_updated_at();
create trigger categorias_costo_set_created_by before insert on public.categorias_costo
  for each row execute function public.set_created_by();

insert into public.permisos (clave, descripcion) values
  ('costos.ver', 'Consultar los costos registrados de MOT.'),
  ('costos.editar', 'Registrar y corregir costos y subir sus comprobantes.');
insert into public.rol_permisos (rol_id, permiso_id)
select r.id, p.id
from public.roles r
cross join public.permisos p
where r.clave in ('direccion', 'administracion', 'administracion_coordinacion')
  and p.clave in ('costos.ver', 'costos.editar');

alter table public.categorias_costo enable row level security;
revoke all on public.categorias_costo from anon, authenticated;
grant select, insert, update on public.categorias_costo to authenticated;
create policy categorias_costo_select on public.categorias_costo for select to authenticated
  using ((select public.tiene_permiso('costos.ver')));
create policy categorias_costo_insert on public.categorias_costo for insert to authenticated
  with check ((select public.tiene_permiso('costos.editar')));
create policy categorias_costo_update on public.categorias_costo for update to authenticated
  using ((select public.tiene_permiso('costos.editar')))
  with check ((select public.tiene_permiso('costos.editar')));

-- ---------------------------------------------------------------------------
-- Costos
-- ---------------------------------------------------------------------------
create table public.costos (
  id uuid primary key default gen_random_uuid(),
  fecha date not null,
  concepto text not null check (length(btrim(concepto)) > 0),
  categoria_id uuid not null references public.categorias_costo (id),
  proveedor text,
  -- Sin IVA.
  importe numeric(14, 2) not null check (importe > 0),
  moneda text not null default 'MXN' check (moneda ~ '^[A-Z]{3}$'),
  tipo_cambio numeric check (tipo_cambio > 0),
  -- A qué se liga. Ninguno = gasto general.
  robox_id uuid references public.robox (id),
  planta_id uuid,
  -- La pone la base a partir de la planta.
  cuenta_id uuid references public.cuentas (id),
  -- Comprobante en el bucket costos: <id del costo>/<archivo>. Se sube una sola vez.
  comprobante_ruta text unique,
  comprobante_nombre text,
  notas text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  deleted_at timestamptz,
  constraint costos_planta_fkey foreign key (planta_id, cuenta_id)
    references public.plantas (id, cuenta_id),
  constraint costos_un_destino_check check (num_nonnulls(robox_id, planta_id) <= 1),
  constraint costos_cuenta_check check ((planta_id is null) = (cuenta_id is null)),
  constraint costos_comprobante_check check (
    (comprobante_ruta is null and comprobante_nombre is null)
    or (comprobante_ruta like id::text || '/%' and comprobante_nombre is not null)
  )
);
comment on table public.costos is
  'Costos de MOT, sin IVA. Ligados a un Robox, a una planta de un cliente, o generales (sin liga).';
comment on column public.costos.cuenta_id is 'Cliente de la planta; lo llena la base.';
create index costos_fecha_idx on public.costos (fecha);
create index costos_robox_idx on public.costos (robox_id);
create index costos_planta_idx on public.costos (planta_id);
create index costos_categoria_idx on public.costos (categoria_id);

-- El cliente sale de la planta, y el comprobante no se reemplaza.
create function public.costos_validar()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.planta_id is null then
    new.cuenta_id := null;
  else
    select cuenta_id into new.cuenta_id from public.plantas where id = new.planta_id;
  end if;
  if tg_op = 'UPDATE' and old.comprobante_ruta is not null
     and new.comprobante_ruta is distinct from old.comprobante_ruta then
    raise exception 'El comprobante de un costo no se reemplaza.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger costos_validar before insert or update on public.costos
  for each row execute function public.costos_validar();

create trigger costos_set_updated_at before update on public.costos
  for each row execute function public.set_updated_at();
create trigger costos_set_created_by before insert on public.costos
  for each row execute function public.set_created_by();
create trigger costos_bitacora
  after insert or update or delete on public.costos
  for each row execute function public.registrar_bitacora();

-- Son importes: además del permiso del módulo hace falta ver precios.
alter table public.costos enable row level security;
revoke all on public.costos from anon, authenticated;
grant select, insert, update on public.costos to authenticated;
create policy costos_select on public.costos for select to authenticated
  using ((select public.tiene_permiso('costos.ver')) and (select public.tiene_permiso('precios.ver')));
create policy costos_insert on public.costos for insert to authenticated
  with check ((select public.tiene_permiso('costos.editar')) and (select public.tiene_permiso('precios.ver')));
create policy costos_update on public.costos for update to authenticated
  using ((select public.tiene_permiso('costos.editar')) and (select public.tiene_permiso('precios.ver')))
  with check ((select public.tiene_permiso('costos.editar')) and (select public.tiene_permiso('precios.ver')));

-- Comprobantes: bucket privado. Sin update ni delete: no se reemplazan ni se borran.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('costos', 'costos', false, 10485760,
        array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic']);
create policy costos_archivos_select on storage.objects for select to authenticated
  using (bucket_id = 'costos' and (select public.tiene_permiso('costos.ver'))
         and (select public.tiene_permiso('precios.ver')));
create policy costos_archivos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'costos' and (select public.tiene_permiso('costos.editar'))
              and (select public.tiene_permiso('precios.ver')));

-- Documentos del contrato (D87): el contrato firmado, sus convenios modificatorios
-- y sus anexos, en PDF, con quién y cuándo subió cada uno.
-- PENDIENTE(P35): los tipos y quién puede subirlos los confirma MOT.

create table public.contrato_documentos (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos (id),
  tipo text not null check (tipo in ('contrato', 'convenio', 'anexo', 'otro')),
  titulo text not null check (length(btrim(titulo)) > 0),
  -- Fecha de firma del documento.
  fecha_documento date,
  notas text,
  -- PDF en el bucket contratos: <contrato_id>/<archivo>. Se sube una sola vez.
  archivo_ruta text unique,
  archivo_nombre text,
  archivo_subido_at timestamptz,
  archivo_subido_por uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  deleted_at timestamptz,
  constraint contrato_documentos_archivo_check check (
    (archivo_ruta is null and archivo_nombre is null)
    or (archivo_ruta like contrato_id::text || '/%' and archivo_nombre is not null)
  )
);
comment on table public.contrato_documentos is
  'Documentos firmados de un contrato: el contrato, convenios modificatorios y anexos. El PDF está en Storage; aquí queda su registro.';
create index contrato_documentos_contrato_idx on public.contrato_documentos (contrato_id);

-- El PDF no se reemplaza ni cambia de contrato, y queda anotado quién lo subió.
create function public.contrato_documentos_proteger()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.contrato_id is distinct from old.contrato_id then
      raise exception 'Un documento no cambia de contrato.' using errcode = 'P0001';
    end if;
    if old.archivo_ruta is not null and new.archivo_ruta is distinct from old.archivo_ruta then
      raise exception 'El archivo de un documento no se reemplaza: registra otro documento.'
        using errcode = 'P0001';
    end if;
  end if;
  if new.archivo_ruta is not null and (tg_op = 'INSERT' or old.archivo_ruta is null) then
    new.archivo_subido_at := now();
    new.archivo_subido_por := auth.uid();
  elsif tg_op = 'UPDATE' then
    new.archivo_subido_at := old.archivo_subido_at;
    new.archivo_subido_por := old.archivo_subido_por;
  else
    new.archivo_subido_at := null;
    new.archivo_subido_por := null;
  end if;
  return new;
end;
$$;
revoke execute on function public.contrato_documentos_proteger() from public, anon, authenticated;
create trigger contrato_documentos_proteger before insert or update on public.contrato_documentos
  for each row execute function public.contrato_documentos_proteger();

create trigger contrato_documentos_set_updated_at before update on public.contrato_documentos
  for each row execute function public.set_updated_at();
create trigger contrato_documentos_set_created_by before insert on public.contrato_documentos
  for each row execute function public.set_created_by();
create trigger contrato_documentos_bitacora
  after insert or update or delete on public.contrato_documentos
  for each row execute function public.registrar_bitacora();

-- Un contrato firmado trae precios: además del permiso de contratos hace falta ver precios.
alter table public.contrato_documentos enable row level security;
revoke all on public.contrato_documentos from anon, authenticated;
grant select, insert, update on public.contrato_documentos to authenticated;
create policy contrato_documentos_select on public.contrato_documentos for select to authenticated
  using ((select public.tiene_permiso('contratos.ver')) and (select public.tiene_permiso('precios.ver')));
create policy contrato_documentos_insert on public.contrato_documentos for insert to authenticated
  with check ((select public.tiene_permiso('contratos.editar')) and (select public.tiene_permiso('precios.ver')));
create policy contrato_documentos_update on public.contrato_documentos for update to authenticated
  using ((select public.tiene_permiso('contratos.editar')) and (select public.tiene_permiso('precios.ver')))
  with check ((select public.tiene_permiso('contratos.editar')) and (select public.tiene_permiso('precios.ver')));

-- Bucket privado, solo PDF. Sin update ni delete: no se reemplazan ni se borran.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('contratos', 'contratos', false, 10485760, array['application/pdf']);
create policy contratos_archivos_select on storage.objects for select to authenticated
  using (bucket_id = 'contratos' and (select public.tiene_permiso('contratos.ver'))
         and (select public.tiene_permiso('precios.ver')));
create policy contratos_archivos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'contratos' and (select public.tiene_permiso('contratos.editar'))
              and (select public.tiene_permiso('precios.ver')));

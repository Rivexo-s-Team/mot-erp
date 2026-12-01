-- Términos y condiciones en la cotización (reunión del 27 nov 2026, D77).
--
-- La cotización lleva su propio texto de términos y condiciones, que sale en
-- el PDF en un apartado aparte de las notas. Los textos estándar son un
-- catálogo: al crear una cotización se propone el primero que esté activo y
-- el vendedor lo ajusta. Cambiar el catálogo no cambia las cotizaciones ya
-- hechas.
--
-- PENDIENTE(P26): MOT debe dar el texto. El catálogo nace vacío a propósito.

alter table public.cotizaciones add column terminos text;
comment on column public.cotizaciones.terminos is
  'Términos y condiciones que se muestran al cliente en el PDF, en su propio apartado.';

create table public.terminos_condiciones (
  id uuid primary key default gen_random_uuid(),
  nombre text not null unique check (length(btrim(nombre)) > 0),
  texto text not null check (length(btrim(texto)) > 0),
  orden integer not null default 0,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null
);
comment on table public.terminos_condiciones is
  'Textos estándar de términos y condiciones. El primero activo (por orden) se propone en cada cotización nueva.';

create trigger terminos_condiciones_set_updated_at before update on public.terminos_condiciones
  for each row execute function public.set_updated_at();
create trigger terminos_condiciones_set_created_by before insert on public.terminos_condiciones
  for each row execute function public.set_created_by();

alter table public.terminos_condiciones enable row level security;
revoke all on public.terminos_condiciones from anon, authenticated;
grant select, insert, update on public.terminos_condiciones to authenticated;
create policy terminos_condiciones_select on public.terminos_condiciones for select to authenticated
  using ((select public.tiene_permiso('oportunidades.ver')));
create policy terminos_condiciones_insert on public.terminos_condiciones for insert to authenticated
  with check ((select public.tiene_permiso('oportunidades.editar')));
create policy terminos_condiciones_update on public.terminos_condiciones for update to authenticated
  using ((select public.tiene_permiso('oportunidades.editar')))
  with check ((select public.tiene_permiso('oportunidades.editar')));

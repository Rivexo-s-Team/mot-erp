-- Extensión del teléfono de oficina del contacto (D85, reunión comercial de diciembre de 2026).
-- El correo del contacto pasa a ser obligatorio en el formulario; en la base sigue
-- admitiendo vacío porque hay contactos anteriores sin correo que MOT irá completando.
alter table public.contactos
  add column telefono_extension text
    check (telefono_extension is null or length(btrim(telefono_extension)) between 1 and 20);
comment on column public.contactos.telefono_extension is
  'Extensión del teléfono de oficina. Texto libre corto (ej. 214).';

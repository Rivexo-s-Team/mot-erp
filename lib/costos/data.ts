import "server-only";
import type { Opcion } from "@/lib/forms/campos";
import { createClient } from "@/lib/supabase/server";

/** Lecturas del registro de costos. RLS decide qué ve cada rol. */

export async function listarCostos() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("costos")
    .select(
      "id, fecha, concepto, categoria_id, proveedor, importe, moneda, tipo_cambio, robox_id, planta_id, cuenta_id, comprobante_ruta, comprobante_nombre, notas, categorias_costo (nombre), robox (numero_serie), plantas (nombre), cuentas (nombre)",
    )
    .is("deleted_at", null)
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error("No se pudieron cargar los costos.");
  return data;
}

export type Costo = Awaited<ReturnType<typeof listarCostos>>[number];

export async function obtenerCosto(id: string): Promise<Costo | null> {
  return (await listarCostos()).find((c) => c.id === id) ?? null;
}

/** Opciones del formulario: categorías activas, Robox vigentes y plantas con su cliente. */
export async function opcionesDeCosto(): Promise<{
  categorias: Opcion[];
  robox: Opcion[];
  plantas: Opcion[];
}> {
  const supabase = await createClient();
  const [categorias, robox, plantas] = await Promise.all([
    supabase
      .from("categorias_costo")
      .select("id, nombre")
      .eq("activo", true)
      .order("orden")
      .order("nombre"),
    supabase
      .from("robox")
      .select("id, numero_serie")
      .is("deleted_at", null)
      .order("numero_serie"),
    supabase
      .from("plantas")
      .select("id, nombre, cuentas (nombre)")
      .is("deleted_at", null),
  ]);
  if (categorias.error || robox.error || plantas.error)
    throw new Error("No se pudieron cargar las opciones de costos.");
  return {
    categorias: categorias.data.map((c) => ({ value: c.id, label: c.nombre })),
    robox: robox.data.map((r) => ({ value: r.id, label: r.numero_serie })),
    plantas: plantas.data
      .map((p) => ({
        value: p.id,
        label: `${p.cuentas?.nombre ?? "—"} · ${p.nombre}`,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, "es")),
  };
}

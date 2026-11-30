"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  limpiarNombre,
  validarArchivo,
  type MetaArchivo,
} from "@/lib/archivos/config";
import {
  existeEnStorage,
  permisoTemporal,
  type Subida,
} from "@/lib/archivos/subida";
import type { ActionResult } from "@/lib/auth/schemas";
import { requirePermiso, tienePermiso } from "@/lib/auth/session";
import { camposCosto, validarCosto } from "@/lib/costos/campos";
import { obtenerCosto } from "@/lib/costos/data";
import { aFila, esquemaCampos, type Valores } from "@/lib/forms/campos";
import { createClient } from "@/lib/supabase/server";

const PERMISO = "costos.editar";
const BUCKET = "costos";
const esId = (v: unknown): v is string => z.uuid().safeParse(v).success;
const metaSchema = z.object({
  nombre: z.string(),
  tipo: z.string(),
  tamano: z.number(),
});

/** Son importes: además del permiso del módulo hace falta ver precios. */
async function exigir() {
  const sesion = await requirePermiso(PERMISO);
  if (!tienePermiso(sesion, "precios.ver")) redirect("/");
}

/** RLS decide el acceso; aquí solo se nombra la tabla. */
async function tabla() {
  const supabase = (await createClient()) as unknown as SupabaseClient;
  return supabase.from("costos");
}

function mensajeError(code: string | undefined): string {
  if (code === "42501") return "Tu rol no puede registrar costos.";
  if (code === "23514")
    return "Revisa el importe y que el costo vaya a un Robox o a una planta, no a los dos.";
  return "No se pudo guardar. Revisa los datos e intenta de nuevo.";
}

/** Registra un costo (id = null) o lo corrige. */
export async function guardarCosto(
  id: string | null,
  valores: Valores,
): Promise<ActionResult> {
  await exigir();
  if (id !== null && !esId(id)) return { error: "Registro no válido." };
  const campos = camposCosto({ categorias: [], robox: [], plantas: [] });
  const parsed = esquemaCampos(campos, validarCosto).safeParse(valores);
  if (!parsed.success)
    return {
      error: "Revisa los datos: hay campos que faltan o no son válidos.",
    };

  const fila = aFila(campos, parsed.data, id !== null);
  const t = await tabla();
  const { data, error } = id
    ? await t.update(fila).eq("id", id).is("deleted_at", null).select("id")
    : await t.insert(fila).select("id");
  if (error || !data?.[0])
    return { error: mensajeError(error?.code ?? "42501") };

  revalidatePath("/costos");
  // Recién creado: a su ficha, para subirle el comprobante.
  redirect(id ? "/costos" : `/costos/${(data[0] as { id: string }).id}`);
}

/** Lo quita de la lista (capturado por error). Queda en la bitácora. */
export async function eliminarCosto(id: string): Promise<ActionResult> {
  await exigir();
  if (!esId(id)) return { error: "Registro no válido." };
  const { data, error } = await (
    await tabla()
  )
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  if (error || !data?.[0])
    return { error: mensajeError(error?.code ?? "42501") };
  revalidatePath("/costos");
  redirect("/costos");
}

// Comprobante: subida en dos pasos (ver CLAUDE.md, "Archivos") ----------------

async function problemaArchivo(
  id: string,
  meta: MetaArchivo,
): Promise<string | null> {
  if (!esId(id) || !metaSchema.safeParse(meta).success)
    return "Archivo no válido.";
  const motivo = validarArchivo(meta);
  if (motivo) return motivo;
  const costo = await obtenerCosto(id);
  if (!costo) return "El costo no existe.";
  if (costo.comprobante_ruta) return "Este costo ya tiene comprobante.";
  return null;
}

export async function prepararComprobanteCosto(
  id: string,
  meta: MetaArchivo,
): Promise<Subida | { error: string }> {
  await exigir();
  const motivo = await problemaArchivo(id, meta);
  if (motivo) return { error: motivo };
  return permisoTemporal(BUCKET, id, meta);
}

export async function registrarComprobanteCosto(
  id: string,
  ruta: string,
  meta: MetaArchivo,
): Promise<{ error: string } | undefined> {
  await exigir();
  const motivo = await problemaArchivo(id, meta);
  if (motivo) return { error: motivo };
  if (!(await existeEnStorage(BUCKET, id, ruta)))
    return { error: "El archivo no terminó de subirse. Intenta de nuevo." };

  const { data, error } = await (
    await tabla()
  )
    .update({
      comprobante_ruta: ruta,
      comprobante_nombre: limpiarNombre(meta.nombre),
    })
    .eq("id", id)
    .select("id");
  if (error || !data?.[0])
    return { error: "El archivo se subió, pero no se pudo registrar." };
  revalidatePath("/costos");
  revalidatePath(`/costos/${id}`);
}

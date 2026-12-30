"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import {
  ARCHIVOS_PDF,
  BUCKETS,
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
import { CAMPOS_DOCUMENTO_CONTRATO } from "@/lib/contratos/campos";
import { documentosDeContrato, obtenerContrato } from "@/lib/contratos/data";
import { aFila, esquemaCampos, type Valores } from "@/lib/forms/campos";
import { createClient } from "@/lib/supabase/server";

/**
 * Documentos firmados del contrato (D87): contrato, convenios modificatorios y
 * anexos. Primero se registra el documento y después se le sube su PDF, una
 * sola vez (subida en dos pasos; ver CLAUDE.md, "Archivos").
 */

const esId = (v: unknown): v is string => z.uuid().safeParse(v).success;
const metaSchema = z.object({
  nombre: z.string(),
  tipo: z.string(),
  tamano: z.number(),
});

/** Un contrato firmado trae precios: además de editar contratos hay que poder verlos. */
async function exigir() {
  const sesion = await requirePermiso("contratos.editar");
  if (!tienePermiso(sesion, "precios.ver")) redirect("/contratos");
}

async function tabla() {
  const supabase = (await createClient()) as unknown as SupabaseClient;
  return supabase.from("contrato_documentos");
}

function refrescar(contratoId: string) {
  revalidatePath(`/contratos/${contratoId}`);
}

export async function guardarDocumento(
  contratoId: string,
  id: string | null,
  valores: Valores,
): Promise<ActionResult> {
  await exigir();
  if (!esId(contratoId) || (id !== null && !esId(id)))
    return { error: "Registro no válido." };
  if (!(await obtenerContrato(contratoId)))
    return { error: "El contrato ya no existe." };
  const parsed = esquemaCampos(CAMPOS_DOCUMENTO_CONTRATO).safeParse(valores);
  if (!parsed.success) return { error: "Revisa los datos del formulario." };

  const fila = aFila(CAMPOS_DOCUMENTO_CONTRATO, parsed.data, id !== null);
  const t = await tabla();
  const { data, error } = id
    ? await t
        .update(fila)
        .eq("id", id)
        .eq("contrato_id", contratoId)
        .select("id")
    : await t.insert({ ...fila, contrato_id: contratoId }).select("id");
  if (error || !data?.[0])
    return {
      error:
        error?.code === "42501" || !error
          ? "Tu rol no puede hacer este cambio."
          : "No se pudo guardar. Revisa los datos e intenta de nuevo.",
    };
  refrescar(contratoId);
  redirect(`/contratos/${contratoId}#documentos`);
}

/** Lo oculta del contrato; el PDF se conserva en Storage y el cambio queda en la bitácora. */
export async function quitarDocumento(
  contratoId: string,
  id: string,
): Promise<void> {
  await exigir();
  if (!esId(contratoId) || !esId(id)) throw new Error("Registro no válido.");
  const { data, error } = await (
    await tabla()
  )
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .eq("contrato_id", contratoId)
    .select("id");
  if (error || !data?.[0]) throw new Error("No se pudo quitar el documento.");
  refrescar(contratoId);
}

async function problemaArchivo(
  contratoId: string,
  id: string,
  meta: MetaArchivo,
): Promise<string | null> {
  if (!esId(contratoId) || !esId(id) || !metaSchema.safeParse(meta).success)
    return "Archivo no válido.";
  const motivo = validarArchivo(meta, ARCHIVOS_PDF);
  if (motivo) return motivo;
  const documento = (await documentosDeContrato(contratoId)).find(
    (d) => d.id === id,
  );
  if (!documento) return "El documento ya no existe.";
  if (documento.archivo_ruta) return "Este documento ya tiene su PDF.";
  return null;
}

export async function prepararPdfDocumento(
  contratoId: string,
  id: string,
  meta: MetaArchivo,
): Promise<Subida | { error: string }> {
  await exigir();
  const motivo = await problemaArchivo(contratoId, id, meta);
  if (motivo) return { error: motivo };
  return permisoTemporal(BUCKETS.contrato, contratoId, meta, ARCHIVOS_PDF);
}

export async function registrarPdfDocumento(
  contratoId: string,
  id: string,
  ruta: string,
  meta: MetaArchivo,
): Promise<{ error: string } | undefined> {
  await exigir();
  const motivo = await problemaArchivo(contratoId, id, meta);
  if (motivo) return { error: motivo };
  if (!(await existeEnStorage(BUCKETS.contrato, contratoId, ruta)))
    return { error: "El archivo no terminó de subirse. Intenta de nuevo." };
  const { data, error } = await (
    await tabla()
  )
    .update({
      archivo_ruta: ruta,
      archivo_nombre: limpiarNombre(meta.nombre),
    })
    .eq("id", id)
    .eq("contrato_id", contratoId)
    .select("id");
  if (error || !data?.[0])
    return { error: "El archivo se subió, pero no se pudo registrar." };
  refrescar(contratoId);
}

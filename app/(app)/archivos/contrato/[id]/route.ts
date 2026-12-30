import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { BUCKETS } from "@/lib/archivos/config";
import { requirePermiso } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/** Abre el PDF de un documento de contrato: revisa el permiso y redirige a un enlace que dura un minuto. */
export async function GET(
  _req: NextRequest,
  ctx: RouteContext<"/archivos/contrato/[id]">,
) {
  await requirePermiso("contratos.ver");
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success)
    return new NextResponse("No encontrado", { status: 404 });

  // RLS exige además ver precios: sin ese permiso no hay fila.
  const supabase = await createClient();
  const { data: documento } = await supabase
    .from("contrato_documentos")
    .select("archivo_ruta")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!documento?.archivo_ruta)
    return new NextResponse("No encontrado", { status: 404 });

  const { data } = await supabase.storage
    .from(BUCKETS.contrato)
    .createSignedUrl(documento.archivo_ruta, 60);
  if (!data) return new NextResponse("No encontrado", { status: 404 });
  return NextResponse.redirect(data.signedUrl);
}

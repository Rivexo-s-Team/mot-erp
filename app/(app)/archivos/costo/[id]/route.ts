import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requirePermiso } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/** Abre el comprobante de un costo: revisa el permiso y redirige a un enlace que dura un minuto. */
export async function GET(
  _req: NextRequest,
  ctx: RouteContext<"/archivos/costo/[id]">,
) {
  await requirePermiso("costos.ver");
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success)
    return new NextResponse("No encontrado", { status: 404 });

  // RLS exige además ver precios: sin ese permiso no hay fila.
  const supabase = await createClient();
  const { data: costo } = await supabase
    .from("costos")
    .select("comprobante_ruta")
    .eq("id", id)
    .is("deleted_at", null)
    .maybeSingle();
  if (!costo?.comprobante_ruta)
    return new NextResponse("No encontrado", { status: 404 });

  const { data } = await supabase.storage
    .from("costos")
    .createSignedUrl(costo.comprobante_ruta, 60);
  if (!data) return new NextResponse("No encontrado", { status: 404 });
  return NextResponse.redirect(data.signedUrl);
}

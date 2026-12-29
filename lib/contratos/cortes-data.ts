import "server-only";
import { rentasDelMes } from "@/lib/cargos/data";
import { desplazarMes, mesDeDia } from "@/lib/cargos/rentas";
import { hoyEnMexico } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { cortesPorAtender, type ContratoParaCorte, type Corte } from "./cortes";

export type CorteConCredito = Corte & {
  cuenta: string;
  razonSocial: string | null;
  diasCredito: number | null;
  requiereOrdenCompra: boolean | null;
};

/**
 * Cortes por facturar (D86): contratos vigentes cuyo corte ya llegó y tienen
 * algo por cobrar. Son importes: solo para quien ve cargos y precios (RLS de
 * todos modos lo impide). Las condiciones de crédito llegan solo si el rol las ve.
 */
export async function cortesPorFacturar(
  hoy: string = hoyEnMexico(),
): Promise<CorteConCredito[]> {
  const supabase = await createClient();
  const mes = mesDeDia(hoy);
  const [contratos, cargos, rentasMes, rentasAnterior, aviso, credito] =
    await Promise.all([
      supabase
        .from("contratos")
        .select(
          "id, tipo, dia_corte, condiciones_facturacion, razon_social_id, cuentas!inner (nombre, deleted_at), plantas (nombre), razones_sociales (razon_social)",
        )
        .eq("estado", "vigente")
        .is("deleted_at", null)
        .is("cuentas.deleted_at", null),
      supabase
        .from("cargos")
        .select("contrato_id, importe, moneda, created_at")
        .eq("estado", "pendiente")
        .neq("tipo", "renta")
        .not("contrato_id", "is", null)
        .is("factura_id", null)
        .is("deleted_at", null),
      rentasDelMes(`${mes}-01`),
      rentasDelMes(`${desplazarMes(mes, -1)}-01`),
      supabase.rpc("corte_aviso_dias"),
      supabase
        .from("condiciones_credito")
        .select("razon_social_id, dias_credito, requiere_orden_compra"),
    ]);
  if (contratos.error || cargos.error || aviso.error)
    throw new Error("No se pudieron cargar los cortes por facturar.");

  const rentas = [
    ...rentasMes.map((r) => ({ ...r, periodo: `${mes}-01` })),
    ...rentasAnterior.map((r) => ({
      ...r,
      periodo: `${desplazarMes(mes, -1)}-01`,
    })),
  ];
  const lista: ContratoParaCorte[] = contratos.data.map((c) => ({
    id: c.id,
    titulo: [c.cuentas.nombre, c.plantas?.nombre].filter(Boolean).join(" · "),
    tipo: c.tipo,
    dia_corte: c.dia_corte,
    condiciones_facturacion: c.condiciones_facturacion,
    rentas: rentas.filter((r) => r.contrato_id === c.id),
    cargos: cargos.data
      .filter((k) => k.contrato_id === c.id)
      .map((k) => ({
        dia: hoyEnMexico(new Date(k.created_at)),
        importe: k.importe,
        moneda: k.moneda,
      })),
  }));

  const porContrato = new Map(contratos.data.map((c) => [c.id, c]));
  // Sin permiso de facturación la consulta de crédito llega vacía: no es un error.
  const creditos = new Map(
    (credito.data ?? []).map((k) => [k.razon_social_id, k]),
  );
  return cortesPorAtender(lista, hoy, aviso.data ?? 0).map((corte) => {
    const c = porContrato.get(corte.contratoId);
    const k = c?.razon_social_id ? creditos.get(c.razon_social_id) : undefined;
    return {
      ...corte,
      cuenta: c?.cuentas.nombre ?? "",
      razonSocial: c?.razones_sociales?.razon_social ?? null,
      diasCredito: k?.dias_credito ?? null,
      requiereOrdenCompra: k?.requiere_orden_compra ?? null,
    };
  });
}

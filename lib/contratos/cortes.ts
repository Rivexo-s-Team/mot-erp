/**
 * Cortes de facturación (D86). La facturación se lleva con avisos: cuando llega
 * el corte de un contrato, el sistema dice qué toca cobrarle (su renta, sus
 * cargos pendientes o revisar los litros) y una persona hace la factura.
 * Nada de esto se guarda: se calcula al consultar. Sin base ni navegador.
 */

const diasDelMes = (anio: number, mes: number) =>
  new Date(Date.UTC(anio, mes, 0)).getUTCDate();

const dia = (anio: number, mes: number, d: number) =>
  new Date(Date.UTC(anio, mes - 1, d)).toISOString().slice(0, 10);

/**
 * El corte más reciente que ya llegó (hoy incluido). `diaCorte` vacío es el
 * último día del mes (D70); en un mes más corto, el corte es su último día.
 * ultimoCorte(15, "2026-12-29") → "2026-12-15"; ultimoCorte(null, "2026-12-29") → "2026-11-30".
 */
export function ultimoCorte(diaCorte: number | null, hoy: string): string {
  const [anio, mes, hoyDia] = hoy.split("-").map(Number) as [
    number,
    number,
    number,
  ];
  const enMes = (a: number, m: number) =>
    Math.min(diaCorte ?? 31, diasDelMes(a, m));
  if (enMes(anio, mes) <= hoyDia) return dia(anio, mes, enMes(anio, mes));
  const anterior = new Date(Date.UTC(anio, mes - 2, 1));
  const a = anterior.getUTCFullYear();
  const m = anterior.getUTCMonth() + 1;
  return dia(a, m, enMes(a, m));
}

/** Cómo se lee el día de corte: "Fin de mes" o "Día 15 de cada mes". */
export const etiquetaCorte = (diaCorte: number | null) =>
  diaCorte === null ? "Fin de mes" : `Día ${diaCorte} de cada mes`;

const diasEntre = (desde: string, hasta: string) =>
  Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000);

export type ContratoParaCorte = {
  id: string;
  /** "Cliente · Planta". */
  titulo: string;
  tipo: string;
  dia_corte: number | null;
  condiciones_facturacion: string | null;
  /** Rentas de los meses consultados, cada una con el primer día de su mes. */
  rentas: {
    periodo: string;
    precio: number;
    moneda: string;
    cargo_id: string | null;
    cargo_estado: string | null;
  }[];
  /** Cargos pendientes y sin factura que no son rentas, con el día en que nacieron. */
  cargos: { dia: string; importe: number | null; moneda: string }[];
};

export type Corte = {
  contratoId: string;
  titulo: string;
  tipo: string;
  corte: string;
  esHoy: boolean;
  diasDesde: number;
  /** Primer día del mes cuya renta toca en este corte. */
  periodoRenta: string;
  rentasPorGenerar: number;
  rentasPorFacturar: number;
  cargos: number;
  /** Cargos a los que les falta cantidad o precio. */
  porCompletar: number;
  /** Lo que toca cobrar, sin IVA, por moneda, en centavos enteros. */
  totales: { moneda: string; centavos: bigint }[];
  /** Contrato por litro recién cortado: hay que revisar cuántos litros se filtraron. */
  revisarLitros: boolean;
  condiciones: string | null;
};

/**
 * Los contratos vigentes cuyo corte ya llegó y tienen algo por cobrar. Un
 * contrato deja de aparecer cuando su renta del corte ya está facturada y no le
 * quedan cargos pendientes; el contrato por litro aparece además `avisoDias`
 * días después del corte aunque no tenga cargos.
 */
export function cortesPorAtender(
  contratos: ContratoParaCorte[],
  hoy: string,
  avisoDias: number,
): Corte[] {
  const cortes: Corte[] = [];
  for (const c of contratos) {
    const corte = ultimoCorte(c.dia_corte, hoy);
    const diasDesde = diasEntre(corte, hoy);
    const periodoRenta = `${corte.slice(0, 7)}-01`;
    const rentas = c.rentas.filter(
      (r) =>
        r.periodo === periodoRenta &&
        (r.cargo_id === null || r.cargo_estado === "pendiente"),
    );
    const cargos = c.cargos.filter((k) => k.dia <= corte);
    const revisarLitros = c.tipo === "por_evento" && diasDesde <= avisoDias;
    if (rentas.length === 0 && cargos.length === 0 && !revisarLitros) continue;

    // En centavos enteros: no se suman decimales en JavaScript.
    const porMoneda = new Map<string, bigint>();
    const sumar = (moneda: string, importe: number) =>
      porMoneda.set(
        moneda,
        (porMoneda.get(moneda) ?? BigInt(0)) +
          BigInt(Math.round(importe * 100)),
      );
    for (const r of rentas) sumar(r.moneda, r.precio);
    for (const k of cargos) if (k.importe !== null) sumar(k.moneda, k.importe);

    cortes.push({
      contratoId: c.id,
      titulo: c.titulo,
      tipo: c.tipo,
      corte,
      esHoy: diasDesde === 0,
      diasDesde,
      periodoRenta,
      rentasPorGenerar: rentas.filter((r) => r.cargo_id === null).length,
      rentasPorFacturar: rentas.filter((r) => r.cargo_id !== null).length,
      cargos: cargos.length,
      porCompletar: cargos.filter((k) => k.importe === null).length,
      totales: [...porMoneda.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([moneda, centavos]) => ({ moneda, centavos })),
      revisarLitros,
      condiciones: c.condiciones_facturacion,
    });
  }
  return cortes.sort(
    (a, b) =>
      Number(b.esHoy) - Number(a.esHoy) || a.titulo.localeCompare(b.titulo),
  );
}

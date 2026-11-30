import type { RenglonDePlanta } from "./tablero";

/**
 * Tablero de dirección: costos del periodo y margen por cliente y planta
 * (D76). Sin base ni navegador. Suma en centavos; cada moneda va aparte.
 */

export type CostoDelTablero = {
  /** Vacío = gasto general. */
  cuenta_id: string | null;
  cuenta: string | null;
  planta_id: string | null;
  planta: string | null;
  moneda: string;
  costo: number;
};

type Cifras = {
  costo: number;
  /** Sin IVA, en el periodo y en esta misma moneda. */
  facturado: number;
  /** Facturado menos costo. Vacío si no se facturó nada en esta moneda. */
  margen: number | null;
};

export type CostosDeMoneda = {
  moneda: string;
  /** Costos ligados a un cliente (por planta o por Robox). */
  directos: number;
  /** Gastos sin cliente. No se reparten. */
  generales: number;
  cuentas: (Cifras & {
    cuenta_id: string;
    cuenta: string;
    plantas: (Cifras & { planta_id: string; planta: string })[];
  })[];
};

const centavos = (n: number) => Math.round(n * 100);
const cifras = (costo: number, facturado: number): Cifras => ({
  costo: costo / 100,
  facturado: facturado / 100,
  margen: facturado === 0 ? null : (facturado - costo) / 100,
});

/**
 * Por cada moneda con costos: los generales, y los directos por cliente y
 * planta junto a lo facturado ahí en esa misma moneda. Solo aparecen los
 * clientes con algún costo, del que más costó al que menos.
 */
export function resumenDeCostos(
  costos: CostoDelTablero[],
  facturado: RenglonDePlanta[],
): CostosDeMoneda[] {
  const monedas = [...new Set(costos.map((c) => c.moneda))].sort();
  return monedas.map((moneda) => {
    const delaMoneda = costos.filter((c) => c.moneda === moneda);
    const fac = facturado.filter((f) => f.moneda === moneda);
    let generales = 0;
    const porCuenta = new Map<
      string,
      { nombre: string; plantas: Map<string, { nombre: string; c: number }> }
    >();
    for (const c of delaMoneda) {
      if (c.cuenta_id === null || c.planta_id === null) {
        generales += centavos(c.costo);
        continue;
      }
      const cuenta = porCuenta.get(c.cuenta_id) ?? {
        nombre: c.cuenta ?? "—",
        plantas: new Map(),
      };
      const planta = cuenta.plantas.get(c.planta_id) ?? {
        nombre: c.planta ?? "—",
        c: 0,
      };
      planta.c += centavos(c.costo);
      cuenta.plantas.set(c.planta_id, planta);
      porCuenta.set(c.cuenta_id, cuenta);
    }
    const cuentas = [...porCuenta.entries()]
      .map(([cuenta_id, cuenta]) => {
        const plantas = [...cuenta.plantas.entries()]
          .map(([planta_id, p]) => ({
            planta_id,
            planta: p.nombre,
            ...cifras(
              p.c,
              fac
                .filter(
                  (f) => f.cuenta_id === cuenta_id && f.planta_id === planta_id,
                )
                .reduce((s, f) => s + centavos(f.facturado), 0),
            ),
          }))
          .sort(
            (a, b) =>
              b.costo - a.costo || a.planta.localeCompare(b.planta, "es"),
          );
        return {
          cuenta_id,
          cuenta: cuenta.nombre,
          // Lo facturado es de todo el cliente, también de plantas sin costos.
          ...cifras(
            [...cuenta.plantas.values()].reduce((s, p) => s + p.c, 0),
            fac
              .filter((f) => f.cuenta_id === cuenta_id)
              .reduce((s, f) => s + centavos(f.facturado), 0),
          ),
          plantas,
        };
      })
      .sort(
        (a, b) => b.costo - a.costo || a.cuenta.localeCompare(b.cuenta, "es"),
      );
    return {
      moneda,
      directos: cuentas.reduce((s, c) => s + centavos(c.costo), 0) / 100,
      generales: generales / 100,
      cuentas,
    };
  });
}

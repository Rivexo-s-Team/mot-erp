import { describe, expect, it } from "vitest";
import { resumenDeCostos, type CostoDelTablero } from "./costos";
import type { RenglonDePlanta } from "./tablero";

const costo = (
  cuenta: string | null,
  planta: string | null,
  moneda: string,
  n: number,
): CostoDelTablero => ({
  cuenta_id: cuenta,
  cuenta: cuenta && `Cliente ${cuenta}`,
  planta_id: planta,
  planta: planta && `Planta ${planta}`,
  moneda,
  costo: n,
});
const fac = (
  cuenta: string,
  planta: string | null,
  moneda: string,
  n: number,
): RenglonDePlanta => ({
  cuenta_id: cuenta,
  cuenta: `Cliente ${cuenta}`,
  planta_id: planta,
  planta: planta && `Planta ${planta}`,
  moneda,
  facturado: n,
  renta_mensual: 0,
  robox: 0,
});

describe("resumenDeCostos", () => {
  const r = resumenDeCostos(
    [
      costo("a", "a1", "USD", 100.1),
      costo("a", "a2", "USD", 50.2),
      costo("b", "b1", "USD", 400),
      costo(null, null, "USD", 30),
      costo("a", "a1", "MXN", 2000),
      costo(null, null, "MXN", 500),
    ],
    [
      fac("a", "a1", "USD", 1000),
      fac("a", "a3", "USD", 200),
      fac("b", "b1", "USD", 300),
      fac("c", "c1", "USD", 999),
    ],
  );
  const usd = r.find((m) => m.moneda === "USD")!;
  const mxn = r.find((m) => m.moneda === "MXN")!;

  it("separa las monedas y los gastos generales", () => {
    expect(r.map((m) => m.moneda)).toEqual(["MXN", "USD"]);
    expect(usd.generales).toBe(30);
    expect(usd.directos).toBe(550.3);
    expect(mxn.generales).toBe(500);
  });

  it("ordena del cliente que más costó al que menos y omite los que no tienen costos", () => {
    expect(usd.cuentas.map((c) => c.cuenta_id)).toEqual(["b", "a"]);
  });

  it("el margen del cliente usa todo lo que se le facturó en esa moneda", () => {
    const a = usd.cuentas.find((c) => c.cuenta_id === "a")!;
    expect(a).toMatchObject({ costo: 150.3, facturado: 1200, margen: 1049.7 });
    expect(a.plantas.map((p) => [p.planta_id, p.costo, p.margen])).toEqual([
      ["a1", 100.1, 899.9],
      ["a2", 50.2, null],
    ]);
  });

  it("un margen puede ser negativo", () => {
    expect(usd.cuentas[0]).toMatchObject({ costo: 400, margen: -100 });
  });

  it("sin facturación en esa moneda no hay margen", () => {
    expect(mxn.cuentas[0]).toMatchObject({
      costo: 2000,
      facturado: 0,
      margen: null,
    });
  });

  it("sin costos no hay nada", () => {
    expect(resumenDeCostos([], [fac("a", "a1", "USD", 10)])).toEqual([]);
  });
});

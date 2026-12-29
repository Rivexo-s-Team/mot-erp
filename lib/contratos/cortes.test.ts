import { describe, expect, it } from "vitest";
import {
  cortesPorAtender,
  etiquetaCorte,
  ultimoCorte,
  type ContratoParaCorte,
} from "./cortes";

describe("ultimoCorte", () => {
  it("sin día de corte es el último día del mes", () => {
    expect(ultimoCorte(null, "2026-12-29")).toBe("2026-11-30");
    expect(ultimoCorte(null, "2026-12-31")).toBe("2026-12-31");
    expect(ultimoCorte(null, "2027-01-01")).toBe("2026-12-31");
    expect(ultimoCorte(null, "2028-03-10")).toBe("2028-02-29");
  });

  it("con día de corte, el de este mes si ya llegó o el del mes pasado", () => {
    expect(ultimoCorte(15, "2026-12-29")).toBe("2026-12-15");
    expect(ultimoCorte(15, "2026-12-15")).toBe("2026-12-15");
    expect(ultimoCorte(15, "2026-12-14")).toBe("2026-11-15");
    expect(ultimoCorte(15, "2027-01-03")).toBe("2026-12-15");
  });

  it("en un mes más corto el corte es su último día", () => {
    expect(ultimoCorte(31, "2027-02-28")).toBe("2027-02-28");
    expect(ultimoCorte(30, "2027-03-05")).toBe("2027-02-28");
    expect(ultimoCorte(31, "2026-11-30")).toBe("2026-11-30");
  });

  it("se lee en español", () => {
    expect(etiquetaCorte(null)).toBe("Fin de mes");
    expect(etiquetaCorte(15)).toBe("Día 15 de cada mes");
  });
});

describe("cortesPorAtender", () => {
  const renta: ContratoParaCorte = {
    id: "r",
    titulo: "GOPLAS · Lechería",
    tipo: "renta",
    dia_corte: null,
    condiciones_facturacion: "Factura con orden de compra del mes.",
    rentas: [
      {
        periodo: "2026-11-01",
        precio: 30000,
        moneda: "MXN",
        cargo_id: null,
        cargo_estado: null,
      },
      {
        periodo: "2026-12-01",
        precio: 30000,
        moneda: "MXN",
        cargo_id: null,
        cargo_estado: null,
      },
    ],
    cargos: [],
  };
  const litros: ContratoParaCorte = {
    id: "l",
    titulo: "Rassini · Piedras Negras",
    tipo: "por_evento",
    dia_corte: 25,
    condiciones_facturacion: null,
    rentas: [],
    cargos: [],
  };

  it("avisa la renta del mes del corte, no la del mes en curso", () => {
    const [c] = cortesPorAtender([renta], "2026-12-29", 5);
    expect(c).toMatchObject({
      corte: "2026-11-30",
      periodoRenta: "2026-11-01",
      rentasPorGenerar: 1,
      rentasPorFacturar: 0,
      esHoy: false,
      condiciones: "Factura con orden de compra del mes.",
    });
    expect(c?.totales).toEqual([{ moneda: "MXN", centavos: BigInt(3000000) }]);
  });

  it("la renta ya facturada deja de avisarse; la generada sin factura, no", () => {
    const con = (estado: string) => ({
      ...renta,
      rentas: [{ ...renta.rentas[0]!, cargo_id: "k", cargo_estado: estado }],
    });
    expect(cortesPorAtender([con("facturado")], "2026-12-29", 5)).toEqual([]);
    expect(
      cortesPorAtender([con("pendiente")], "2026-12-29", 5)[0],
    ).toMatchObject({ rentasPorGenerar: 0, rentasPorFacturar: 1 });
  });

  it("suma a la renta los cargos pendientes hasta el corte (refacciones)", () => {
    const [c] = cortesPorAtender(
      [
        {
          ...renta,
          cargos: [
            { dia: "2026-11-20", importe: 1500.5, moneda: "MXN" },
            { dia: "2026-11-28", importe: null, moneda: "MXN" },
            { dia: "2026-12-05", importe: 900, moneda: "MXN" },
          ],
        },
      ],
      "2026-12-29",
      5,
    );
    expect(c).toMatchObject({ cargos: 2, porCompletar: 1 });
    expect(c?.totales).toEqual([{ moneda: "MXN", centavos: BigInt(3150050) }]);
  });

  it("por litro: el día del corte pide revisar los litros aunque no haya cargos", () => {
    const [c] = cortesPorAtender([litros], "2026-12-25", 5);
    expect(c).toMatchObject({ esHoy: true, revisarLitros: true, cargos: 0 });
    expect(cortesPorAtender([litros], "2026-12-30", 5)).toHaveLength(1);
    expect(cortesPorAtender([litros], "2026-12-31", 5)).toEqual([]);
  });

  it("por litro con cargos sigue avisando pasado el plazo", () => {
    const [c] = cortesPorAtender(
      [
        {
          ...litros,
          cargos: [{ dia: "2026-12-10", importe: 2500, moneda: "USD" }],
        },
      ],
      "2027-01-20",
      5,
    );
    expect(c).toMatchObject({
      corte: "2026-12-25",
      revisarLitros: false,
      cargos: 1,
    });
  });

  it("los cortes de hoy van primero", () => {
    const lista = cortesPorAtender([renta, litros], "2026-12-25", 5);
    expect(lista.map((c) => c.contratoId)).toEqual(["l", "r"]);
  });
});

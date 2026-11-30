import { describe, expect, it } from "vitest";
import {
  camposCosto,
  destinoDe,
  destinoDeFiltro,
  totalesPorMoneda,
  validarCosto,
} from "./campos";

describe("validarCosto", () => {
  const base = { importe: "100", robox_id: "", planta_id: "", tipo_cambio: "" };
  it("acepta un gasto general, de un Robox o de una planta", () => {
    expect(validarCosto(base)).toBeNull();
    expect(validarCosto({ ...base, robox_id: "r" })).toBeNull();
    expect(validarCosto({ ...base, planta_id: "p" })).toBeNull();
  });
  it("no acepta Robox y planta a la vez", () => {
    expect(
      validarCosto({ ...base, robox_id: "r", planta_id: "p" })?.campo,
    ).toBe("planta_id");
  });
  it("exige importe y tipo de cambio positivos", () => {
    expect(validarCosto({ ...base, importe: "0" })?.campo).toBe("importe");
    expect(validarCosto({ ...base, importe: "-5" })?.campo).toBe("importe");
    expect(validarCosto({ ...base, tipo_cambio: "0" })?.campo).toBe(
      "tipo_cambio",
    );
  });
});

describe("destinoDe", () => {
  it("clasifica el costo por su liga", () => {
    expect(destinoDe({ robox_id: "r", planta_id: null })).toBe("robox");
    expect(destinoDe({ robox_id: null, planta_id: "p" })).toBe("planta");
    expect(destinoDe({ robox_id: null, planta_id: null })).toBe("general");
  });
  it("lee el filtro de la dirección", () => {
    expect(destinoDeFiltro("robox")).toBe("robox");
    expect(destinoDeFiltro("otro")).toBeNull();
    expect(destinoDeFiltro(undefined)).toBeNull();
  });
});

describe("totalesPorMoneda", () => {
  it("suma en centavos y separa las monedas", () => {
    expect(
      totalesPorMoneda([
        { moneda: "USD", importe: 0.1 },
        { moneda: "USD", importe: 0.2 },
        { moneda: "MXN", importe: 1500.5 },
      ]),
    ).toEqual([
      { moneda: "MXN", centavos: BigInt(150050) },
      { moneda: "USD", centavos: BigInt(30) },
    ]);
  });
});

describe("camposCosto", () => {
  it("la liga es opcional y la categoría obligatoria", () => {
    const campos = camposCosto({ categorias: [], robox: [], plantas: [] });
    const de = (n: string) => campos.find((c) => c.name === n);
    expect(de("robox_id")?.opcional).toBe(true);
    expect(de("planta_id")?.opcional).toBe(true);
    expect(de("categoria_id")?.opcional).toBeUndefined();
  });
});

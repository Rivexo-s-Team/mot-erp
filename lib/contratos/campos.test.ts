import { describe, expect, it } from "vitest";
import {
  esquemaCampos,
  valoresIniciales,
  type Valores,
} from "@/lib/forms/campos";
import {
  avisoDeCierre,
  CAMPOS_DOCUMENTO_CONTRATO,
  ordenarDocumentos,
  estadoDeTarifa,
  validarTarifa,
  camposContrato,
  camposOrdenCompra,
  camposTarifa,
  ordenVencida,
  partidasATarifas,
  pendientesDeCierre,
  textoVigencia,
  validarContrato,
  validarOrdenCompra,
  type PartidaCotizada,
} from "./campos";

const PLANTA = "11111111-1111-4111-8111-111111111111";
const EQUIPO = "22222222-2222-4222-8222-222222222222";

describe("contrato", () => {
  const campos = camposContrato([{ value: PLANTA, label: "Lechería" }], [], []);
  const esquema = esquemaCampos(campos, validarContrato);
  const base: Valores = {
    ...valoresIniciales(campos),
    planta_id: PLANTA,
    tipo: "renta",
  };

  it("nace en borrador y en USD", () => {
    expect(base.estado).toBe("borrador");
    expect(base.moneda).toBe("USD");
  });

  it("solo exige planta, tipo, estado y moneda", () => {
    expect(esquema.safeParse(base).success).toBe(true);
    expect(esquema.safeParse({ ...base, planta_id: "" }).success).toBe(false);
    expect(esquema.safeParse({ ...base, tipo: "" }).success).toBe(false);
  });

  it("no acepta la prueba tecnológica como tipo (D14)", () => {
    expect(
      esquema.safeParse({ ...base, tipo: "prueba_tecnologica" }).success,
    ).toBe(false);
  });

  it("el día de corte va del 1 al 31 o queda vacío (D86)", () => {
    expect(esquema.safeParse({ ...base, dia_corte: "15" }).success).toBe(true);
    expect(esquema.safeParse({ ...base, dia_corte: "" }).success).toBe(true);
    expect(esquema.safeParse({ ...base, dia_corte: "0" }).success).toBe(false);
    expect(esquema.safeParse({ ...base, dia_corte: "32" }).success).toBe(false);
  });

  it("el término no puede ser anterior al inicio", () => {
    const fechas = { fecha_inicio: "2024-04-01", fecha_termino: "2027-03-31" };
    expect(esquema.safeParse({ ...base, ...fechas }).success).toBe(true);
    expect(
      esquema.safeParse({ ...base, ...fechas, fecha_termino: "2024-03-31" })
        .success,
    ).toBe(false);
  });

  it("toma la moneda de la cotización cuando viene de una", () => {
    const conPesos = camposContrato([], [], [], "MXN");
    expect(valoresIniciales(conPesos).moneda).toBe("MXN");
  });
});

describe("tarifa", () => {
  const campos = camposTarifa([], "USD");
  const esquema = esquemaCampos(campos);
  const base: Valores = {
    ...valoresIniciales(campos),
    concepto: "Renta",
    precio: "289",
  };

  it("por defecto se cobra por mes", () => {
    expect(base.unidad).toBe("mes");
    expect(esquema.safeParse(base).success).toBe(true);
  });

  it("exige concepto y precio numérico", () => {
    expect(esquema.safeParse({ ...base, concepto: "" }).success).toBe(false);
    expect(esquema.safeParse({ ...base, precio: "" }).success).toBe(false);
    expect(esquema.safeParse({ ...base, precio: "-5" }).success).toBe(false);
    expect(esquema.safeParse({ ...base, precio: "289.50" }).success).toBe(true);
  });
});

describe("partidasATarifas", () => {
  const partida = (p: Partial<PartidaCotizada>): PartidaCotizada => ({
    orden: 0,
    concepto: "Renta mensual de Robox",
    unidad: "mes",
    precio_unitario: "289",
    importe: "10404.00",
    recurrente: true,
    equipo_cliente_id: null,
    equipo_planta_id: null,
    ...p,
  });

  it("la renta conserva su precio mensual, no el importe total", () => {
    expect(partidasATarifas([partida({})], PLANTA)).toEqual([
      {
        orden: 1,
        concepto: "Renta mensual de Robox",
        unidad: "mes",
        precio: "289",
        equipo_cliente_id: null,
      },
    ]);
  });

  it("un servicio de una sola vez pasa como pago único con su importe", () => {
    const [t] = partidasATarifas(
      [
        partida({
          concepto: "Instalación",
          unidad: "servicio",
          precio_unitario: "250",
          importe: "500.00",
          recurrente: false,
        }),
      ],
      PLANTA,
    );
    expect(t).toMatchObject({ unidad: "unico", precio: "500.00" });
  });

  it("el precio por litro se conserva", () => {
    const [t] = partidasATarifas(
      [
        partida({
          unidad: "litro",
          precio_unitario: "3.5",
          importe: "7000.00",
          recurrente: false,
        }),
      ],
      PLANTA,
    );
    expect(t).toMatchObject({ unidad: "litro", precio: "3.5" });
  });

  it("solo conserva el equipo si es de la planta del contrato", () => {
    const [propio, ajeno] = partidasATarifas(
      [
        partida({ equipo_cliente_id: EQUIPO, equipo_planta_id: PLANTA }),
        partida({ equipo_cliente_id: EQUIPO, equipo_planta_id: "otra" }),
      ],
      PLANTA,
    );
    expect(propio?.equipo_cliente_id).toBe(EQUIPO);
    expect(ajeno?.equipo_cliente_id).toBeNull();
  });

  it("respeta el orden de la cotización", () => {
    const t = partidasATarifas(
      [partida({ orden: 5 }), partida({ orden: 0 })],
      PLANTA,
    );
    expect(t.map((x) => x.orden)).toEqual([5, 2]);
  });
});

describe("textoVigencia", () => {
  const f = (d: string) => d.split("-").reverse().join("/");
  it("describe lo que se sabe", () => {
    expect(textoVigencia("2024-04-01", "2027-03-31", f)).toBe(
      "01/04/2024 al 31/03/2027",
    );
    expect(textoVigencia(null, "2027-03-31", f)).toBe("Hasta el 31/03/2027");
    expect(textoVigencia("2024-04-01", null, f)).toBe("Desde el 01/04/2024");
    expect(textoVigencia(null, null, f)).toBe("Sin fechas");
  });
});

describe("orden de compra", () => {
  const campos = camposOrdenCompra("USD");
  const esquema = esquemaCampos(campos, validarOrdenCompra);
  const base: Valores = { ...valoresIniciales(campos), numero: "5300402443" };

  it("solo exige el número", () => {
    expect(esquema.safeParse(base).success).toBe(true);
    expect(esquema.safeParse({ ...base, numero: " " }).success).toBe(false);
  });

  it("acepta números de orden con letras y diagonales", () => {
    expect(
      esquema.safeParse({ ...base, numero: "CMOT 2025/001" }).success,
    ).toBe(true);
  });

  it("valida el monto y la vigencia", () => {
    expect(esquema.safeParse({ ...base, monto: "abc" }).success).toBe(false);
    expect(esquema.safeParse({ ...base, monto: "41400" }).success).toBe(true);
    expect(
      esquema.safeParse({
        ...base,
        fecha_inicio: "2027-01-01",
        fecha_termino: "2026-12-31",
      }).success,
    ).toBe(false);
  });

  it("vence al día siguiente de su término", () => {
    expect(ordenVencida("2027-11-30", "2027-11-30")).toBe(false);
    expect(ordenVencida("2027-11-30", "2027-12-01")).toBe(true);
    expect(ordenVencida(null, "2027-12-01")).toBe(false);
  });
});

describe("tarifa con orden de compra", () => {
  it("la orden de compra es opcional", () => {
    const campos = camposTarifa([], "USD", []);
    const campo = campos.find((c) => c.name === "orden_compra_id");
    expect(campo?.opcional).toBe(true);
    expect(
      esquemaCampos(campos).safeParse({
        ...valoresIniciales(campos),
        concepto: "Renta",
        precio: "289",
      }).success,
    ).toBe(true);
  });
});

describe("cierre del contrato", () => {
  it("lista lo que sigue colgando, en singular y plural", () => {
    expect(
      pendientesDeCierre({ roboxAsignados: 0, visitasActivas: 0 }),
    ).toEqual([]);
    expect(
      pendientesDeCierre({ roboxAsignados: 1, visitasActivas: 2 }),
    ).toEqual(["1 Robox asignado", "2 visitas recurrentes activas"]);
    expect(
      pendientesDeCierre({ roboxAsignados: 3, visitasActivas: 1 }),
    ).toEqual(["3 Robox asignados", "1 visita recurrente activa"]);
  });

  it("no avisa si no hay nada pendiente", () => {
    expect(avisoDeCierre("terminado", [])).toBeNull();
    expect(avisoDeCierre("vigente", [])).toBeNull();
  });

  it("en un contrato vigente solo previene", () => {
    const a = avisoDeCierre("vigente", ["1 Robox asignado"]);
    expect(a?.urgente).toBe(false);
    expect(a?.texto).toContain("no se quitan solos");
  });

  it("en uno terminado o cancelado es urgente", () => {
    for (const estado of ["terminado", "cancelado"]) {
      const a = avisoDeCierre(estado, [
        "2 Robox asignados",
        "1 visita recurrente activa",
      ]);
      expect(a?.urgente).toBe(true);
      expect(a?.texto).toContain(
        "todavía tiene 2 Robox asignados y 1 visita recurrente activa",
      );
    }
  });
});

describe("tarifas con fechas", () => {
  const base = { unidad: "mes", vigente_desde: "", vigente_hasta: "" };

  it("las fechas son opcionales y van en orden", () => {
    expect(validarTarifa(base)).toBeNull();
    expect(
      validarTarifa({
        ...base,
        vigente_desde: "2026-12-01",
        vigente_hasta: "2027-03-31",
      }),
    ).toBeNull();
    expect(
      validarTarifa({
        ...base,
        vigente_desde: "2026-12-01",
        vigente_hasta: "2026-11-30",
      })?.campo,
    ).toBe("vigente_hasta");
  });

  it("solo las rentas mensuales llevan fechas", () => {
    expect(
      validarTarifa({ ...base, unidad: "litro", vigente_desde: "2026-12-01" })
        ?.campo,
    ).toBe("vigente_desde");
    expect(
      validarTarifa({ ...base, unidad: "unico", vigente_hasta: "2026-12-01" })
        ?.campo,
    ).toBe("vigente_hasta");
    expect(validarTarifa({ ...base, unidad: "litro" })).toBeNull();
  });

  it("dice si la tarifa aplica hoy, aún no empieza o ya terminó", () => {
    const hoy = "2026-12-03";
    expect(estadoDeTarifa(null, null, hoy)).toBe("vigente");
    expect(estadoDeTarifa("2026-12-03", "2026-12-03", hoy)).toBe("vigente");
    expect(estadoDeTarifa("2026-12-04", null, hoy)).toBe("futura");
    expect(estadoDeTarifa(null, "2026-12-02", hoy)).toBe("terminada");
  });
});

describe("documentos del contrato (D87)", () => {
  it("exige tipo y título; la fecha de firma es opcional", () => {
    const esquema = esquemaCampos(CAMPOS_DOCUMENTO_CONTRATO);
    const base = {
      tipo: "contrato",
      titulo: "Contrato de renta 2024-2027",
      fecha_documento: "",
      notas: "",
    };
    expect(esquema.safeParse(base).success).toBe(true);
    expect(esquema.safeParse({ ...base, titulo: "" }).success).toBe(false);
    expect(esquema.safeParse({ ...base, tipo: "carta" }).success).toBe(false);
  });

  it("se leen en orden: el contrato primero y lo demás por fecha de firma", () => {
    const doc = (tipo: string, fecha: string | null, creado: string) => ({
      tipo,
      fecha_documento: fecha,
      created_at: `${creado}T10:00:00Z`,
    });
    const orden = ordenarDocumentos([
      doc("convenio", "2025-06-01", "2026-12-30"),
      doc("anexo", null, "2026-12-29"),
      doc("contrato", "2024-04-01", "2026-12-31"),
      doc("convenio", "2024-11-15", "2026-12-30"),
    ]).map((d) => `${d.tipo} ${d.fecha_documento ?? "sin fecha"}`);
    expect(orden).toEqual([
      "contrato 2024-04-01",
      "convenio 2024-11-15",
      "convenio 2025-06-01",
      "anexo sin fecha",
    ]);
  });
});

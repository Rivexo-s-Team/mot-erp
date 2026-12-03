import { describe, expect, it } from "vitest";
import {
  aCargaUtil,
  armarCaptura,
  CAMPOS_LECTURA,
  capturaInicial,
  capturaVacia,
  faltantesParaCerrar,
  leerBorrador,
  problemaCaptura,
  resumenCaptura,
  type Captura,
} from "./captura";

const MUESTRAS = "11111111-1111-4111-8111-111111111111";
const ROTACION = "22222222-2222-4222-8222-222222222222";
const FUGA = "33333333-3333-4333-8333-333333333333";

/** El formato en papel del 2 nov 2026 (Rassini, 11B116). */
function rassini(): Captura {
  const c = capturaVacia();
  c.id_caso = "RAS1-08";
  c.temperatura_aceite_c = "22.3";
  c.volumen_reservorio_l = "280";
  Object.assign(c.lecturas.inicial, {
    modelo: "L15",
    numero_serie: "545592",
    programa: "6.5",
    presion_filtro: "3.5 / HY",
    filter_used_dias: "74",
    filter_lifetime_dias: "365",
    runtime_dias: "74",
    ack_flow_l: "138.278",
    presion_bar: "3.51",
    flujo_l_min: "0.683",
    temperatura_c: "20.8",
  });
  c.actividades = { [MUESTRAS]: "1", [ROTACION]: "" };
  return c;
}

describe("captura de la visita", () => {
  it("la lectura tiene los 11 renglones del formato", () => {
    expect(CAMPOS_LECTURA).toHaveLength(11);
    expect(Object.keys(capturaVacia().lecturas.inicial)).toHaveLength(11);
  });

  it("una captura vacía es válida: todo es opcional", () => {
    expect(problemaCaptura(capturaVacia())).toBeNull();
  });

  it("acepta el formato real de Rassini", () => {
    expect(problemaCaptura(rassini())).toBeNull();
  });

  it("señala dónde está el error", () => {
    const c = rassini();
    c.lecturas.inicial.presion_bar = "3,51";
    expect(problemaCaptura(c)?.ruta).toBe("lecturas.inicial.presion_bar");
    const d = rassini();
    d.lecturas.posterior.runtime_dias = "7.5";
    expect(problemaCaptura(d)?.ruta).toBe("lecturas.posterior.runtime_dias");
  });

  it("no acepta reservorio en cero ni cantidades en cero", () => {
    const c = rassini();
    c.volumen_reservorio_l = "0";
    expect(problemaCaptura(c)?.ruta).toBe("volumen_reservorio_l");
    const d = rassini();
    d.actividades[MUESTRAS] = "0";
    expect(problemaCaptura(d)?.ruta).toBe(`actividades.${MUESTRAS}`);
  });

  it("no acepta ids que no sean de catálogo", () => {
    const c = rassini();
    c.fallas = ["no-es-id"];
    expect(problemaCaptura(c)).not.toBeNull();
  });

  it("arma lo que se envía a la base sin tocar los números", () => {
    const c = rassini();
    c.id_caso = "  RAS1-08 ";
    c.fallas = [FUGA, FUGA];
    const carga = aCargaUtil(c);
    expect(carga.id_caso).toBe("RAS1-08");
    expect(carga.lecturas.inicial.ack_flow_l).toBe("138.278");
    expect(carga.lecturas.inicial.flujo_l_min).toBe("0.683");
    expect(carga.actividades).toEqual([
      { id: MUESTRAS, cantidad: "1" },
      { id: ROTACION, cantidad: "" },
    ]);
    expect(carga.fallas).toEqual([FUGA]);
  });

  it("resume cuánto lleva capturado", () => {
    expect(resumenCaptura(rassini())).toEqual({
      inicial: true,
      posterior: false,
      actividades: 2,
      fallas: 0,
      partes: 0,
      firmaTecnico: false,
      firmaCliente: false,
    });
  });
});

describe("partes y accesorios", () => {
  const FILTRO = "55555555-5555-4555-8555-555555555555";

  it("una parte usada lleva cantidad mayor que cero", () => {
    const c = rassini();
    c.partes = { [FILTRO]: "1" };
    expect(problemaCaptura(c)).toBeNull();
    c.partes = { [FILTRO]: "" };
    expect(problemaCaptura(c)?.ruta).toBe(`partes.${FILTRO}`);
    c.partes = { [FILTRO]: "0" };
    expect(problemaCaptura(c)?.ruta).toBe(`partes.${FILTRO}`);
    c.partes = { [FILTRO]: "2.5" };
    expect(problemaCaptura(c)).toBeNull();
  });

  it("las partes viajan en lo que se envía a la base", () => {
    const c = rassini();
    c.partes = { [FILTRO]: "2" };
    expect(aCargaUtil(c).partes).toEqual([{ id: FILTRO, cantidad: "2" }]);
    expect(aCargaUtil(rassini()).partes).toEqual([]);
    expect(resumenCaptura(c).partes).toBe(1);
  });

  it("un borrador de antes de las partes se lee sin ellas", () => {
    const b = leerBorrador(
      JSON.stringify({
        captura: { id_caso: "X" },
        pendiente: true,
        guardado: "2026-11-12T18:00:00.000Z",
      }),
    );
    expect(b?.captura.partes).toEqual({});
  });
});

describe("firmas y cierre", () => {
  const firmar = (c: Captura, rol: "tecnico" | "cliente", nombre: string) => {
    c.firmas[rol] = {
      nombre,
      cargo: "Mantenimiento",
      fecha: "2026-11-02",
      trazos: [
        [10, 20, 30, 40, 50, 60],
        [70, 80, 90, 100],
      ],
    };
    return c;
  };

  it("una visita necesita las dos firmas; el taller, solo la del técnico", () => {
    const c = rassini();
    expect(faltantesParaCerrar(c, "visita")).toHaveLength(2);
    firmar(c, "tecnico", "Daniel Vargas");
    expect(faltantesParaCerrar(c, "visita")).toEqual([
      "la firma del responsable del cliente",
    ]);
    expect(faltantesParaCerrar(c, "taller")).toEqual([]);
    firmar(c, "cliente", "Jair Ocampo");
    expect(faltantesParaCerrar(c, "visita")).toEqual([]);
  });

  it("una firma dibujada exige el nombre de quien firma", () => {
    const c = firmar(rassini(), "cliente", "");
    expect(problemaCaptura(c)?.ruta).toBe("firmas.cliente.nombre");
    c.firmas.cliente.nombre = "Jair Ocampo";
    expect(problemaCaptura(c)).toBeNull();
  });

  it("se puede escribir el nombre antes de firmar", () => {
    const c = rassini();
    c.firmas.cliente.nombre = "Jair Ocampo";
    expect(problemaCaptura(c)).toBeNull();
  });

  it("los trazos son puntos enteros dentro del lienzo, en pares", () => {
    const c = firmar(rassini(), "tecnico", "Daniel Vargas");
    c.firmas.tecnico.trazos = [[10, 20, 30]];
    expect(problemaCaptura(c)).not.toBeNull();
    c.firmas.tecnico.trazos = [[10.5, 20]];
    expect(problemaCaptura(c)).not.toBeNull();
    c.firmas.tecnico.trazos = [[10, 20, 9999, 40]];
    expect(problemaCaptura(c)).not.toBeNull();
  });

  it("las firmas viajan en lo que se envía a la base", () => {
    const c = firmar(rassini(), "tecnico", " Daniel Vargas ");
    const carga = aCargaUtil(c);
    expect(carga.firmas.tecnico.nombre).toBe("Daniel Vargas");
    expect(carga.firmas.tecnico.trazos).toHaveLength(2);
    expect(carga.firmas.cliente.trazos).toEqual([]);
  });

  it("un borrador de antes de las firmas se lee sin ellas", () => {
    const b = leerBorrador(
      JSON.stringify({
        captura: { id_caso: "X" },
        pendiente: true,
        guardado: "2026-11-12T18:00:00.000Z",
      }),
    );
    expect(b?.captura.firmas.tecnico.trazos).toEqual([]);
    expect(problemaCaptura(b!.captura)).toBeNull();
  });
});

describe("borrador en el teléfono", () => {
  const guardado = "2026-11-12T18:00:00.000Z";

  it("ignora texto vacío, dañado o con otra forma", () => {
    expect(leerBorrador(null)).toBeNull();
    expect(leerBorrador("{no es json")).toBeNull();
    expect(leerBorrador(JSON.stringify({ captura: {} }))).toBeNull();
  });

  it("lee un borrador guardado tal cual", () => {
    const b = { captura: rassini(), pendiente: true, guardado };
    expect(leerBorrador(JSON.stringify(b))).toEqual(b);
  });

  it("completa lo que le falte a un borrador viejo", () => {
    const b = leerBorrador(
      JSON.stringify({
        captura: { id_caso: "X", lecturas: { inicial: { modelo: "L15" } } },
        pendiente: true,
        guardado,
      }),
    );
    expect(b?.captura.lecturas.inicial.modelo).toBe("L15");
    expect(b?.captura.lecturas.posterior.presion_bar).toBe("");
    expect(b?.captura.fallas).toEqual([]);
    expect(problemaCaptura(b!.captura)).toBeNull();
  });

  it("si hay cambios sin enviar en el teléfono, mandan esos", () => {
    const local = rassini();
    local.observaciones = "Capturado sin señal";
    const r = capturaInicial(capturaVacia(), {
      captura: local,
      pendiente: true,
      guardado,
    });
    expect(r.pendiente).toBe(true);
    expect(r.captura.observaciones).toBe("Capturado sin señal");
  });

  it("lo pendiente conserva el contador sobre el que se capturó", () => {
    const b = leerBorrador(
      JSON.stringify({ captura: {}, pendiente: true, guardado, base: 3 }),
    );
    expect(b?.base).toBe(3);
    // Aunque el sistema ya vaya en 5: así se detecta que alguien más guardó.
    expect(capturaInicial(capturaVacia(), b, 5).base).toBe(3);
    // Un borrador anterior a esta regla no trae contador: se guarda como antes.
    const viejo = leerBorrador(
      JSON.stringify({ captura: {}, pendiente: true, guardado }),
    );
    expect(capturaInicial(capturaVacia(), viejo, 5).base).toBeNull();
  });

  it("si el borrador ya se envió, manda lo que hay en el sistema", () => {
    const sistema = rassini();
    const r = capturaInicial(sistema, {
      captura: capturaVacia(),
      pendiente: false,
      guardado,
    });
    expect(r).toEqual({ captura: sistema, pendiente: false, base: null });
    expect(capturaInicial(sistema, null, 4).base).toBe(4);
    expect(capturaInicial(sistema, null).captura).toBe(sistema);
  });
});

describe("nombre de quien aún no firma", () => {
  const orden = {
    id_caso: null,
    temperatura_aceite_c: null,
    volumen_reservorio_l: null,
    observaciones: null,
  };
  const filas = { lecturas: [], actividades: [], fallas: [], partes: [] };

  it("recupera el nombre y el cargo escritos antes de firmar", () => {
    const c = armarCaptura({
      ...filas,
      orden: {
        ...orden,
        firmantes: { cliente: { nombre: "Ana Ruiz", cargo: "Mantenimiento" } },
      },
      firmas: [],
    });
    expect(c.firmas.cliente).toMatchObject({
      nombre: "Ana Ruiz",
      cargo: "Mantenimiento",
      trazos: [],
    });
    expect(c.firmas.tecnico.nombre).toBe("");
    // Un nombre escrito no es una firma.
    expect(faltantesParaCerrar(c, "visita")).toHaveLength(2);
  });

  it("si ya firmó, manda lo de la firma", () => {
    const c = armarCaptura({
      ...filas,
      orden: {
        ...orden,
        firmantes: { tecnico: { nombre: "Otro", cargo: "" } },
      },
      firmas: [
        {
          rol: "tecnico",
          nombre: "Tomás Técnico",
          cargo: null,
          fecha: "2026-11-02",
          trazos: [[1, 1, 2, 2]],
        },
      ],
    });
    expect(c.firmas.tecnico.nombre).toBe("Tomás Técnico");
  });

  it("sin nada escrito o con un valor raro, queda vacío", () => {
    for (const firmantes of [null, undefined, "x", { cliente: null }]) {
      const c = armarCaptura({
        ...filas,
        orden: { ...orden, firmantes },
        firmas: [],
      });
      expect(c.firmas.cliente.nombre).toBe("");
    }
  });
});

describe("armarCaptura", () => {
  it("arma la captura a partir de sus renglones guardados", () => {
    const c = armarCaptura({
      orden: {
        id_caso: "RAS1-08",
        temperatura_aceite_c: 45.5,
        volumen_reservorio_l: null,
        observaciones: "Sin novedad",
      },
      lecturas: [
        { momento: "inicial", presion_bar: 3.51, modelo: null },
        { momento: "otro", presion_bar: 9 },
      ],
      actividades: [{ actividad_id: "a1", cantidad: 2 }],
      fallas: [{ falla_id: "f1" }],
      partes: [{ parte_id: "p1", cantidad: "1" }],
      firmas: [
        {
          rol: "cliente",
          nombre: "Jair",
          cargo: null,
          fecha: "2026-11-02",
          trazos: [[1, 2, 3, 4]],
        },
        { rol: "testigo", nombre: "X", cargo: null, fecha: null, trazos: [] },
      ],
    });
    expect(c.id_caso).toBe("RAS1-08");
    expect(c.temperatura_aceite_c).toBe("45.5");
    expect(c.volumen_reservorio_l).toBe("");
    expect(c.lecturas.inicial.presion_bar).toBe("3.51");
    expect(c.lecturas.inicial.modelo).toBe("");
    expect(c.lecturas.posterior.presion_bar).toBe("");
    expect(c.actividades).toEqual({ a1: "2" });
    expect(c.fallas).toEqual(["f1"]);
    expect(c.partes).toEqual({ p1: "1" });
    expect(c.firmas.cliente).toEqual({
      nombre: "Jair",
      cargo: "",
      fecha: "2026-11-02",
      trazos: [[1, 2, 3, 4]],
    });
    expect(c.firmas.tecnico.nombre).toBe("");
  });
});

import { MONEDAS } from "@/lib/clientes/campos";
import type { Campo, Opcion, Validador } from "@/lib/forms/campos";

/**
 * Costeo simple (D69, D75): campos del registro de costos, a qué se liga cada
 * uno y sus sumas. Sin base ni navegador, para poder probarlo.
 */

export function camposCosto(e: {
  categorias: Opcion[];
  robox: Opcion[];
  plantas: Opcion[];
}): Campo[] {
  return [
    { name: "fecha", label: "Fecha", tipo: "fecha" },
    {
      name: "concepto",
      label: "Concepto",
      tipo: "texto",
      max: 300,
      ayuda: "Qué se pagó. Ejemplo: cambio de bomba del Robox 112.",
    },
    {
      name: "categoria_id",
      label: "Categoría",
      tipo: "referencia",
      opciones: e.categorias,
    },
    {
      name: "proveedor",
      label: "Proveedor",
      tipo: "texto",
      opcional: true,
      max: 150,
    },
    { name: "importe", label: "Importe sin IVA", tipo: "numero" },
    {
      name: "moneda",
      label: "Moneda",
      tipo: "opciones",
      opciones: MONEDAS,
      valorInicial: "MXN",
    },
    {
      name: "tipo_cambio",
      label: "Tipo de cambio",
      tipo: "numero",
      opcional: true,
      ayuda: "Opcional. Pesos por dólar el día del gasto.",
    },
    {
      name: "robox_id",
      label: "Robox",
      tipo: "referencia",
      opcional: true,
      opciones: e.robox,
      ayuda:
        "Si el gasto fue de un Robox (reparación, filtros). Cuenta para el cliente que lo tenía ese día.",
    },
    {
      name: "planta_id",
      label: "Cliente y planta",
      tipo: "referencia",
      opcional: true,
      opciones: e.plantas,
      ayuda:
        "Si el gasto fue de un cliente y no de un Robox (viáticos, fletes). Deja los dos en Ninguno si es un gasto general.",
    },
    { name: "notas", label: "Notas", tipo: "textoLargo", opcional: true },
  ];
}

/** Un costo va a un Robox o a una planta, no a los dos; el importe es positivo. */
export const validarCosto: Validador = (v) => {
  if (v.robox_id && v.planta_id)
    return {
      campo: "planta_id",
      mensaje:
        "Elige el Robox o la planta, no los dos. Con el Robox ya se sabe en qué cliente estaba.",
    };
  if (v.importe !== "" && !(Number(v.importe) > 0))
    return { campo: "importe", mensaje: "El importe debe ser mayor que cero." };
  if (v.tipo_cambio && !(Number(v.tipo_cambio) > 0))
    return {
      campo: "tipo_cambio",
      mensaje: "El tipo de cambio debe ser mayor que cero.",
    };
  return null;
};

export type DestinoDeCosto = "robox" | "planta" | "general";

export const DESTINOS: { value: DestinoDeCosto; label: string }[] = [
  { value: "robox", label: "De un Robox" },
  { value: "planta", label: "De un cliente" },
  { value: "general", label: "Generales" },
];

export function destinoDe(c: {
  robox_id: string | null;
  planta_id: string | null;
}): DestinoDeCosto {
  return c.robox_id ? "robox" : c.planta_id ? "planta" : "general";
}

/** Suma por moneda, en centavos enteros (no se suman decimales en JavaScript). */
export function totalesPorMoneda(
  costos: { moneda: string; importe: number }[],
): { moneda: string; centavos: bigint }[] {
  const porMoneda = new Map<string, bigint>();
  for (const c of costos) {
    const centavos = BigInt(Math.round(c.importe * 100));
    porMoneda.set(c.moneda, (porMoneda.get(c.moneda) ?? BigInt(0)) + centavos);
  }
  return [...porMoneda.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([moneda, centavos]) => ({ moneda, centavos }));
}

/** Lee `?destino=`; lo que no sea un destino válido es "todos". */
export function destinoDeFiltro(
  valor: string | string[] | undefined,
): DestinoDeCosto | null {
  return DESTINOS.find((d) => d.value === valor)?.value ?? null;
}

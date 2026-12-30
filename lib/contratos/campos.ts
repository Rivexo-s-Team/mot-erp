import { MONEDAS } from "@/lib/clientes/campos";
import type { Campo, Opcion, Validador } from "@/lib/forms/campos";

/** Contratos y tarifas (DISENO §4.3, decisiones D15 y D18). */

export const TIPOS_CONTRATO: Opcion[] = [
  { value: "renta", label: "Renta" },
  { value: "por_evento", label: "Por evento" },
  { value: "unico", label: "Servicio único" },
  { value: "servicio", label: "Servicio" },
  { value: "laboratorio", label: "Laboratorio" },
];

export const ESTADOS_CONTRATO: Opcion[] = [
  { value: "borrador", label: "Borrador" },
  { value: "vigente", label: "Vigente" },
  { value: "terminado", label: "Terminado" },
  { value: "cancelado", label: "Cancelado" },
];

export const UNIDADES_TARIFA: Opcion[] = [
  { value: "mes", label: "Por mes" },
  { value: "litro", label: "Por litro" },
  { value: "evento", label: "Por evento" },
  { value: "servicio", label: "Por servicio" },
  { value: "unico", label: "Pago único" },
];

export const etiqueta = (opciones: Opcion[], valor: string | null) =>
  opciones.find((o) => o.value === valor)?.label ?? valor ?? "—";

export function camposContrato(
  plantas: Opcion[],
  razonesSociales: Opcion[],
  contratosOrigen: Opcion[],
  monedaInicial = "USD",
): Campo[] {
  return [
    {
      name: "planta_id",
      label: "Planta",
      tipo: "referencia",
      opciones: plantas,
      soloAlCrear: true,
      ayuda:
        "Un contrato es de una sola planta. Después ya no se puede cambiar.",
    },
    {
      name: "tipo",
      label: "Tipo de contrato",
      tipo: "opciones",
      opciones: TIPOS_CONTRATO,
    },
    {
      name: "estado",
      label: "Estado",
      tipo: "opciones",
      opciones: ESTADOS_CONTRATO,
      valorInicial: "borrador",
      ayuda: "Borrador mientras se firma; Vigente cuando ya está en operación.",
    },
    {
      name: "razon_social_id",
      label: "Razón social a facturar",
      tipo: "referencia",
      opcional: true,
      opciones: razonesSociales,
      ayuda:
        razonesSociales.length === 0
          ? "Este cliente aún no tiene razones sociales. Se agregan en su ficha."
          : undefined,
    },
    {
      name: "referencia",
      label: "Referencia o número de contrato",
      tipo: "texto",
      opcional: true,
      max: 80,
    },
    {
      name: "contrato_origen_id",
      label: "Es ampliación de",
      tipo: "referencia",
      opcional: true,
      opciones: contratosOrigen,
      ayuda: "Déjalo en Ninguno si es un contrato nuevo.",
    },
    { name: "fecha_inicio", label: "Inicio", tipo: "fecha", opcional: true },
    {
      name: "fecha_termino",
      label: "Término",
      tipo: "fecha",
      opcional: true,
      ayuda: "Las rentas se firman normalmente a 3 años.",
    },
    {
      name: "moneda",
      label: "Moneda",
      tipo: "opciones",
      opciones: MONEDAS,
      valorInicial: monedaInicial,
      ayuda: "Todas las tarifas del contrato van en esta moneda.",
    },
    { name: "incluye_filtros", label: "Incluye filtros", tipo: "casilla" },
    {
      name: "incluye_laboratorio",
      label: "Incluye análisis de laboratorio",
      tipo: "casilla",
    },
    {
      name: "frecuencia_visitas",
      label: "Frecuencia de visitas",
      tipo: "texto",
      opcional: true,
      max: 80,
      ayuda: "Ejemplos: Mensual, Cada 15 días.",
    },
    {
      name: "dia_corte",
      label: "Día de corte para facturar",
      tipo: "entero",
      opcional: true,
      ayuda:
        "Del 1 al 31. Vacío: el último día del mes. Ese día el sistema avisa qué toca cobrar.",
    },
    {
      name: "condiciones_facturacion",
      label: "Condiciones de facturación",
      tipo: "textoLargo",
      opcional: true,
      ayuda:
        "Cómo se factura según el contrato: qué se cobra, cada cuándo y qué pide el cliente. Aparece en el aviso de corte.",
    },
    { name: "notas", label: "Notas", tipo: "textoLargo", opcional: true },
  ];
}

export const validarContrato: Validador = (v) => {
  if (v.fecha_inicio && v.fecha_termino && v.fecha_termino < v.fecha_inicio)
    return {
      campo: "fecha_termino",
      mensaje: "El término no puede ser anterior al inicio.",
    };
  const corte = typeof v.dia_corte === "string" ? v.dia_corte.trim() : "";
  if (corte !== "" && !(Number(corte) >= 1 && Number(corte) <= 31))
    return { campo: "dia_corte", mensaje: "Debe ser un día del 1 al 31." };
  return null;
};

/**
 * Lo que sigue colgando de un contrato y hay que quitar a mano al terminarlo,
 * cancelarlo o eliminarlo: Robox asignados y visitas recurrentes activas.
 * Vacío si no hay nada.
 */
export function pendientesDeCierre(e: {
  roboxAsignados: number;
  visitasActivas: number;
}): string[] {
  const p: string[] = [];
  if (e.roboxAsignados > 0)
    p.push(
      e.roboxAsignados === 1
        ? "1 Robox asignado"
        : `${e.roboxAsignados} Robox asignados`,
    );
  if (e.visitasActivas > 0)
    p.push(
      e.visitasActivas === 1
        ? "1 visita recurrente activa"
        : `${e.visitasActivas} visitas recurrentes activas`,
    );
  return p;
}

/** Un contrato terminado o cancelado ya no debería tener nada colgando. */
export const contratoCerrado = (estado: string) =>
  estado === "terminado" || estado === "cancelado";

/** Aviso para quien edita o ve el contrato; null si no hay nada que avisar. */
export function avisoDeCierre(
  estado: string,
  pendientes: string[],
): { urgente: boolean; texto: string } | null {
  if (pendientes.length === 0) return null;
  const lista = pendientes.join(" y ");
  const comoQuitar =
    "Termina la asignación en la ficha del Robox (Flota) y desactiva la visita recurrente en la ficha del contrato.";
  return contratoCerrado(estado)
    ? {
        urgente: true,
        texto: `Este contrato ya no está vigente y todavía tiene ${lista}. ${comoQuitar}`,
      }
    : {
        urgente: false,
        texto: `Este contrato tiene ${lista}. Si lo terminas, cancelas o eliminas, no se quitan solos: ${comoQuitar.charAt(0).toLowerCase()}${comoQuitar.slice(1)}`,
      };
}

export function camposTarifa(
  equipos: Opcion[],
  moneda: string,
  ordenesCompra: Opcion[] = [],
): Campo[] {
  return [
    {
      name: "concepto",
      label: "Concepto",
      tipo: "texto",
      max: 200,
      ayuda:
        "En una renta, una tarifa por cada Robox. Ejemplo: Renta mensual de Robox.",
    },
    {
      name: "unidad",
      label: "Se cobra",
      tipo: "opciones",
      opciones: UNIDADES_TARIFA,
      valorInicial: "mes",
      ayuda: "Pago único: anticipo, instalación u otro cargo de una sola vez.",
    },
    {
      name: "precio",
      label: `Precio sin IVA (${moneda})`,
      tipo: "numero",
    },
    {
      name: "es_anticipo",
      label:
        "Es un anticipo (pago único que después se descuenta de otras facturas)",
      tipo: "casilla",
    },
    {
      name: "equipo_cliente_id",
      label: "Equipo del cliente",
      tipo: "referencia",
      opcional: true,
      opciones: equipos,
      ayuda: "Solo si el precio es de un equipo o tanque en particular.",
    },
    {
      name: "orden_compra_id",
      label: "Orden de compra que la cubre",
      tipo: "referencia",
      opcional: true,
      opciones: ordenesCompra,
      ayuda:
        ordenesCompra.length === 0
          ? "Este contrato aún no tiene órdenes de compra. Se agregan en su ficha."
          : "Déjalo en Ninguno si el cliente no exige orden de compra.",
    },
    {
      name: "vigente_desde",
      label: "Aplica desde",
      tipo: "fecha",
      opcional: true,
      ayuda:
        "Solo para rentas mensuales. Si la renta se agrega a medio contrato (por ejemplo, otro Robox), pon el día en que empieza: así no se cobra de meses anteriores. Vacío = desde el inicio del contrato.",
    },
    {
      name: "vigente_hasta",
      label: "Aplica hasta",
      tipo: "fecha",
      opcional: true,
      ayuda:
        "Solo para rentas mensuales. Si la renta deja de cobrarse (se retiró el Robox), pon su último día en lugar de eliminarla: así se sigue cobrando lo que ya se debía. Vacío = mientras dure el contrato.",
    },
    {
      name: "orden",
      label: "Orden en la lista",
      tipo: "entero",
      opcional: true,
    },
    { name: "notas", label: "Notas", tipo: "textoLargo", opcional: true },
  ];
}

/** Las fechas de una tarifa son de las rentas mensuales y van en orden. */
export const validarTarifa: Validador = (v) => {
  if (v.unidad !== "mes" && (v.vigente_desde || v.vigente_hasta))
    return {
      campo: v.vigente_desde ? "vigente_desde" : "vigente_hasta",
      mensaje:
        "Las fechas solo aplican a las rentas mensuales. Déjalas vacías en esta tarifa.",
    };
  if (v.vigente_desde && v.vigente_hasta && v.vigente_hasta < v.vigente_desde)
    return {
      campo: "vigente_hasta",
      mensaje: "El último día no puede ser anterior al primero.",
    };
  return null;
};

export type EstadoDeTarifa = "vigente" | "futura" | "terminada";

/** Si la tarifa aplica hoy, todavía no empieza o ya terminó, según sus fechas. */
export function estadoDeTarifa(
  desde: string | null,
  hasta: string | null,
  hoy: string,
): EstadoDeTarifa {
  if (desde !== null && desde > hoy) return "futura";
  if (hasta !== null && hasta < hoy) return "terminada";
  return "vigente";
}

export type PartidaCotizada = {
  orden: number;
  concepto: string;
  unidad: string;
  precio_unitario: string | number;
  importe: string | number;
  recurrente: boolean;
  equipo_cliente_id: string | null;
  equipo_planta_id: string | null;
};

export type TarifaNueva = {
  orden: number;
  concepto: string;
  unidad: string;
  precio: string | number;
  equipo_cliente_id: string | null;
};

/**
 * Tarifas iniciales de un contrato a partir de las partidas de la cotización
 * aceptada. Es solo un punto de partida que el usuario revisa:
 * - un servicio de una sola vez pasa como pago único, con su importe total;
 * - lo demás conserva su unidad y su precio unitario;
 * - el equipo se conserva solo si es de la planta del contrato.
 */
export function partidasATarifas(
  partidas: PartidaCotizada[],
  plantaId: string,
): TarifaNueva[] {
  return partidas.map((p, i) => {
    const unico = !p.recurrente && p.unidad === "servicio";
    return {
      orden: p.orden || i + 1,
      concepto: p.concepto,
      unidad: unico ? "unico" : p.unidad,
      precio: unico ? p.importe : p.precio_unitario,
      equipo_cliente_id:
        p.equipo_planta_id === plantaId ? p.equipo_cliente_id : null,
    };
  });
}

/** "01/04/2024 al 31/03/2027", o lo que se sepa. */
export function textoVigencia(
  inicio: string | null,
  termino: string | null,
  formato: (dia: string) => string,
): string {
  if (inicio && termino) return `${formato(inicio)} al ${formato(termino)}`;
  if (inicio) return `Desde el ${formato(inicio)}`;
  if (termino) return `Hasta el ${formato(termino)}`;
  return "Sin fechas";
}

/** Orden de compra del cliente. El monto va en la moneda del contrato. */
export function camposOrdenCompra(moneda: string): Campo[] {
  return [
    {
      name: "numero",
      label: "Número de orden de compra",
      tipo: "texto",
      max: 60,
      ayuda: "Tal como lo da el cliente. Ejemplo: 5300402443.",
    },
    {
      name: "monto",
      label: `Monto sin IVA (${moneda})`,
      tipo: "numero",
      opcional: true,
      ayuda: "Déjalo vacío si la orden no fija un monto.",
    },
    {
      name: "fecha_inicio",
      label: "Vigente desde",
      tipo: "fecha",
      opcional: true,
    },
    {
      name: "fecha_termino",
      label: "Vigente hasta",
      tipo: "fecha",
      opcional: true,
    },
    { name: "notas", label: "Notas", tipo: "textoLargo", opcional: true },
  ];
}

export const validarOrdenCompra: Validador = (v) =>
  v.fecha_inicio && v.fecha_termino && v.fecha_termino < v.fecha_inicio
    ? {
        campo: "fecha_termino",
        mensaje: "El término no puede ser anterior al inicio.",
      }
    : null;

/** Una orden está vencida cuando su último día de vigencia ya pasó. */
export const ordenVencida = (fechaTermino: string | null, hoy: string) =>
  fechaTermino !== null && fechaTermino < hoy;

/** Documentos firmados del contrato (D87). PENDIENTE(P35): MOT confirma los tipos. */
export const TIPOS_DOCUMENTO_CONTRATO: Opcion[] = [
  { value: "contrato", label: "Contrato firmado" },
  { value: "convenio", label: "Convenio modificatorio" },
  { value: "anexo", label: "Anexo" },
  { value: "otro", label: "Otro" },
];

export const CAMPOS_DOCUMENTO_CONTRATO: Campo[] = [
  {
    name: "tipo",
    label: "Tipo de documento",
    tipo: "opciones",
    opciones: TIPOS_DOCUMENTO_CONTRATO,
  },
  {
    name: "titulo",
    label: "Título",
    tipo: "texto",
    max: 150,
    ayuda:
      "Ejemplos: Contrato de renta 2024-2027, Convenio 1: se agrega un Robox.",
  },
  {
    name: "fecha_documento",
    label: "Fecha de firma",
    tipo: "fecha",
    opcional: true,
  },
  {
    name: "notas",
    label: "Notas",
    tipo: "textoLargo",
    opcional: true,
    ayuda: "Qué cambia o qué contiene, en una línea.",
  },
];

type DocumentoOrdenable = {
  tipo: string;
  fecha_documento: string | null;
  created_at: string;
};

/**
 * Orden en que se leen: primero el contrato, después convenios, anexos y lo
 * demás por fecha de firma (sin fecha, por cuándo se registraron), del más
 * antiguo al más reciente, para seguir la historia del contrato.
 */
export function ordenarDocumentos<T extends DocumentoOrdenable>(
  docs: T[],
): T[] {
  const fecha = (d: DocumentoOrdenable) =>
    d.fecha_documento ?? d.created_at.slice(0, 10);
  return [...docs].sort(
    (a, b) =>
      Number(b.tipo === "contrato") - Number(a.tipo === "contrato") ||
      fecha(a).localeCompare(fecha(b)) ||
      a.created_at.localeCompare(b.created_at),
  );
}

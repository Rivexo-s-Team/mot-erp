import {
  aFila as aFilaCampos,
  esquemaCampos,
  valoresIniciales as valoresInicialesCampos,
  type Campo,
  type Fila,
  type Opcion,
  type Validador,
  type Valores,
} from "@/lib/forms/campos";

export type { Campo, Fila, Opcion, Valores };

/**
 * Definición de los catálogos base. Las pantallas de lista y edición se arman
 * a partir de esto, así los cinco catálogos se ven y se comportan igual.
 */

export type Columna = { titulo: string; valor: (fila: Fila) => string };

export type TablaCatalogo =
  | "aceites"
  | "partes"
  | "actividades"
  | "fallas"
  | "tipos_documento_acceso"
  | "parametros_laboratorio"
  | "canales_venta"
  | "motivos_perdida"
  | "cuentas_bancarias"
  | "categorias_costo"
  | "terminos_condiciones";

export type Catalogo = {
  slug: string;
  tabla: TablaCatalogo;
  titulo: string;
  singular: string;
  descripcion: string;
  /** Permiso para verlo, si no basta con catalogos.ver. */
  permisoVer?: string;
  permisoEditar: string;
  ordenarPor: string[];
  /** Texto principal de cada fila (título en la vista de celular). */
  nombre: (fila: Fila) => string;
  columnas: Columna[];
  campos: Campo[];
  /** Validación entre campos. Devuelve el campo con error y el mensaje. */
  validar?: Validador;
};

type Valor = Fila[string] | undefined;

const texto = (v: Valor) =>
  v === null || v === undefined || v === "" ? "—" : String(v);

const GRUPOS: Opcion[] = [
  { value: "fisicoquimico", label: "Fisicoquímico" },
  { value: "desgaste", label: "Desgaste" },
  { value: "aditivos", label: "Aditivos" },
  { value: "contaminantes", label: "Contaminantes" },
  { value: "cualitativo", label: "Cualitativo" },
];

const REGLAS: Opcion[] = [
  { value: "sin_limite", label: "Sin límite (solo se reporta)" },
  { value: "maximo", label: "Máximo (valor menor que el límite)" },
  { value: "minimo", label: "Mínimo (valor mayor que el límite)" },
  { value: "codigo_iso", label: "Código ISO 4406 máximo" },
  { value: "nominal_pct", label: "Nominal del aceite ± %" },
  { value: "linea_base_abs", label: "Muestra virgen ± valor" },
  { value: "linea_base_pct", label: "Muestra virgen ± %" },
];

const BASES: Opcion[] = [
  { value: "usado_vs_tratado", label: "Usado contra tratado" },
  { value: "virgen_vs_tratado", label: "Virgen contra tratado" },
  { value: "valor_teorico", label: "Valor teórico" },
];

const APLICA_A: Opcion[] = [
  { value: "empresa", label: "De MOT" },
  { value: "persona", label: "Por persona" },
];

const TIPOS_PARTE: Opcion[] = [
  { value: "parte", label: "Parte" },
  { value: "accesorio", label: "Accesorio" },
];

const etiqueta = (opciones: Opcion[], v: Valor) =>
  opciones.find((o) => o.value === v)?.label ?? texto(v);

/** Límite de un parámetro de laboratorio como se lee en el informe. */
export function describirLimite(fila: Fila): string {
  const n = fila.limite_valor;
  switch (fila.tipo_regla) {
    case "maximo":
      return `< ${n}`;
    case "minimo":
      return `> ${n}`;
    case "codigo_iso":
      return texto(fila.limite_texto);
    case "nominal_pct":
      return `Nominal ± ${n} %`;
    case "linea_base_abs":
      return `Virgen ± ${n}`;
    case "linea_base_pct":
      return `Virgen ± ${n} %`;
    default:
      return "—";
  }
}

const campoOrden: Campo = {
  name: "orden",
  label: "Orden en las listas",
  tipo: "entero",
  ayuda: "Los números menores aparecen primero.",
};
const campoActivo: Campo = {
  name: "activo",
  label: "Activo (se puede elegir)",
  tipo: "casilla",
  inicial: true,
};

export const CATALOGOS: Catalogo[] = [
  {
    slug: "aceites",
    tabla: "aceites",
    titulo: "Aceites",
    singular: "aceite",
    descripcion:
      "Marca, grado ISO y viscosidad nominal. Base de los límites de laboratorio.",
    permisoEditar: "catalogos_laboratorio.editar",
    ordenarPor: ["marca", "nombre_comercial"],
    nombre: (f) => `${f.marca} ${f.nombre_comercial}`,
    columnas: [
      { titulo: "Marca", valor: (f) => texto(f.marca) },
      { titulo: "Nombre comercial", valor: (f) => texto(f.nombre_comercial) },
      { titulo: "Grado ISO VG", valor: (f) => texto(f.grado_iso_vg) },
      {
        titulo: "Viscosidad a 40 °C",
        valor: (f) =>
          f.viscosidad_nominal_40c === null
            ? "—"
            : `${f.viscosidad_nominal_40c} cSt`,
      },
    ],
    campos: [
      { name: "marca", label: "Marca", tipo: "texto" },
      { name: "nombre_comercial", label: "Nombre comercial", tipo: "texto" },
      {
        name: "grado_iso_vg",
        label: "Grado ISO VG",
        tipo: "entero",
        opcional: true,
      },
      {
        name: "viscosidad_nominal_40c",
        label: "Viscosidad nominal a 40 °C (cSt)",
        tipo: "numero",
        opcional: true,
        ayuda:
          "El límite de viscosidad del laboratorio se calcula con este valor.",
      },
      campoActivo,
    ],
  },
  {
    slug: "parametros-laboratorio",
    tabla: "parametros_laboratorio",
    titulo: "Parámetros de laboratorio",
    singular: "parámetro",
    descripcion:
      "Lo que mide el laboratorio y el límite con que se evalúa cada resultado.",
    permisoEditar: "catalogos_laboratorio.editar",
    ordenarPor: ["orden", "nombre"],
    nombre: (f) => texto(f.nombre),
    columnas: [
      { titulo: "Parámetro", valor: (f) => texto(f.nombre) },
      { titulo: "Grupo", valor: (f) => etiqueta(GRUPOS, f.grupo) },
      { titulo: "Unidad", valor: (f) => texto(f.unidad) },
      { titulo: "Límite", valor: describirLimite },
      { titulo: "Método", valor: (f) => texto(f.metodo) },
    ],
    campos: [
      {
        name: "clave",
        label: "Clave",
        tipo: "texto",
        soloAlCrear: true,
        ayuda:
          "Identificador corto en minúsculas, sin espacios. Ejemplo: viscosidad_40c.",
      },
      { name: "nombre", label: "Nombre", tipo: "texto" },
      { name: "grupo", label: "Grupo", tipo: "opciones", opciones: GRUPOS },
      { name: "unidad", label: "Unidad", tipo: "texto", opcional: true },
      {
        name: "metodo",
        label: "Método o norma",
        tipo: "texto",
        opcional: true,
      },
      {
        name: "tipo_regla",
        label: "Tipo de límite",
        tipo: "opciones",
        opciones: REGLAS,
      },
      {
        name: "limite_valor",
        label: "Valor del límite",
        tipo: "numero",
        opcional: true,
        ayuda:
          "Número del límite o del ± permitido. Vacío si es sin límite o código ISO.",
      },
      {
        name: "limite_texto",
        label: "Código ISO límite",
        tipo: "texto",
        opcional: true,
        ayuda: "Solo para código ISO. Ejemplo: 18/16/13.",
      },
      {
        name: "base_comparacion",
        label: "Desviación contra",
        tipo: "opciones",
        opciones: BASES,
        opcional: true,
      },
      {
        name: "cuenta_para",
        label: "Cuenta para la condición",
        tipo: "opciones",
        opcional: true,
        // PENDIENTE(P6): falta que el laboratorio confirme cuáles cuentan.
        opciones: [
          { value: "aceite", label: "Del aceite" },
          { value: "aditivos", label: "De aditivos" },
        ],
        ayuda:
          "Si este parámetro no pasa, suma para esa condición. Ninguno: se evalúa pero no cuenta.",
      },
      // PENDIENTE(P5): mientras el laboratorio no lo defina, todos lo incluyen.
      {
        name: "en_basico",
        label: "Lo incluye el análisis Básico",
        tipo: "casilla",
        inicial: true,
      },
      {
        name: "en_basico_mpc",
        label: "Lo incluye el análisis Básico + MPC",
        tipo: "casilla",
        inicial: true,
      },
      {
        name: "en_extendido",
        label: "Lo incluye el análisis Extendido",
        tipo: "casilla",
        inicial: true,
      },
      {
        name: "en_premium",
        label: "Lo incluye el análisis Premium",
        tipo: "casilla",
        inicial: true,
      },
      campoOrden,
      campoActivo,
    ],
    validar: (v) => {
      const valor = String(v.limite_valor ?? "").trim();
      const codigo = String(v.limite_texto ?? "").trim();
      if (!/^[a-z][a-z0-9_]*$/.test(String(v.clave ?? ""))) {
        return {
          campo: "clave",
          mensaje: "Solo minúsculas, números y guion bajo.",
        };
      }
      if (v.tipo_regla === "sin_limite") {
        if (valor)
          return {
            campo: "limite_valor",
            mensaje: "Déjalo vacío: este parámetro no tiene límite.",
          };
        if (codigo)
          return {
            campo: "limite_texto",
            mensaje: "Déjalo vacío: este parámetro no tiene límite.",
          };
        return null;
      }
      if (v.tipo_regla === "codigo_iso") {
        if (!/^\d{1,2}\/\d{1,2}\/\d{1,2}$/.test(codigo)) {
          return {
            campo: "limite_texto",
            mensaje: "Escribe el código como 18/16/13.",
          };
        }
        if (valor)
          return {
            campo: "limite_valor",
            mensaje: "Déjalo vacío: el límite es el código ISO.",
          };
        return null;
      }
      if (!valor)
        return {
          campo: "limite_valor",
          mensaje: "Escribe el valor del límite.",
        };
      if (codigo)
        return {
          campo: "limite_texto",
          mensaje: "Déjalo vacío: solo aplica a código ISO.",
        };
      return null;
    },
  },
  {
    slug: "partes",
    tabla: "partes",
    titulo: "Partes y accesorios",
    singular: "parte",
    descripcion: "Lo que se cambia o se instala en una orden de servicio.",
    permisoEditar: "catalogos_partes.editar",
    ordenarPor: ["orden", "nombre"],
    nombre: (f) => texto(f.nombre),
    columnas: [
      { titulo: "Nombre", valor: (f) => texto(f.nombre) },
      { titulo: "Tipo", valor: (f) => etiqueta(TIPOS_PARTE, f.tipo) },
      { titulo: "Notas", valor: (f) => texto(f.notas) },
    ],
    campos: [
      { name: "nombre", label: "Nombre", tipo: "texto" },
      { name: "tipo", label: "Tipo", tipo: "opciones", opciones: TIPOS_PARTE },
      { name: "notas", label: "Notas", tipo: "texto", opcional: true },
      {
        name: "es_filtro",
        label: "Es un filtro (se le da seguimiento en cada Robox)",
        tipo: "casilla",
      },
      campoOrden,
      campoActivo,
    ],
  },
  {
    slug: "actividades",
    tabla: "actividades",
    titulo: "Actividades",
    singular: "actividad",
    descripcion: "Lo que se hace en una visita de servicio.",
    permisoEditar: "catalogos_operacion.editar",
    ordenarPor: ["orden", "nombre"],
    nombre: (f) => texto(f.nombre),
    columnas: [{ titulo: "Nombre", valor: (f) => texto(f.nombre) }],
    campos: [
      { name: "nombre", label: "Nombre", tipo: "texto" },
      {
        name: "lleva_cantidad",
        label: "Lleva cantidad (ej. muestras tomadas, filtros cambiados)",
        tipo: "casilla",
      },
      campoOrden,
      campoActivo,
    ],
  },
  {
    slug: "fallas",
    tabla: "fallas",
    titulo: "Fallas",
    singular: "falla",
    descripcion: "Problemas que se reportan en una orden de servicio.",
    permisoEditar: "catalogos_operacion.editar",
    ordenarPor: ["orden", "nombre"],
    nombre: (f) => texto(f.nombre),
    columnas: [
      { titulo: "Nombre", valor: (f) => texto(f.nombre) },
      {
        titulo: "Cargo al cliente",
        valor: (f) => (f.permite_cargo_cliente ? "Sí" : "No"),
      },
    ],
    campos: [
      { name: "nombre", label: "Nombre", tipo: "texto" },
      {
        name: "permite_cargo_cliente",
        label: "Permite cargo al cliente (daño por mal uso)",
        tipo: "casilla",
      },
      campoOrden,
      campoActivo,
    ],
  },
  {
    slug: "tipos-documento-acceso",
    tabla: "tipos_documento_acceso",
    titulo: "Documentos de acceso a planta",
    singular: "tipo de documento",
    descripcion:
      "Qué documentos piden las plantas para dejar entrar: de MOT o de cada persona.",
    permisoEditar: "catalogos_operacion.editar",
    ordenarPor: ["orden", "nombre"],
    nombre: (f) => texto(f.nombre),
    columnas: [
      { titulo: "Nombre", valor: (f) => texto(f.nombre) },
      {
        titulo: "De quién",
        valor: (f) => etiqueta(APLICA_A, f.aplica_a),
      },
    ],
    campos: [
      { name: "nombre", label: "Nombre", tipo: "texto" },
      {
        name: "aplica_a",
        label: "De quién es",
        tipo: "opciones",
        opciones: APLICA_A,
        ayuda:
          "De MOT: uno solo. Por persona: uno por cada quien entra a planta.",
      },
      campoOrden,
      campoActivo,
    ],
  },
  {
    slug: "canales-venta",
    tabla: "canales_venta",
    titulo: "Canales de venta",
    singular: "canal de venta",
    descripcion:
      "Vendedores externos que traen ventas y comisionan. No son usuarios del sistema.",
    permisoVer: "oportunidades.ver",
    permisoEditar: "oportunidades.editar",
    ordenarPor: ["nombre"],
    nombre: (f) => texto(f.nombre),
    columnas: [
      { titulo: "Nombre", valor: (f) => texto(f.nombre) },
      { titulo: "Teléfono", valor: (f) => texto(f.telefono) },
      { titulo: "Correo", valor: (f) => texto(f.correo) },
    ],
    campos: [
      { name: "nombre", label: "Nombre", tipo: "texto" },
      {
        name: "telefono",
        label: "Teléfono",
        tipo: "telefono",
        opcional: true,
        max: 30,
      },
      { name: "correo", label: "Correo", tipo: "correo", opcional: true },
      { name: "notas", label: "Notas", tipo: "textoLargo", opcional: true },
      campoActivo,
    ],
  },
  {
    slug: "motivos-perdida",
    tabla: "motivos_perdida",
    titulo: "Motivos de pérdida",
    singular: "motivo",
    descripcion:
      "Por qué se pierde una venta. Se eligen al marcar una oportunidad como perdida.",
    permisoVer: "oportunidades.ver",
    permisoEditar: "oportunidades.editar",
    ordenarPor: ["orden", "nombre"],
    nombre: (f) => texto(f.nombre),
    columnas: [{ titulo: "Motivo", valor: (f) => texto(f.nombre) }],
    campos: [
      { name: "nombre", label: "Motivo", tipo: "texto" },
      campoOrden,
      campoActivo,
    ],
  },
  {
    slug: "cuentas-bancarias",
    tabla: "cuentas_bancarias",
    titulo: "Cuentas bancarias",
    singular: "cuenta bancaria",
    descripcion:
      "Cuentas de MOT donde recibe pagos. Sirven para anotar a cuál cayó cada pago.",
    permisoVer: "facturacion.ver",
    permisoEditar: "facturacion.editar",
    ordenarPor: ["orden", "nombre"],
    nombre: (f) => texto(f.nombre),
    columnas: [
      { titulo: "Cuenta", valor: (f) => texto(f.nombre) },
      { titulo: "Banco", valor: (f) => texto(f.banco) },
      { titulo: "Terminación", valor: (f) => texto(f.terminacion) },
      { titulo: "Moneda", valor: (f) => texto(f.moneda) },
    ],
    campos: [
      {
        name: "nombre",
        label: "Nombre para reconocerla",
        tipo: "texto",
        max: 80,
        ayuda: "Ejemplo: BBVA dólares.",
      },
      { name: "banco", label: "Banco", tipo: "texto", opcional: true, max: 80 },
      {
        name: "terminacion",
        label: "Últimos 4 dígitos",
        tipo: "texto",
        opcional: true,
        max: 4,
        patron: "^\\d{4}$",
        mensajePatron:
          "Solo los últimos 4 dígitos. No captures el número completo ni la CLABE.",
      },
      {
        name: "moneda",
        label: "Moneda",
        tipo: "opciones",
        opciones: [
          { value: "MXN", label: "MXN" },
          { value: "USD", label: "USD" },
        ],
        valorInicial: "MXN",
      },
      campoOrden,
      campoActivo,
    ],
  },
  {
    slug: "categorias-costo",
    tabla: "categorias_costo",
    titulo: "Categorías de costo",
    singular: "categoría de costo",
    descripcion:
      "Para clasificar los costos de MOT: refacciones, viáticos, gastos generales.",
    permisoVer: "costos.ver",
    permisoEditar: "costos.editar",
    ordenarPor: ["orden", "nombre"],
    nombre: (f) => texto(f.nombre),
    columnas: [{ titulo: "Categoría", valor: (f) => texto(f.nombre) }],
    campos: [
      { name: "nombre", label: "Nombre", tipo: "texto", max: 80 },
      campoOrden,
      campoActivo,
    ],
  },
  {
    slug: "terminos-condiciones",
    tabla: "terminos_condiciones",
    titulo: "Términos y condiciones",
    singular: "texto de términos y condiciones",
    descripcion:
      "Plantillas para las cotizaciones. La primera activa (por orden) se propone en cada cotización nueva; las demás se eligen al editarla.",
    permisoVer: "oportunidades.ver",
    permisoEditar: "oportunidades.editar",
    ordenarPor: ["orden", "nombre"],
    nombre: (f) => texto(f.nombre),
    columnas: [{ titulo: "Nombre", valor: (f) => texto(f.nombre) }],
    campos: [
      {
        name: "nombre",
        label: "Nombre",
        tipo: "texto",
        max: 80,
        ayuda: "Para reconocerlo. Ejemplo: Renta de Robox.",
      },
      {
        name: "texto",
        label: "Texto",
        tipo: "textoLargo",
        ayuda: "Un párrafo por renglón. Así sale en el PDF de la cotización.",
      },
      campoOrden,
      campoActivo,
    ],
  },
];

export function getCatalogo(slug: string): Catalogo | undefined {
  return CATALOGOS.find((c) => c.slug === slug);
}

export function valoresIniciales(catalogo: Catalogo, fila?: Fila): Valores {
  return valoresInicialesCampos(catalogo.campos, fila);
}

export function esquemaCatalogo(catalogo: Catalogo) {
  return esquemaCampos(catalogo.campos, catalogo.validar);
}

export function aFila(
  catalogo: Catalogo,
  valores: Valores,
  esEdicion: boolean,
): Fila {
  return aFilaCampos(catalogo.campos, valores, esEdicion);
}

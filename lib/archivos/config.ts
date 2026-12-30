/** Reglas de los archivos que se suben. Deben coincidir con los buckets de Storage. */

export const MAX_BYTES = 10 * 1024 * 1024;

export const TIPOS_PERMITIDOS: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};

export const ACEPTA = Object.keys(TIPOS_PERMITIDOS).join(",");

export type MetaArchivo = { nombre: string; tipo: string; tamano: number };

/** Tipos de archivo de una subida: los que acepta y cómo decirlo si llega otro. */
export type TiposArchivo = {
  tipos: Record<string, string>;
  mensaje: string;
};

export const ARCHIVOS_GENERALES: TiposArchivo = {
  tipos: TIPOS_PERMITIDOS,
  mensaje: "Solo se aceptan PDF o imágenes (JPG, PNG, WEBP, HEIC).",
};

/** El XML de un CFDI. Los navegadores lo reportan de las dos maneras. */
export const ARCHIVOS_XML: TiposArchivo = {
  tipos: { "text/xml": "xml", "application/xml": "xml" },
  mensaje: "Debe ser el archivo XML de la factura.",
};

export const ARCHIVOS_PDF: TiposArchivo = {
  tipos: { "application/pdf": "pdf" },
  mensaje: "Debe ser un archivo PDF.",
};

/** Devuelve el motivo por el que no se puede subir, o null si está bien. */
export function validarArchivo(
  meta: MetaArchivo,
  aceptados: TiposArchivo = ARCHIVOS_GENERALES,
): string | null {
  if (!(meta.tipo in aceptados.tipos)) {
    return aceptados.mensaje;
  }
  if (!Number.isFinite(meta.tamano) || meta.tamano <= 0)
    return "El archivo está vacío.";
  if (meta.tamano > MAX_BYTES) return "El archivo pesa más de 10 MB.";
  if (meta.nombre.trim() === "") return "El archivo no tiene nombre.";
  return null;
}

/** Nombre para mostrar: sin rutas ni caracteres raros, y de largo razonable. */
export function limpiarNombre(nombre: string): string {
  const base = nombre.split(/[\\/]/).pop() ?? nombre;
  return base
    .replace(/[\u0000-\u001f]/g, "")
    .trim()
    .slice(0, 150);
}

/** "1.5 MB", "320 KB". */
export function formatTamano(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export const BUCKETS = {
  factura: "facturas",
  adjunto: "adjuntos-oportunidades",
  comprobante: "comprobantes-precio",
  evidencia: "evidencias",
  contrato: "contratos",
} as const;

/** Las fotos de una orden de servicio solo pueden ser imágenes. */
export const ACEPTA_IMAGENES = Object.keys(TIPOS_PERMITIDOS)
  .filter((t) => t.startsWith("image/"))
  .join(",");

export const TIPOS_EVIDENCIA = [
  { value: "pantalla_robox", label: "Pantalla del Robox" },
  { value: "termometro", label: "Termómetro" },
  { value: "frasco", label: "Frasco de muestra" },
  { value: "instalacion", label: "Instalación" },
  { value: "otro", label: "Otra" },
] as const;

import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { FileUploader } from "@/components/forms/file-uploader";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { requirePermiso, tienePermiso } from "@/lib/auth/session";
import { camposCosto } from "@/lib/costos/campos";
import { obtenerCosto, opcionesDeCosto } from "@/lib/costos/data";
import { valoresIniciales } from "@/lib/forms/campos";
import { hoyEnMexico } from "@/lib/format";
import {
  prepararComprobanteCosto,
  registrarComprobanteCosto,
} from "../actions";
import { CostoForm } from "../costo-form";

export default async function CostoPage({
  params,
}: PageProps<"/costos/[registro]">) {
  const sesion = await requirePermiso("costos.editar");
  if (!tienePermiso(sesion, "precios.ver")) redirect("/");
  const { registro } = await params;
  const esNuevo = registro === "nuevo";
  const costo = esNuevo
    ? null
    : z.uuid().safeParse(registro).success
      ? await obtenerCosto(registro)
      : null;
  if (!esNuevo && !costo) notFound();

  const opciones = await opcionesDeCosto();
  // Se conserva la categoría guardada aunque ya no esté activa.
  if (costo && !opciones.categorias.some((c) => c.value === costo.categoria_id))
    opciones.categorias.push({
      value: costo.categoria_id,
      label: costo.categorias_costo?.nombre ?? "—",
    });
  const campos = camposCosto(opciones);
  const titulo = esNuevo ? "Registrar costo" : "Costo";

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <title>{`${titulo} · Sistema MOT`}</title>
      <PageHeader
        title={titulo}
        description={
          costo
            ? costo.concepto
            : "Un gasto de MOT, sin IVA: de un Robox, de un cliente o general."
        }
        migas={[{ href: "/costos", label: "Costos" }]}
      />
      {costo ? (
        <Card>
          <CardHeader>
            <CardTitle>Comprobante</CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            {costo.comprobante_ruta ? (
              <a
                href={`/archivos/costo/${costo.id}`}
                target="_blank"
                rel="noreferrer"
                className="font-medium break-words text-primary underline-offset-4 hover:underline"
              >
                {costo.comprobante_nombre}
              </a>
            ) : (
              <FileUploader
                texto="Subir comprobante"
                ayuda="Factura o nota en PDF o foto, hasta 10 MB. Una vez subido no se reemplaza."
                preparar={prepararComprobanteCosto.bind(null, costo.id)}
                registrar={registrarComprobanteCosto.bind(null, costo.id)}
              />
            )}
          </CardContent>
        </Card>
      ) : null}
      <Card>
        <CardContent>
          <CostoForm
            costoId={costo?.id ?? null}
            campos={campos}
            valores={valoresIniciales(
              campos,
              costo
                ? {
                    fecha: costo.fecha,
                    concepto: costo.concepto,
                    categoria_id: costo.categoria_id,
                    proveedor: costo.proveedor,
                    importe: costo.importe,
                    moneda: costo.moneda,
                    tipo_cambio: costo.tipo_cambio,
                    robox_id: costo.robox_id,
                    planta_id: costo.planta_id,
                    notas: costo.notas,
                  }
                : { fecha: hoyEnMexico(), moneda: "MXN" },
            )}
          />
        </CardContent>
      </Card>
    </div>
  );
}

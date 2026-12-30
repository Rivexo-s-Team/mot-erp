import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { ConfigForm } from "@/components/forms/config-form";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { requirePermiso, tienePermiso } from "@/lib/auth/session";
import { CAMPOS_DOCUMENTO_CONTRATO } from "@/lib/contratos/campos";
import {
  documentosDeContrato,
  nombreContrato,
  obtenerContrato,
} from "@/lib/contratos/data";
import { valoresIniciales } from "@/lib/forms/campos";
import { guardarDocumento } from "../../../documentos-actions";

export default async function DocumentoContratoPage({
  params,
}: PageProps<"/contratos/[id]/documentos/[registro]">) {
  const sesion = await requirePermiso("contratos.editar");
  const { id, registro } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  // Un contrato firmado trae precios.
  if (!tienePermiso(sesion, "precios.ver")) redirect(`/contratos/${id}`);
  const c = await obtenerContrato(id);
  if (!c) notFound();

  const esNuevo = registro === "nuevo";
  const documento = esNuevo
    ? undefined
    : (await documentosDeContrato(c.id)).find((d) => d.id === registro);
  if (!esNuevo && !documento) notFound();
  const titulo = esNuevo ? "Agregar documento" : "Editar documento";

  return (
    <div className="mx-auto max-w-xl">
      <title>{`${titulo} · Sistema MOT`}</title>
      <PageHeader
        migas={[
          { label: "Contratos", href: "/contratos" },
          { label: nombreContrato(c), href: `/contratos/${c.id}` },
        ]}
        title={titulo}
        description={
          esNuevo
            ? `${c.cuentas.nombre} · ${nombreContrato(c)}. Primero registra el documento; su PDF se sube después, desde la ficha del contrato.`
            : `${c.cuentas.nombre} · ${nombreContrato(c)}`
        }
      />
      <Card>
        <CardContent>
          <ConfigForm
            campos={CAMPOS_DOCUMENTO_CONTRATO}
            valores={valoresIniciales(
              CAMPOS_DOCUMENTO_CONTRATO,
              documento && {
                tipo: documento.tipo,
                titulo: documento.titulo,
                fecha_documento: documento.fecha_documento,
                notas: documento.notas,
              },
            )}
            esEdicion={!esNuevo}
            guardar={guardarDocumento.bind(null, c.id, documento?.id ?? null)}
            cancelarHref={`/contratos/${c.id}`}
            textoGuardar={esNuevo ? "Agregar documento" : "Guardar cambios"}
          />
        </CardContent>
      </Card>
    </div>
  );
}

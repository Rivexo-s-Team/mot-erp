import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requirePermiso, tienePermiso } from "@/lib/auth/session";
import { centavosATexto } from "@/lib/cargos/campos";
import { mesDeDia, nombreMes } from "@/lib/cargos/rentas";
import { etiqueta, TIPOS_CONTRATO } from "@/lib/contratos/campos";
import { cortesPorFacturar } from "@/lib/contratos/cortes-data";
import { formatDia, formatImporte } from "@/lib/format";

export const metadata: Metadata = { title: "Cortes por facturar" };

const plural = (n: number, uno: string, varios: string) =>
  `${n} ${n === 1 ? uno : varios}`;

export default async function CortesPage() {
  const sesion = await requirePermiso("cargos.ver");
  // Son importes: sin permiso de precios no hay nada que mostrar.
  if (!tienePermiso(sesion, "precios.ver")) redirect("/");
  const cortes = await cortesPorFacturar();
  const boton = buttonVariants({ variant: "outline", className: "h-9" });

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        migas={[{ label: "Cargos por facturar", href: "/cargos" }]}
        title="Cortes por facturar"
        description="Contratos vigentes cuyo corte ya llegó y tienen algo por cobrar. El sistema avisa; la factura la haces tú. Un contrato sale de la lista cuando su factura queda emitida."
      />

      {cortes.length === 0 ? (
        <Card className="px-4 py-6 text-center text-sm text-muted-foreground">
          Ningún contrato tiene un corte pendiente de facturar.
        </Card>
      ) : (
        <ul className="space-y-3">
          {cortes.map((c) => {
            const total = c.totales
              .map((t) => formatImporte(centavosATexto(t.centavos), t.moneda))
              .join(" · ");
            const mes = mesDeDia(c.periodoRenta);
            const rentas = c.rentasPorGenerar + c.rentasPorFacturar;
            return (
              <li key={c.contratoId}>
                <Card className="gap-3 px-4 py-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{c.titulo}</p>
                      <p className="text-sm text-muted-foreground">
                        {etiqueta(TIPOS_CONTRATO, c.tipo)} · corte del{" "}
                        {formatDia(c.corte)}
                      </p>
                    </div>
                    {c.esHoy ? (
                      <Badge variant="aviso">Hoy es el corte</Badge>
                    ) : (
                      <Badge variant="neutro">
                        Hace {plural(c.diasDesde, "día", "días")}
                      </Badge>
                    )}
                  </div>

                  <ul className="space-y-1 text-sm">
                    {rentas > 0 ? (
                      <li>
                        {plural(rentas, "renta", "rentas")} de {nombreMes(mes)}
                        {c.rentasPorGenerar > 0
                          ? ` (${c.rentasPorGenerar === rentas ? "sin cargo generado" : `${c.rentasPorGenerar} sin cargo generado`})`
                          : ""}
                        .
                      </li>
                    ) : null}
                    {c.cargos > 0 ? (
                      <li>
                        {plural(
                          c.cargos,
                          "cargo pendiente",
                          "cargos pendientes",
                        )}{" "}
                        hasta el corte
                        {c.porCompletar > 0
                          ? ` (${plural(c.porCompletar, "le falta", "les faltan")} cantidad o precio)`
                          : ""}
                        .
                      </li>
                    ) : null}
                    {c.revisarLitros ? (
                      <li>
                        Revisa cuántos litros se filtraron en el periodo: de ahí
                        sale lo que se cobra.
                        {c.cargos === 0
                          ? " Todavía no hay cargos por litro de este contrato."
                          : ""}
                      </li>
                    ) : null}
                  </ul>

                  {total ? (
                    <p className="text-sm">
                      <span className="text-muted-foreground">
                        Por cobrar:{" "}
                      </span>
                      <span className="font-medium tabular-nums">{total}</span>
                      <span className="text-muted-foreground"> (sin IVA)</span>
                    </p>
                  ) : null}

                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                    <dt className="text-muted-foreground">Se factura a</dt>
                    <dd>{c.razonSocial ?? "Sin razón social definida"}</dd>
                    {c.diasCredito !== null ? (
                      <>
                        <dt className="text-muted-foreground">Crédito</dt>
                        <dd>
                          {c.diasCredito === 0
                            ? "De contado"
                            : `${c.diasCredito} días`}
                          {c.requiereOrdenCompra
                            ? " · exige orden de compra"
                            : ""}
                        </dd>
                      </>
                    ) : null}
                    {c.condiciones ? (
                      <>
                        <dt className="text-muted-foreground">Condiciones</dt>
                        <dd className="whitespace-pre-line">{c.condiciones}</dd>
                      </>
                    ) : null}
                  </dl>

                  <div className="flex flex-wrap gap-2">
                    {c.rentasPorGenerar > 0 ? (
                      <Link
                        href={`/cargos/rentas?mes=${mes}`}
                        className={boton}
                      >
                        Rentas del mes
                      </Link>
                    ) : null}
                    <Link
                      href={`/cargos?q=${encodeURIComponent(c.cuenta)}`}
                      className={boton}
                    >
                      Ver sus cargos
                    </Link>
                    <Link href={`/contratos/${c.contratoId}`} className={boton}>
                      Ver contrato
                    </Link>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

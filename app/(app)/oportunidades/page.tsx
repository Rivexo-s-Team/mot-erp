import { ColumnaEtapa, TarjetaArrastrable } from "./tablero-arrastre";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requirePermiso, tienePermiso } from "@/lib/auth/session";
import { formatDia, formatFecha, hoyEnMexico } from "@/lib/format";
import {
  ETAPAS,
  ETAPAS_CERRADAS,
  ETAPAS_CON_MOTIVO,
  seguimientoVencido,
  etiqueta,
  TIPOS_CORTOS,
} from "@/lib/pipeline/campos";
import {
  directorioComercial,
  listarOportunidades,
  type Oportunidad,
} from "@/lib/pipeline/data";

export const metadata: Metadata = { title: "Oportunidades" };

export default async function OportunidadesPage({
  searchParams,
}: PageProps<"/oportunidades">) {
  const sesion = await requirePermiso("oportunidades.ver");
  const { ver, tipo: tipoParam } = await searchParams;
  const edita = tienePermiso(sesion, "oportunidades.editar");
  const cerradas = ver === "cerradas";
  const tipo = TIPOS_CORTOS.some((t) => t.value === tipoParam)
    ? (tipoParam as string)
    : undefined;
  const [oportunidades, { nombres }] = await Promise.all([
    listarOportunidades(cerradas ? "cerradas" : "tablero", tipo),
    directorioComercial(),
  ]);
  // El tablero lleva todo el proceso, hasta ganada y perdida.
  const columnas = cerradas
    ? ETAPAS.filter((e) => ETAPAS_CERRADAS.includes(e.value))
    : ETAPAS;
  // Perdida y descartada comparten la última columna, una sobre otra.
  const grupos = cerradas
    ? columnas.map((e) => [e])
    : [
        ...columnas
          .filter((e) => !ETAPAS_CON_MOTIVO.includes(e.value))
          .map((e) => [e]),
        columnas.filter((e) => ETAPAS_CON_MOTIVO.includes(e.value)),
      ];
  const hoy = hoyEnMexico();
  const enlace = (t?: string) => {
    const q = new URLSearchParams();
    if (cerradas) q.set("ver", "cerradas");
    if (t) q.set("tipo", t);
    const texto = q.toString();
    return texto ? `/oportunidades?${texto}` : "/oportunidades";
  };

  return (
    <>
      <PageHeader
        title="Oportunidades"
        description={
          cerradas
            ? "Todas las ventas ganadas, perdidas y descartadas."
            : edita
              ? "Ventas por etapa, hasta ganada, perdida o descartada. Arrastra una tarjeta para cambiarla de etapa."
              : "Ventas por etapa, hasta ganada, perdida o descartada."
        }
      >
        <Link
          href={cerradas ? "/oportunidades" : "/oportunidades?ver=cerradas"}
          className={buttonVariants({ variant: "outline", className: "h-9" })}
        >
          {cerradas ? "Ver tablero" : "Historial de cerradas"}
        </Link>
        {edita ? (
          <Link
            href="/oportunidades/nueva"
            className={buttonVariants({ className: "h-9" })}
          >
            Nueva oportunidad
          </Link>
        ) : null}
      </PageHeader>

      <div className="mb-4 flex flex-wrap gap-2">
        {[{ value: "", label: "Todas" }, ...TIPOS_CORTOS].map((t) => (
          <Link
            key={t.value}
            href={enlace(t.value || undefined)}
            className={buttonVariants({
              variant: (tipo ?? "") === t.value ? "default" : "outline",
              size: "sm",
              className: "h-8",
            })}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {/* Celular: etapas una debajo de otra. Escritorio: columnas con desplazamiento horizontal. */}
      <div className="flex flex-col gap-4 lg:-mx-6 lg:flex-row lg:gap-2 lg:overflow-x-auto lg:px-6 lg:pb-4 xl:mx-0 xl:overflow-visible xl:px-0">
        {grupos.map((grupo) => (
          <div
            key={grupo[0]?.value}
            className="flex flex-col gap-4 lg:w-56 lg:shrink-0 xl:w-auto xl:min-w-0 xl:flex-1 xl:shrink"
          >
            {grupo.map((etapa) => {
              const tarjetas = oportunidades.filter(
                (o) => o.etapa === etapa.value,
              );
              return (
                <ColumnaEtapa
                  key={etapa.value}
                  etapa={etapa.value}
                  nombre={etapa.label}
                  activa={edita}
                  className={grupo.length > 1 ? "lg:min-h-20" : "lg:min-h-40"}
                >
                  <h2
                    className={`mb-2 flex items-end justify-between gap-1.5 border-b-2 pb-1.5 text-sm leading-tight font-semibold xl:min-h-11 xl:text-[13px] 2xl:text-sm ${etapa.value === "ganada" ? "border-exito text-exito" : etapa.value === "perdida" || etapa.value === "descartada" ? "border-muted-foreground/40 text-muted-foreground" : "border-primary/30"}`}
                  >
                    <span className="min-w-0">{etapa.label}</span>
                    <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-xs font-normal text-muted-foreground tabular-nums">
                      {tarjetas.length}
                    </span>
                  </h2>
                  {tarjetas.length === 0 ? (
                    <p
                      className={`hidden rounded-xl border border-dashed px-2 text-center text-xs text-muted-foreground lg:block ${grupo.length > 1 ? "py-2" : "py-4"}`}
                    >
                      —
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {tarjetas.map((o) => (
                        <li key={o.id}>
                          <TarjetaArrastrable
                            id={o.id}
                            etapa={o.etapa}
                            activa={edita}
                          >
                            <TarjetaOportunidad
                              o={o}
                              responsable={nombres.get(o.responsable_id)}
                              hoy={hoy}
                            />
                          </TarjetaArrastrable>
                        </li>
                      ))}
                    </ul>
                  )}
                </ColumnaEtapa>
              );
            })}
          </div>
        ))}
      </div>
    </>
  );
}

function TarjetaOportunidad({
  o,
  responsable,
  hoy,
}: {
  o: Oportunidad;
  responsable?: string;
  hoy: string;
}) {
  return (
    <Link href={`/oportunidades/${o.id}`} className="block" draggable={false}>
      <Card className="gap-1 px-3 py-2.5 transition-colors hover:border-primary/40 hover:bg-accent/40 xl:px-2.5 2xl:px-3">
        <p className="text-sm font-medium break-words">{o.nombre}</p>
        <p className="text-sm break-words text-muted-foreground">
          {o.cuentas.nombre}
          {o.plantas ? ` · ${o.plantas.nombre}` : ""}
        </p>
        <p className="text-xs text-muted-foreground">
          {responsable ?? "Sin responsable"}
          {o.volumen_estimado_l !== null ? ` · ${o.volumen_estimado_l} L` : ""}
        </p>
        <div className="flex flex-wrap gap-1 pt-0.5">
          {o.tipo !== "nuevo" ? (
            <Badge variant="secondary">{etiqueta(TIPOS_CORTOS, o.tipo)}</Badge>
          ) : null}
          {o.canales_venta ? (
            <Badge variant="outline" className="max-w-full justify-start">
              <span className="truncate">{o.canales_venta.nombre}</span>
            </Badge>
          ) : null}
          {o.siguiente_paso_fecha &&
          o.etapa !== "ganada" &&
          o.etapa !== "perdida" ? (
            <Badge
              variant={seguimientoVencido(o, hoy) ? "destructive" : "outline"}
              className="max-w-full justify-start"
            >
              <span className="truncate">
                Seguir {formatDia(o.siguiente_paso_fecha)}
              </span>
            </Badge>
          ) : null}
          {o.etapa === "ganada" ? (
            <Badge variant="aviso" className="max-w-full justify-start">
              <span className="truncate">Pendiente de contrato</span>
            </Badge>
          ) : null}
          {o.fecha_cierre ? (
            <Badge variant="outline">{formatFecha(o.fecha_cierre)}</Badge>
          ) : null}
        </div>
        {o.etapa === "perdida" || o.etapa === "descartada" ? (
          <p className="text-xs text-muted-foreground">
            Motivo: {o.motivos_perdida?.nombre ?? o.motivo_perdida ?? "—"}
          </p>
        ) : null}
      </Card>
    </Link>
  );
}

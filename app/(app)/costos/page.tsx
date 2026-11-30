import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Busqueda } from "@/components/busqueda";
import { PageHeader } from "@/components/layout/page-header";
import { TablaLista } from "@/components/tabla-lista";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { requirePermiso, tienePermiso } from "@/lib/auth/session";
import { coincide } from "@/lib/buscar";
import { centavosATexto } from "@/lib/cargos/campos";
import {
  DESTINOS,
  destinoDe,
  destinoDeFiltro,
  totalesPorMoneda,
} from "@/lib/costos/campos";
import { listarCostos, type Costo } from "@/lib/costos/data";
import { formatDia, formatImporte } from "@/lib/format";

export const metadata: Metadata = { title: "Costos" };

/** A qué se cargó: el Robox, el cliente y su planta, o gasto general. */
function ligaDe(c: Costo): string {
  if (c.robox_id) return `Robox ${c.robox?.numero_serie ?? "—"}`;
  if (c.planta_id)
    return `${c.cuentas?.nombre ?? "—"} · ${c.plantas?.nombre ?? "—"}`;
  return "Gasto general";
}

export default async function CostosPage({
  searchParams,
}: PageProps<"/costos">) {
  const sesion = await requirePermiso("costos.ver");
  // Son importes: sin permiso de precios no hay nada que mostrar.
  if (!tienePermiso(sesion, "precios.ver")) redirect("/");
  const edita = tienePermiso(sesion, "costos.editar");
  const { destino: destinoParam, q } = await searchParams;
  const busqueda = typeof q === "string" ? q : "";
  const destino = destinoDeFiltro(destinoParam);

  const todos = await listarCostos();
  const costos = todos.filter(
    (c) =>
      (destino === null || destinoDe(c) === destino) &&
      coincide(busqueda, [
        c.concepto,
        c.proveedor,
        c.categorias_costo?.nombre,
        ligaDe(c),
      ]),
  );
  const totales = totalesPorMoneda(costos);
  const filtros = [{ value: "todos", label: "Todos" }, ...DESTINOS];

  return (
    <>
      <PageHeader
        title="Costos"
        description="Lo que MOT gasta, sin IVA: de un Robox, de un cliente o general."
      >
        {edita ? (
          <Link
            href="/costos/nuevo"
            className={buttonVariants({ className: "h-9" })}
          >
            Registrar costo
          </Link>
        ) : null}
      </PageHeader>

      <p className="mb-4 text-sm">
        <span className="text-muted-foreground">Total de esta lista: </span>
        <span className="font-medium tabular-nums">
          {totales.length === 0
            ? "nada"
            : totales
                .map((t) => formatImporte(centavosATexto(t.centavos), t.moneda))
                .join(" · ")}
        </span>
        <span className="text-muted-foreground"> (sin IVA)</span>
      </p>

      <nav
        aria-label="Filtrar por destino"
        className="mb-4 flex flex-wrap gap-2"
      >
        {filtros.map((f) => {
          const activo = (destino ?? "todos") === f.value;
          return (
            <Link
              key={f.value}
              href={
                f.value === "todos" ? "/costos" : `/costos?destino=${f.value}`
              }
              aria-current={activo ? "true" : undefined}
              className={buttonVariants({
                variant: activo ? "default" : "outline",
                size: "sm",
                className: "h-8",
              })}
            >
              {f.label}
            </Link>
          );
        })}
      </nav>

      <Busqueda
        accion="/costos"
        valor={busqueda}
        placeholder="Buscar por concepto, proveedor, Robox o cliente…"
        conservar={{ destino: destino ?? undefined }}
      />

      {costos.length === 0 ? (
        <Card className="px-4 py-10 text-center text-sm text-muted-foreground">
          {busqueda
            ? `No hay costos que coincidan con "${busqueda}".`
            : todos.length === 0
              ? "Aún no hay costos registrados."
              : "No hay costos de este tipo."}
        </Card>
      ) : (
        <>
          <TablaLista
            filas={costos}
            clave={(c) => c.id}
            href={(c) => (edita ? `/costos/${c.id}` : null)}
            columnas={[
              { titulo: "Concepto", celda: (c) => c.concepto },
              { titulo: "Fecha", celda: (c) => formatDia(c.fecha) },
              {
                titulo: "Categoría",
                celda: (c) => c.categorias_costo?.nombre ?? "—",
              },
              { titulo: "Se carga a", celda: (c) => ligaDe(c) },
              { titulo: "Proveedor", celda: (c) => c.proveedor ?? "—" },
              {
                titulo: "Importe",
                derecha: true,
                celda: (c) => formatImporte(c.importe, c.moneda),
              },
            ]}
          />
          <ul className="grid gap-3 lg:hidden">
            {costos.map((c) => {
              const tarjeta = (
                <Card
                  className={`h-full gap-1 px-4 py-3 ${edita ? "transition-colors hover:border-primary/40 hover:bg-accent/40" : ""}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="font-medium break-words">{c.concepto}</p>
                    <p className="font-medium tabular-nums">
                      {formatImporte(c.importe, c.moneda)}
                    </p>
                  </div>
                  <p className="text-sm">{ligaDe(c)}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatDia(c.fecha)} · {c.categorias_costo?.nombre ?? "—"}
                    {c.proveedor ? ` · ${c.proveedor}` : ""}
                  </p>
                  {c.comprobante_ruta ? null : (
                    <div>
                      <Badge variant="outline">Sin comprobante</Badge>
                    </div>
                  )}
                </Card>
              );
              return (
                <li key={c.id}>
                  {edita ? (
                    <Link href={`/costos/${c.id}`} className="block h-full">
                      {tarjeta}
                    </Link>
                  ) : (
                    tarjeta
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}

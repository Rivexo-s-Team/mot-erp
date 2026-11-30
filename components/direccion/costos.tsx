import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { CostosDeMoneda } from "@/lib/direccion/costos";
import { formatImporte } from "@/lib/format";
import { Cifra } from "./cifra";

const nombreMoneda = (m: string) =>
  m === "USD" ? "Dólares (USD)" : m === "MXN" ? "Pesos (MXN)" : m;

/** Parte de costos del tablero: lo gastado en el periodo y el margen por cliente. */
export function Costos({
  monedas,
  meses,
}: {
  monedas: CostosDeMoneda[];
  meses: number;
}) {
  return (
    <section aria-label="Costos y margen">
      <h2 className="mb-3 text-lg font-semibold tracking-tight">
        Costos y margen
      </h2>
      {monedas.length === 0 ? (
        <Card className="px-4 py-8 text-center text-sm text-muted-foreground">
          No hay costos registrados en los últimos {meses} meses.{" "}
          <Link
            href="/costos"
            className="text-primary underline-offset-4 hover:underline"
          >
            Ir a Costos
          </Link>
        </Card>
      ) : (
        <div className="space-y-6">
          {monedas.map((m) => (
            <DeMoneda key={m.moneda} m={m} meses={meses} />
          ))}
          <p className="text-sm text-muted-foreground">
            Importes sin IVA. El costo de un Robox se carga al cliente que lo
            tenía en la fecha del gasto; si estaba en almacén o taller, cuenta
            como general. Los gastos generales no se reparten entre clientes. El
            margen compara solo importes de la misma moneda: nada se convierte.
          </p>
        </div>
      )}
    </section>
  );
}

function DeMoneda({ m, meses }: { m: CostosDeMoneda; meses: number }) {
  const importe = (n: number) => formatImporte(n, m.moneda);
  const margen = (n: number | null) =>
    n === null ? (
      "—"
    ) : (
      <span className={n < 0 ? "text-destructive" : undefined}>
        {importe(n)}
      </span>
    );
  const numero = "px-4 py-2 text-right tabular-nums whitespace-nowrap";
  return (
    <div>
      <h3 className="mb-2 text-sm font-medium text-muted-foreground">
        {nombreMoneda(m.moneda)}
      </h3>
      <ul className="grid gap-3 sm:grid-cols-2">
        <Cifra
          titulo={`Costos de clientes · ${meses} meses`}
          valor={importe(m.directos)}
          nota="Ligados a un Robox o a una planta"
          href="/costos"
        />
        <Cifra
          titulo={`Gastos generales · ${meses} meses`}
          valor={importe(m.generales)}
          nota="Sin cliente; no se reparten"
          href="/costos?destino=general"
        />
      </ul>
      {m.cuentas.length > 0 ? (
        <Card className="mt-4">
          <CardHeader>
            <CardTitle>
              Margen por cliente y planta
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {m.moneda} · sin IVA
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {/* Celular: una tarjeta por cliente */}
            <ul className="space-y-3 lg:hidden">
              {m.cuentas.map((c) => (
                <li key={c.cuenta_id} className="rounded-lg border p-3 text-sm">
                  <Link
                    href={`/clientes/${c.cuenta_id}`}
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {c.cuenta}
                  </Link>
                  <dl className="mt-1 grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 tabular-nums">
                    <dt className="text-muted-foreground">Facturado</dt>
                    <dd className="text-right">{importe(c.facturado)}</dd>
                    <dt className="text-muted-foreground">Costo</dt>
                    <dd className="text-right">{importe(c.costo)}</dd>
                    <dt className="text-muted-foreground">Margen</dt>
                    <dd className="text-right font-medium">
                      {margen(c.margen)}
                    </dd>
                  </dl>
                  <ul className="mt-2 space-y-0.5 border-t pt-2 text-muted-foreground">
                    {c.plantas.map((p) => (
                      <li
                        key={p.planta_id}
                        className="flex justify-between gap-3 tabular-nums"
                      >
                        <span>{p.planta}</span>
                        <span>costo {importe(p.costo)}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>

            {/* Escritorio: tabla */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th scope="col" className="px-4 py-2 font-medium">
                      Cliente y planta
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2 text-right font-medium"
                    >
                      Facturado en {meses} meses
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2 text-right font-medium"
                    >
                      Costo
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-2 text-right font-medium"
                    >
                      Margen
                    </th>
                  </tr>
                </thead>
                {m.cuentas.map((c) => (
                  <tbody key={c.cuenta_id} className="border-b last:border-b-0">
                    <tr className="font-medium">
                      <th
                        scope="row"
                        className="px-4 py-2 text-left font-medium"
                      >
                        <Link
                          href={`/clientes/${c.cuenta_id}`}
                          className="text-primary underline-offset-4 hover:underline"
                        >
                          {c.cuenta}
                        </Link>
                      </th>
                      <td className={numero}>{importe(c.facturado)}</td>
                      <td className={numero}>{importe(c.costo)}</td>
                      <td className={numero}>{margen(c.margen)}</td>
                    </tr>
                    {c.plantas.map((p) => (
                      <tr key={p.planta_id} className="text-muted-foreground">
                        <th
                          scope="row"
                          className="py-1.5 pr-4 pl-8 text-left font-normal"
                        >
                          {p.planta}
                        </th>
                        <td className={numero}>{importe(p.facturado)}</td>
                        <td className={numero}>{importe(p.costo)}</td>
                        <td className={numero}>{margen(p.margen)}</td>
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

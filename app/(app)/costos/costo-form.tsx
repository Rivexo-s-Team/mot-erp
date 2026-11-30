"use client";

import { ConfigForm } from "@/components/forms/config-form";
import { validarCosto } from "@/lib/costos/campos";
import type { Campo, Valores } from "@/lib/forms/campos";
import { eliminarCosto, guardarCosto } from "./actions";

type Props = {
  /** Vacío al registrar. */
  costoId: string | null;
  campos: Campo[];
  valores: Valores;
};

export function CostoForm({ costoId, campos, valores }: Props) {
  return (
    <ConfigForm
      campos={campos}
      valores={valores}
      esEdicion={costoId !== null}
      validar={validarCosto}
      guardar={(v) => guardarCosto(costoId, v)}
      cancelarHref="/costos"
      textoGuardar={costoId ? "Guardar cambios" : "Registrar costo"}
      eliminar={costoId ? () => eliminarCosto(costoId) : undefined}
      confirmarEliminar="¿Quitar este costo? Hazlo solo si se capturó por error; deja de contar en las sumas."
    />
  );
}

"use client";

import { ConfigForm } from "@/components/forms/config-form";
import { validarContrato } from "@/lib/contratos/campos";
import type { Campo, Valores } from "@/lib/forms/campos";
import { eliminarContrato, guardarContrato } from "./actions";

type Props = {
  cuentaId: string;
  /** Vacío al crear. */
  contratoId: string | null;
  /** Oportunidad ganada de la que nace, si se crea desde una. */
  oportunidadId: string | null;
  campos: Campo[];
  valores: Valores;
  cancelarHref: string;
  /** Lo que sigue colgando del contrato (Robox, visitas), para avisarlo al eliminar. */
  pendientes?: string[];
};

export function ContratoForm({
  cuentaId,
  contratoId,
  oportunidadId,
  campos,
  valores,
  cancelarHref,
  pendientes = [],
}: Props) {
  return (
    <ConfigForm
      campos={campos}
      valores={valores}
      esEdicion={contratoId !== null}
      validar={validarContrato}
      guardar={(v) => guardarContrato(cuentaId, contratoId, oportunidadId, v)}
      cancelarHref={cancelarHref}
      textoGuardar={contratoId ? "Guardar cambios" : "Crear contrato"}
      eliminar={contratoId ? () => eliminarContrato(contratoId) : undefined}
      confirmarEliminar={
        pendientes.length > 0
          ? `Este contrato todavía tiene ${pendientes.join(" y ")}, que no se quitan solos. ¿Eliminarlo de la lista de todos modos?`
          : "¿Eliminar este contrato de la lista? Si ya terminó o se canceló, mejor cámbiale el estado."
      }
    />
  );
}

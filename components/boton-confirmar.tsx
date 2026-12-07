"use client";

import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";

type Props = Omit<ComponentProps<typeof Button>, "type" | "onClick"> & {
  /** Pregunta que se muestra antes de enviar el formulario. */
  confirmar: string;
};

/**
 * Botón de envío que pregunta antes de continuar. Para acciones que quitan o
 * eliminan algo desde un formulario del servidor: un toque por error no basta.
 */
export function BotonConfirmar({ confirmar, ...props }: Props) {
  return (
    <Button
      {...props}
      type="submit"
      onClick={(e) => {
        if (!window.confirm(confirmar)) e.preventDefault();
      }}
    />
  );
}

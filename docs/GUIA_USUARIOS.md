# Guía de uso del Sistema MOT, por tipo de usuario

Para quien usa el sistema a diario. Cada sección dice qué ve ese usuario en su menú, qué puede hacer y cómo se hace lo más común. Los nombres entre comillas son los botones tal como aparecen en pantalla.

Si algo deja de funcionar, la guía es `docs/GUIA_INCIDENTES.md`.

## Para todos

- **Entrar:** con tu correo y tu contraseña. Si la olvidaste, "¿Olvidaste tu contraseña?" te manda un correo para poner una nueva. Mientras no esté configurado el servidor de correo, pídele a Dirección que te ponga una temporal desde **Usuarios**.
- **Inicio** muestra "Por atender": lo que te toca a ti según tu rol. Cada tarjeta lleva a su pantalla.
- **En celular** el menú está en el botón de arriba a la izquierda. Las listas se ven como tarjetas; en computadora, como tablas con buscador.
- **Nada se borra de verdad.** Lo que se "elimina" deja de verse en las listas, pero queda guardado. Antes de quitar o eliminar algo, el sistema pregunta.
- **Lo que no ves no es un error:** cada rol ve solo sus módulos. Si necesitas algo que no aparece, lo decide Dirección.
- **Colores:** verde = terminado o al corriente; ámbar = pendiente; rojo = vencido o urgente; azul = en proceso; gris = borrador o cancelado.

## Quién ve qué

| Módulo | Dirección | Comercial | Administración | Coordinación | Técnico | Laboratorio |
|---|---|---|---|---|---|---|
| Tablero de Dirección | Sí | Sí, sin costos | Sí | No | No | No |
| Clientes | Edita | Edita | Consulta | Consulta | Consulta | Consulta |
| Oportunidades y cotizaciones | Edita | Edita | No | No | No | No |
| Contratos | Edita | Consulta | Edita | Consulta | Consulta | Consulta |
| Agenda y órdenes de servicio | Administra | Consulta | Consulta | Administra | Llena las suyas | Consulta |
| Campo (celular) | Sí | No | No | Sí | Sí | No |
| Flota | Edita | Consulta | Consulta | Consulta | Edita | Consulta |
| Inventario | Edita | Consulta | Edita | Consulta | Edita | Consulta |
| Documentos de acceso | Edita | Consulta | Edita | Consulta | Consulta | Consulta |
| Muestras e informes | Edita y valida | Consulta | Consulta | Consulta | Consulta | Edita y valida |
| Cargos por facturar | Edita | Consulta | Edita | No | No | No |
| Facturas, pagos y cobranza | Edita | Consulta | Edita | No | No | No |
| Costos | Edita | No | Edita | No | No | No |
| Precios e importes | Sí | Sí | Sí | No | No | No |
| Parámetros | Edita | Consulta | Consulta | No | No | No |
| Usuarios y bitácora | Sí | No | No | No | No | No |

El usuario compartido **Administración y coordinación** suma lo de las dos columnas.

## Dirección

Ve y puede hacer todo. Además de lo de los demás roles, es la única que:

- **Da de alta usuarios:** **Usuarios** → "Nuevo usuario" → nombre, correo, rol y contraseña temporal. Para quitar el acceso a alguien, se desactiva; no se borra. Nadie puede cambiar su propio rol ni desactivarse a sí mismo: lo hace otra persona de Dirección.
- **Da acceso al portal a un cliente:** **Clientes** → la cuenta → "Dar acceso".
- **Revisa quién cambió qué:** **Bitácora** → filtra por dónde y por fecha → clic en un renglón.
- **Crea el contrato desde una oportunidad ganada:** en la oportunidad, "Crear contrato". Copia las tarifas de la cotización aceptada.
- **Cambia los parámetros del negocio** (porcentaje y piso del cotizador, tasa de IVA, avisos) en **Parámetros**.
- **Consulta el tablero:** **Dirección** muestra ingresos y cobranza, clientes y plantas, costos y margen, ventas y operación. Los botones de 3, 6 y 12 meses cambian el periodo.

## Comercial

Lleva al prospecto hasta que se gana la venta.

1. **Clientes** → "Nueva cuenta". En su ficha, "Agregar planta" y "Agregar contacto" (el correo del contacto es obligatorio; el teléfono de oficina puede llevar extensión). La cuenta aparece como Prospecto hasta que tenga un contrato vigente.
2. En la planta, "Agregar equipo": identificador, aceite, filtro que le corresponde (de los filtros del inventario; para aceite emulsionado, el filtro con DST), volumen del reservorio y datos de instalación.
3. **Oportunidades** → "Nueva oportunidad". Llena siempre el **siguiente paso con fecha**: cuando esa fecha llega, aparece en tu Inicio.
4. Mueve la tarjeta de etapa arrastrándola (en celular, desde la ficha). Para Perdida o Descartada se pide el motivo.
5. En la oportunidad, "Nueva cotización" → "Agregar partida" → "Marcar como enviada" → "Ver PDF". Si el cliente pide cambios, "Crear versión nueva a partir de esta"; una cotización enviada ya no se edita.
6. Los **términos y condiciones** llegan ya escritos con la primera plantilla de Catálogos. En "Editar datos", el selector "Usar una plantilla…" cambia el texto por otra plantilla; después ajústalo a cada propuesta.
7. Cuando el cliente acepta: "Marcar como aceptada" y etapa Ganada. El contrato lo crea Dirección.

Consultas, sin editar: contratos, órdenes, laboratorio, facturas y cobranza de tus clientes, y el tablero de Dirección sin la parte de costos.

## Administración

Lleva contratos, facturación, cobranza y costos.

- **Razón social y crédito:** **Clientes** → la cuenta → "Agregar razón social" → debajo, "Capturar" las condiciones de crédito.
- **Contratos:** **Contratos** → el contrato → "Editar", "Agregar tarifa", "Agregar orden de compra". En "Documentos firmados", "Agregar documento" (contrato, convenio modificatorio o anexo) y después "Subir PDF": el PDF no se puede reemplazar; una versión nueva se registra como otro documento. Una renta que se agrega a medio contrato lleva "Aplica desde"; una que deja de cobrarse se cierra con "Aplica hasta", no se elimina.
- **Corte del mes** (a mes vencido):
  0. **Inicio** → "Cortes por facturar" (o Cargos por facturar → "Cortes"): los contratos cuyo corte ya llegó, con lo que toca cobrar a cada uno y sus condiciones. El día de corte y las condiciones se capturan al editar el contrato.
  1. **Cargos por facturar** → "Rentas del mes" → el botón "Generar … cargos de renta".
  2. **Facturas** → "Nueva factura" → cliente, razón social y los cargos → "Armar factura".
  3. La ficha dice qué falta. Complétalo con "Editar" y "Descripción y claves".
  4. Timbra la factura en tu sistema de facturación y regístrala aquí: "Registrar como emitida" con serie, folio y folio fiscal. Sube el XML y el PDF.
- **Pagos:** **Pagos** → "Registrar pago" → monto y a qué facturas se aplica. Puede ser parcial; lo que sobra queda por aplicar.
- **Cobranza:** **Cuentas por cobrar** muestra saldos y antigüedad por cliente.
- **Costos:** **Costos** → "Registrar costo". Indica si es de un Robox, de un cliente o general, y sube el comprobante desde su ficha.
- **Inventario:** entradas, salidas y ajustes por conteo. Un error se corrige con otro movimiento.
- **Documentos de acceso:** REPSE, IMSS y equipo de protección, con su vencimiento y archivo.

## Coordinación

Programa las visitas y vigila que se cierren.

- **Programar una visita:** **Órdenes de servicio** → "Nueva orden" → cliente → planta, contrato, equipo, Robox, técnico y fecha. El técnico propuesto es quien crea la orden: cámbialo.
- **Visitas recurrentes:** en la ficha del contrato se define cada cuánto. En **Agenda** aparecen las que ya tocan; "Programar" crea la orden y avanza la fecha.
- **Agenda** muestra las órdenes por día. En rojo, las atrasadas.
- **Acceso a planta:** cada orden muestra qué pide la planta y si los documentos de MOT y del técnico están vigentes.
- Puedes capturar o corregir cualquier orden desde **Campo**, igual que un técnico.

No ves precios, facturas ni costos.

## Técnico

Trabaja desde el celular, en **Campo**.

1. **Campo** → "Mis órdenes": las que tienes a tu nombre o como acompañante.
2. Toca la orden → "Iniciar orden" → "Capturar visita".
3. Llena lecturas inicial y posterior, actividades, fallas, partes usadas y notas. El sistema ya propone los datos del Robox y el volumen del reservorio.
4. Escribe el nombre y el cargo de quien recibe, y que firme en la pantalla. Firma tú también.
5. Espera a que diga **"Guardado en el sistema"** → "Volver a la orden" → "Cerrar orden". Cerrada, ya no cambia.

Lo que conviene saber:

- **Sin señal se puede capturar.** Dice "Sin señal. Está guardado en este teléfono" y se envía solo al recuperarla. No cierres la orden hasta ver "Guardado en el sistema".
- **Las fotos sí necesitan señal.**
- **Si dos personas capturan la misma orden**, la segunda ve "Otra persona guardó cambios en esta orden" y elige: "Ver lo del sistema" (descarta lo suyo) o "Guardar lo mío" (reemplaza lo del otro). Lo más simple: que capture una sola.
- Al cerrar una orden, las partes usadas salen solas del inventario y, si se cambió un filtro, queda registrado en el Robox.
- En **Flota** registras movimientos de almacén de cada Robox; en **Inventario**, entradas y ajustes.

No ves precios ni nada de facturación.

## Laboratorio

1. **Registrar la muestra:** desde la orden o la oportunidad, "Registrar muestra"; o en **Muestras** → "Nueva muestra". El ID se genera solo. Llena "Qué espera el cliente" si se sabe: es interno, no sale en el informe.
2. **Resultados:** "Capturar resultados". Escribe cada valor tal como sale del equipo: `0.583`, `<300`, `No detectado`, `18/16/13`. El sistema marca qué pasa y qué no, y la condición del aceite.
3. **Estado de la muestra:** cámbialo a mano en "Editar" (recibida, en análisis, concluida).
4. **Informe:** **Informes** → "Nuevo informe" → cliente y equipo. Incluye las muestras de ese equipo con su tabla de tendencias y gráficas.
5. En "Editar": **Observaciones** (lo que se encontró), **Interpretación** (qué significa y qué se recomienda) y, si aplica, recomendar el cambio de filtro.
6. "Validar informe": desde ahí queda fijo. Si hay que corregir, "Reabrir".
7. "Publicar en el portal": hasta entonces el cliente no lo ve.

Los límites de cada parámetro y qué pide cada nivel de análisis se ajustan en **Catálogos** → "Parámetros de laboratorio". No ves precios ni facturación.

## El cliente, en su portal

Entra con el correo que le dio MOT, en la misma dirección del sistema. Ve solo lo de su empresa:

- **Inicio:** último informe, saldo y última visita.
- **Laboratorio:** los informes que MOT publicó, con tendencias, gráficas y PDF.
- **Facturas y pagos:** sus facturas con saldo y vencimiento, su XML y PDF, y los pagos aplicados.
- **Órdenes de servicio:** sus visitas cerradas, con el reporte firmado en PDF.
- **Mi cuenta:** cambiar su contraseña.

No ve nada interno: ni notas, ni costos, ni datos de otros clientes.

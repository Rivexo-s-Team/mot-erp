# Qué hacer si algo falla

Para Rivexo. Pasos concretos para los problemas más probables, del más urgente al menos. La guía de uso por rol es `docs/GUIA_USUARIOS.md`.

## Dónde está cada cosa

| Pieza | Dónde | Para qué |
|---|---|---|
| Código | GitHub, `Rivexo-s-Team/mot-erp`, rama `main` | Lo que está publicado es lo último fusionado a `main`. |
| Sitio | Vercel, proyecto `mot-erp-e42q` | Publica solo cada vez que se fusiona a `main`. Guarda las versiones anteriores. |
| Base, usuarios y archivos | Supabase, proyecto `mot-dev` | Es producción: MOT trabaja ahí. |
| Pruebas | GitHub Actions, en cada PR | `verificar` (código) y `base-de-datos` (migraciones y RLS). |

No hay ambiente de prueba aparte ni monitoreo automático: hoy un fallo se detecta porque alguien de MOT avisa.

## Regla de oro al publicar

Un PR que lleva migración se publica en dos pasos, **seguidos**:

1. Fusionar el PR. Vercel publica el código nuevo en un par de minutos.
2. Aplicar la migración en `mot-dev`.

Entre el paso 1 y el 2, las pantallas que dependen de la migración marcan error. Por eso: fusionar y aplicar de inmediato, y si toca órdenes de servicio o la captura en campo, fuera de horario de visita.

## 1. El sitio no abre o marca error en todas las pantallas

1. Abre el sitio en una ventana de incógnito. Si ahí funciona, es la sesión de esa persona: que cierre sesión y vuelva a entrar.
2. Revisa en Vercel si la última publicación falló (aparece en rojo). Si falló, el sitio sigue con la versión anterior; el problema es otro.
3. Revisa el estado de Supabase (status.supabase.com) y que el proyecto `mot-dev` no esté en pausa.
4. Si empezó justo después de una publicación: regresa a la versión anterior (sección 3).

## 2. Una pantalla marca error después de publicar

Casi siempre es una migración sin aplicar.

1. Compara la última migración aplicada contra las del repositorio:
   ```sql
   select max(version) from supabase_migrations.schema_migrations;
   ```
   y la última carpeta en `supabase/migrations/`.
2. Si falta una: aplícala. Las migraciones van en orden y completas, nunca a medias.
3. Si no falta ninguna: revisa los registros de la función en Vercel (Logs) para ver el error exacto.

## 3. Regresar a la versión anterior del sitio

En Vercel → Deployments → la publicación anterior que funcionaba → "Promote to Production" (o "Instant Rollback"). Tarda segundos.

Cuidado: esto regresa el **código**, no la base. Si la versión nueva ya aplicó una migración, el código viejo suele seguir funcionando (las migraciones agregan columnas, no las quitan), pero revísalo. Una migración no se "deshace": si estuvo mal, se corrige con otra migración.

## 4. Alguien no puede entrar

1. ¿Correo y contraseña correctos? El mensaje es el mismo para los dos casos, a propósito.
2. "Tu usuario no está activo": Dirección lo reactiva en **Usuarios**.
3. Olvidó su contraseña: mientras no haya servidor de correo configurado en Supabase, Dirección le pone una temporal en **Usuarios** → el usuario → contraseña nueva. Para un usuario del portal, igual pero desde Supabase → Authentication, o dándolo de alta de nuevo.
4. Entra pero no ve un módulo: es su rol. Se cambia en **Usuarios**; lo decide Dirección.

## 5. Una captura en campo no llega al sistema

1. Que el técnico **no borre los datos del navegador ni cambie de teléfono**: lo capturado está guardado ahí.
2. Con señal, que abra la captura de esa orden: se envía sola. Debe decir "Guardado en el sistema".
3. Si dice "Otra persona guardó cambios en esta orden": dos teléfonos capturaron la misma. Que decida cuál queda con los dos botones.
4. Si marca un error en rojo, el mensaje dice qué dato corregir.
5. Si la orden ya está cerrada, no acepta cambios: es a propósito.

## 6. Se cambió o se quitó un dato por error

1. **Bitácora** (solo Dirección) → filtra por dónde y por fecha. Cada renglón muestra el valor anterior y el nuevo, quién y cuándo.
2. Corrige el dato a mano con el valor anterior.
3. Lo "eliminado" no se borró: tiene fecha en `deleted_at`. Se puede recuperar desde Supabase quitándole esa fecha, pero **pregunta antes a Alejandro**: es un cambio directo en datos de producción.
4. Lo que no se puede deshacer desde la pantalla: una orden cerrada, un informe validado (se reabre) y una factura emitida (se cancela con motivo).

## 7. Se perdió información o la base quedó mal

1. No sigas capturando: cada cambio nuevo complica la recuperación.
2. Supabase → Database → Backups. Revisa qué respaldos hay y de cuándo: depende del plan contratado, **confírmalo antes de necesitarlo**.
3. Restaurar un respaldo regresa **toda** la base a ese momento: se pierde lo capturado después. Es decisión de Alejandro con MOT, nunca de una sola persona.
4. Los archivos (fotos, PDF, XML) están en Storage y no se reemplazan ni se borran desde el sistema.

## 8. Sospecha de acceso indebido

1. Desactiva al usuario en **Usuarios** (o en Supabase → Authentication). Pierde sus permisos al instante.
2. Revisa en **Bitácora** qué cambió ese usuario.
3. Si pudo exponerse una llave: cámbiala en Supabase (API keys) y actualiza la variable en Vercel. Las llaves nunca van en el repositorio.
4. Avisa a MOT qué pasó y qué se revisó.

## Antes de cada entrega

- Pruebas en verde en el PR (`verificar` y `base-de-datos`).
- Si lleva migración: avisar a MOT y aplicar justo después de fusionar.
- Probar en el sitio la pantalla que cambió.
- Anotar en `docs/DISENO.md` la decisión y en `CLAUDE.md` el estado.

## Pendiente de configurar

Cosas que harían estos incidentes más raros o más fáciles de resolver, y que hoy no existen:

- Proteger `main` para que no se fusione sin pruebas en verde.
- Un ambiente de prueba separado de `mot-dev`.
- Un monitor que avise si el sitio deja de responder.
- Confirmar el plan de respaldos de Supabase y ensayar una restauración.
- Servidor de correo para recuperar contraseñas.
- Verificación en dos pasos para Dirección.

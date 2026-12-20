# Fiscal · CAE de laboratorio

F2-04A admite las 21 raíces de la fuente `9446c1c3c184efec3f81a401775b00cf56d79057` en el [registro](../registry/contracts.json). El [índice fiscal](index.json) identifica las de este dominio. El estado `active` exige además la CI completa de la revisión conjunta antes de cualquier consumo. El perfil sigue `pending_profile`, `sales_v3` continúa bloqueado y las altas productivas permanecen desactivadas. Los tres borradores anteriores siguen en `draft`. Contingencia corresponde a F2-18.

## Mapa de la operación

- Sales conserva el evento comercial original y la obligación por organización y operación. El [puerto privado](../sales/http/private/v1/cae-intention-v1.yaml) entrega la proyección mínima y revalida el paso antes del efecto. El [comando](commands/v1/fiscal.issue-cae.v1.schema.json) exige corroboración contra esa fuente.
- [Identity](../identity/http/private/v1/cae-authority-v1.yaml) verifica la autoridad y la captura del domicilio comercial. [Tax](../tax-compliance/http/private/v1/cae-issuer-v1.yaml) aporta perfil efectivo, domicilio fiscal e inicio del establecimiento. Los [perfiles de servicio](../identity/http/private/v15/identity-internal-auth-v15.yaml) aíslan direcciones y propósitos.
- Fiscal determina la elegibilidad y conserva la serie, los intentos y el [resultado terminal](commands/v1/fiscal.issue-cae.result.v1.schema.json). El [flujo asíncrono](events/v2/cae-flow-v2.asyncapi.yaml) separa el comando de los avisos. Sales coteja cada aviso con la [lectura privada](http/private/v1/cae-result-v1.yaml), también disponible ante pérdida del aviso. Un fallo de lectura no implica rechazo.
- La [fachada Gateway](http/public/v1/fiscal-v1.yaml) y el [puerto delegado](http/private/v1/fiscal-delegated-v1.yaml) exigen autorización vigente para configuración, custodia, documento, representación y copia. La [política](http/shared/v1/cae-policy-v1.json) fija presupuestos, huellas y transiciones. El [catálogo de dominio](http/shared/v1/fiscal-errors-v1.json) complementa las entradas transversales de v13 en el cierre HTTP.

## Verificación

Para la admisión ejecutar `node --test test/sales/cae-admission-v1.test.mjs`. Con la fuente en HEAD y la admisión aún local, `node scripts/fiscal/cae-admission-v1.mjs` verifica el candidato. Con la admisión confirmada, usar `--revision` y el SHA completo del checkout. La CI exige que coincida con `GITHUB_SHA`. El verificador coteja una vez el cierre conjunto de contratos y dependencias. La evidencia local queda separada de la publicación y la CI.

Desde la raíz de Contracts, con Node 24.21.0 y pnpm 12.4.2, instalar con `pnpm install --frozen-lockfile --ignore-scripts --prefer-offline`. Ejecutar `node --test test/sales/cae-v1.test.mjs` y `node scripts/fiscal/cae-check-v1.mjs .ci-artifacts/sales-v2-cae-local` con directorio de salida nuevo. El segundo genera vectores y comprueba tipos, AsyncAPI y Redocly. En el contenedor Sourcemeta 16.10.0, con la raíz montada en solo lectura, ejecutar `sh scripts/fiscal/validate-cae-v1.sh .ci-artifacts/sales-v2-cae-local`.

La [muestra sintética](fixtures/cae/v1/cases.json) fija para la prueba los bytes UTF-8 de `JSON.stringify(original)`. Producción debe conservar los bytes recibidos. El perfil separado `CAE_LAB` solo ejercita relaciones contractuales. La prueba no acredita ejecución, firma, SQL, custodia, impresión ni homologación. Aplican también referencias, arquitectura, registro, impacto y consumidores del propietario.

## F2-04E · Fuente de entrega A4

El registro admite los diez contratos de la [fuente de F2-04E](https://github.com/OpenComerix/contracts/commit/e530f9ca8f1ac1daa772f60a4690d2c6e33798fe). El consumo requiere verificar la CI completa del SHA final de la admisión. [Identity v16](../identity/http/private/v16/identity-internal-auth-v16.yaml) separa seis perfiles para [delegación, decisión y comprobación final](../identity/http/private/v1/fiscal-delivery-authority-v1.yaml) y [acceso privado](http/private/v1/fiscal-delivery-delegated-v1.yaml). La [fachada](http/public/v1/fiscal-delivery-v1.yaml) conserva separados el compromiso exclusivo por POST y el único acceso registrado por GET. La vista previa puede consumir la salida. Antes de solicitar una copia se requiere confirmar la reimpresión.

La [política](http/shared/v1/fiscal-delivery-policy-v1.json) y los [errores](http/shared/v1/fiscal-delivery-errors-v1.json) complementan el perfil de laboratorio. El [original y el manifiesto](http/shared/v1/fiscal-delivery-original-v1.schema.json) vinculan capturas, evidencia, resultado y ambos PDF mediante huellas independientes. Los [metadatos](http/shared/v1/fiscal-delivery-v1.schema.json) permiten cotejar la preparación completa. No hay entrega pública por URL.

Ejecutar `node --test test/sales/delivery-v1.test.mjs`, `node scripts/fiscal/delivery-check-v1.mjs .ci-artifacts/sales-v2-delivery-local` en una salida nueva y `sh scripts/fiscal/validate-delivery-v1.sh .ci-artifacts/sales-v2-delivery-local` en Sourcemeta 16.10.0 con montaje de solo lectura. Los [casos](fixtures/fiscal-delivery/v1/cases.json) sintéticos comprueban contratos. El contenido binario y la exclusión entre procesos requieren pruebas en los consumidores.

La comprobación conjunta usa `node scripts/fiscal/delivery-admission-v1.mjs` para el candidato local sobre la fuente, antes del commit de admisión. En CI se ejecuta una vez con `--revision "$GITHUB_SHA"` sobre el historial completo. La validación local acredita el contenido revisado sin acreditar publicación ni CI.

# Perfil tributario por organización

El [índice del dominio](index.json) distingue los contratos admitidos de las intenciones pendientes. La admisión de F2-01B se comprueba con el [verificador de entrega conjunta](../scripts/tax-compliance/profile-admission-v1.mjs). Antes de consumir los contratos se exige CI completa aprobada para el SHA y la referencia finales. Esta entrega no incorpora consumidores ni suscripciones y no habilita la emisión.

Desplegar lectores compatibles antes de productores. Ante incompatibilidad, detener las escrituras nuevas y preservar revisiones e idempotencia.

- [Gateway](http/public/v1/tax-profile-v1.yaml) y [Tax](http/private/v1/tax-profile-v1.yaml) comparten [tipos](http/shared/v1/tax-profile-v1.schema.json). La captura solo existe en el puerto privado de integración.
- La [política](http/shared/v1/tax-profile-policy-v1.json) define permisos, huella, vigencias, recuperación, clasificación y retención. Leer junto con [autoridad](../identity/http/private/v1/identity-tax-profile-authority-v1.yaml), [credenciales](../identity/http/private/v11/identity-internal-auth-v11.yaml) y [errores](../common/errors/v12/error-catalog-v12.json).
- [AsyncAPI](events/v1/tax-profile-v1.asyncapi.yaml) y [aviso](events/v1/tax.profile.changed.v1.schema.json) documentan el registro de una revisión. No prueban vigencia ni verificación del emisor.
- [Casos de Tax](fixtures/profile/v1/cases.json) y [pruebas de autoridad](../identity/fixtures/tax-profile/v1/cases.json) son sintéticos. Los JWT son ejemplos de forma sin firma válida.
- [Pruebas](../test/tax-compliance/profile-v1.test.mjs) y [herramientas](../scripts/tax-compliance/) comprueban grafo, compatibilidad, OpenAPI, AsyncAPI y JSON Schema. Las pruebas de contratos no acreditan autenticación real, persistencia ni entrega.

## Confirmación privada v2 de cortes futuros

La [admisión F2-01C](../scripts/tax-compliance/authority-admission-v2.mjs) fija las cuatro raíces en la fuente `ca8bde7f87e675cef88199c9139340c4c6f0b71c`. La [política complementaria](http/shared/v2/tax-profile-policy-v2.json) exige para programar o corregir el día civil más adelantado alcanzado por la organización. Una decisión v1 no habilita esas escrituras. Alta, lectura, recuperación y captura conservan sus contratos. El consumo requiere CI completa aprobada de la revisión final.

- [Identity](../identity/http/private/v2/identity-tax-profile-authority-v2.yaml) mantiene la delegación v1 y añade a la [decisión privada](../identity/http/shared/v2/identity-tax-profile-authority-v2.schema.json) solo la fecha protegida inclusive.
- [Vectores](../identity/fixtures/tax-profile/v2/cases.json), [pruebas](../test/tax-compliance/authority-v2.test.mjs), [preparación](../scripts/tax-compliance/prepare-authority-v2.mjs) y [Sourcemeta](../scripts/tax-compliance/validate-authority-v2.sh) verifican el contrato y su integración en CI. Los ejemplos sintéticos no prueban la reserva ni la serialización en PostgreSQL.

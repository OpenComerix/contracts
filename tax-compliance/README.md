# Perfil tributario por organización

Fuente candidata de F2-01B. Sin admisión, consumidores, suscripciones ni habilitación de emisión. La incorporación requiere verificación conjunta y CI completa. Desplegar lectores compatibles antes de productores. Ante incompatibilidad, detener las escrituras nuevas y preservar revisiones e idempotencia.

- [Gateway](http/public/v1/tax-profile-v1.yaml) y [Tax](http/private/v1/tax-profile-v1.yaml) comparten [tipos](http/shared/v1/tax-profile-v1.schema.json). La captura solo existe en el puerto privado de integración.
- La [política](http/shared/v1/tax-profile-policy-v1.json) define permisos, huella, vigencias, recuperación, clasificación y retención. Leer junto con [autoridad](../identity/http/private/v1/identity-tax-profile-authority-v1.yaml), [credenciales](../identity/http/private/v11/identity-internal-auth-v11.yaml) y [errores](../common/errors/v12/error-catalog-v12.json).
- [AsyncAPI](events/v1/tax-profile-v1.asyncapi.yaml) y [aviso](events/v1/tax.profile.changed.v1.schema.json) documentan el registro de una revisión. No prueban vigencia ni verificación del emisor.
- [Casos de Tax](fixtures/profile/v1/cases.json) y [pruebas de autoridad](../identity/fixtures/tax-profile/v1/cases.json) son sintéticos. Los JWT son ejemplos de forma sin firma válida.
- [Pruebas](../test/tax-compliance/profile-v1.test.mjs) y [herramientas](../scripts/tax-compliance/) comprueban grafo, compatibilidad, OpenAPI, AsyncAPI y JSON Schema. Las pruebas de contratos no acreditan autenticación real, persistencia ni entrega.

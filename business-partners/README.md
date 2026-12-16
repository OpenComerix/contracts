# Terceros y preparación del receptor

Fuente propuesta en F2-02A. Las raíces de [index.json](index.json) requieren admisión y CI completa antes del consumo. Cada capacidad tiene activación propia. La captura se limita a una integración privada de preparación. La venta, la emisión y las suscripciones productivas siguen pendientes.

- [HTTP público](http/public/v1/parties-v1.yaml) limita la PWA a búsqueda, selección, alta mínima y recuperación del alta. [HTTP privado](http/private/v1/parties-v1.yaml) separa consultas, escrituras, provisión, historial y captura.
- [Esquemas](http/shared/v1/parties-v1.schema.json) y [política](http/shared/v1/parties-policy-v1.json) definen identidad, estados, versiones, clasificación, autoridad, huellas, idempotencia y reanudación. La matriz conserva CFI y CFG mínimos y bloquea la traducción con pérdida a Sales v3.
- [Autoridad](../identity/http/private/v1/identity-parties-authority-v1.yaml), [pruebas de delegación](../identity/fixtures/parties/v1/cases.json), [perfiles internos](../identity/http/private/v12/identity-internal-auth-v12.yaml) y [errores](../common/errors/v13/error-catalog-v13.json) son de sus respectivos propietarios.
- [AsyncAPI](events/v1/parties-v1.asyncapi.yaml) y [aviso de revisión](events/v1/party.changed.v1.schema.json) usan el envelope v1. La historia permite verificar y reconstruir el aviso sin conservar el outbox.
- Los [casos sintéticos](fixtures/parties/v1/cases.json), [tests](../test/business-partners/) y [herramientas](../scripts/business-partners/) cubren el grafo, las reglas y la compatibilidad. La CI ejecuta Node, Redocly y la preparación en el grupo Identity/Catalog. Sourcemeta consume ese único artefacto. La integración real exige evidencia de los servicios.

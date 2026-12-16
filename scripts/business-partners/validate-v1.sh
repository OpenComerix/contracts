#!/bin/sh
set -eu
jsonschema metaschema business-partners/http/shared/v1/parties-v1.schema.json
jsonschema metaschema identity/http/shared/v1/identity-parties-authority-v1.schema.json
jsonschema metaschema business-partners/events/v1/party.changed.v1.schema.json
jsonschema metaschema common/errors/v13/error-catalog-v13.schema.json
jsonschema validate common/errors/v13/error-catalog-v13.schema.json common/errors/v13/error-catalog-v13.json
for suite in parties authority notice errors; do
  jsonschema metaschema "$1/$suite.schema.json"
  jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"
done

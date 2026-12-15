#!/bin/sh
set -eu
jsonschema metaschema tax-compliance/http/shared/v1/tax-profile-v1.schema.json
jsonschema metaschema identity/http/shared/v1/identity-tax-profile-authority-v1.schema.json
jsonschema metaschema tax-compliance/events/v1/tax.profile.changed.v1.schema.json
jsonschema metaschema common/errors/v12/error-catalog-v12.schema.json
jsonschema validate common/errors/v12/error-catalog-v12.schema.json common/errors/v12/error-catalog-v12.json
for suite in profile authority event errors; do
  jsonschema metaschema "$1/$suite.schema.json"
  jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"
done

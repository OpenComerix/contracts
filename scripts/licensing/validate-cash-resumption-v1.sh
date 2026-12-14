#!/bin/sh
set -eu
jsonschema metaschema identity/http/shared/v2/identity-pos-check-v2.schema.json
jsonschema metaschema identity/http/shared/v1/identity-cash-resumption-authority-v1.schema.json
for suite in body request decision command proof confirmation; do
  jsonschema metaschema "$1/$suite.schema.json"
  jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"
done

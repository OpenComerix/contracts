#!/bin/sh
set -eu
jsonschema metaschema identity/http/shared/v1/identity-pos-management-v1.schema.json
jsonschema metaschema licensing/http/shared/v1/licensing-pos-management-v1.schema.json
for suite in identity licensing; do
  jsonschema metaschema "$1/$suite.schema.json"
  jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"
done

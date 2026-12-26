#!/bin/sh
set -eu
jsonschema metaschema identity/http/shared/v4/cae-authority-v4.schema.json
for suite in CheckedRequest CheckedDecision LegacyRequest LegacyDecision; do
  jsonschema metaschema "$1/$suite.schema.json"
  jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"
done

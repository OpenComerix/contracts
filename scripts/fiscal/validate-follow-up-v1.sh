#!/bin/sh
set -eu
for schema in fiscal/http/shared/v4/fiscal-operations-v4.schema.json identity/http/shared/v5/cae-authority-v5.schema.json identity/http/shared/v19/electronic-workload-v19.schema.json identity/http/shared/v1/sale-follow-up-v1.schema.json sales/http/shared/v1/sale-follow-up-v1.schema.json; do
  jsonschema metaschema "$schema"
done
count=0
for suite in "$1"/*.tests.json; do
  schema="${suite%.tests.json}.schema.json"
  jsonschema metaschema "$schema"
  jsonschema test "$suite" --format-assertion --resolve "$schema"
  count=$((count+1))
done
test "$count" = 118

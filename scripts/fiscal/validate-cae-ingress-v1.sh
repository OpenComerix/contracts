#!/bin/sh
set -eu
for schema in fiscal/http/shared/v1/cae-ingress-v1.schema.json identity/http/shared/v20/electronic-workload-v20.schema.json; do
  jsonschema metaschema "$schema"
done
count=0
for suite in "$1"/*.tests.json; do
  schema="${suite%.tests.json}.schema.json"
  jsonschema metaschema "$schema"
  jsonschema test "$suite" --format-assertion --resolve "$schema"
  count=$((count+1))
done
test "$count" = 35

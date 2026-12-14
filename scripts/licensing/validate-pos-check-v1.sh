#!/bin/sh
set -eu
claims=identity/http/shared/v1/identity-pos-check-v1.schema.json
jsonschema metaschema "$claims"
jsonschema test licensing/fixtures/pos-check/v1/cases.json --format-assertion --resolve "$claims"

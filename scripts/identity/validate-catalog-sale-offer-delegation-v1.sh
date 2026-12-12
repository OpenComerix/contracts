#!/bin/sh
set -eu
dir=${1:?prepared delegation vectors required}
schema=identity/http/shared/v1/identity-catalog-sale-offer-delegation-v1.schema.json

jsonschema metaschema "$schema"
for suite in DelegationRequest WorkloadClaims; do
  jsonschema test "$dir/$suite.tests.json" --format-assertion --resolve "$schema" \
    --resolve identity/http/private/v1/identity-catalog-authority-v1.schema.json \
    --resolve catalog/http/shared/v1/catalog-common-v1.schema.json \
    --resolve catalog/http/shared/v1/catalog-entities-v1.schema.json \
    --resolve catalog/http/shared/v1/catalog-prices-v1.schema.json
done

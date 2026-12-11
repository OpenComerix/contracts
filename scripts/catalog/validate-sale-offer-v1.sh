#!/bin/sh
set -eu
dir=${1:?prepared sale offer vectors required}
request=catalog/http/shared/v2/catalog-sale-offer-request-v2.schema.json
response=catalog/http/shared/v2/catalog-sale-offer-v2.schema.json
authority=identity/http/shared/v2/identity-catalog-authority-v2.schema.json

jsonschema metaschema "$request" "$response" "$authority"
set -- --resolve "$request" --resolve "$response" --resolve "$authority" \
  --resolve identity/http/private/v1/identity-catalog-authority-v1.schema.json \
  --resolve catalog/http/shared/v1/catalog-common-v1.schema.json \
  --resolve catalog/http/shared/v1/catalog-entities-v1.schema.json \
  --resolve catalog/http/shared/v1/catalog-prices-v1.schema.json
for suite in request response DelegationRequest DelegationResponse DelegatedClaims AuthorizationRequest AuthorizationResponse; do
  jsonschema test "$dir/$suite.tests.json" --format-assertion "$@"
done

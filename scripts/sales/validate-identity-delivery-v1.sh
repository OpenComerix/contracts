#!/bin/sh
set -eu
dir=${1:?prepared fixture directory required}
identity=identity/http/shared/v5/identity-sales-continuation-authority-v5.schema.json
sales=sales/http/shared/v5/sales-finalization-stream-v5.schema.json
policy=identity/http/shared/v6/identity-workload-token-reuse-policy-v6.schema.json

jsonschema metaschema "$identity"
jsonschema metaschema "$sales"
jsonschema metaschema "$policy"
jsonschema test "$dir/policy.tests.json" --resolve "$policy" \
  --resolve identity/http/shared/v5/identity-workload-token-reuse-policy-v5.schema.json \
  --resolve identity/http/shared/v4/identity-workload-token-reuse-policy-v4.schema.json

validate_frames() {
  accepted=0
  rejected=0
  while IFS="$(printf '\t')" read -r expected schema fixture; do
    if output=$(jsonschema validate "$dir/$schema" "$dir/$fixture" --format-assertion \
        --resolve "$identity" --resolve "$sales" \
        --resolve identity/http/shared/v3/identity-sales-authority-v3.schema.json \
        --resolve identity/http/shared/v2/identity-sales-authority-v2.schema.json \
        --resolve identity/http/shared/v1/identity-sales-authority-v1.schema.json \
        --resolve identity/http/shared/v1/identity-sales-temporal-authority-v1.schema.json \
        --resolve identity/http/shared/v1/identity-branch-time-zone-v1.schema.json \
        --resolve sales/http/shared/v4/sales-finalize-types-v4.schema.json \
        --resolve sales/http/shared/v3/sales-types-v3.schema.json \
        --resolve sales/http/shared/v2/sales-types-v2.schema.json \
        --resolve catalog/http/shared/v1/catalog-common-v1.schema.json \
        --resolve catalog/http/shared/v1/catalog-entities-v1.schema.json \
        --resolve catalog/http/shared/v1/catalog-sale-capture-v1.schema.json 2>&1); then
      [ "$expected" = accept ] || { echo "IDENTITY_DELIVERY_INVALID_ACCEPTED:$fixture" >&2; exit 1; }
      accepted=$((accepted+1))
    else
      code=$?
      [ "$expected" = reject ] && [ "$code" -eq 2 ] && printf '%s' "$output" | grep -q 'Schema validation failure' || {
        printf 'IDENTITY_DELIVERY_UNEXPECTED_FAILURE:%s:%s\n%s\n' "$fixture" "$code" "$output" >&2
        exit 1
      }
      rejected=$((rejected+1))
    fi
  done < "$dir/$1-cases.tsv"
  [ "$accepted" -gt 0 ] && [ "$rejected" -gt 0 ]
  echo "IDENTITY_DELIVERY $1 accepted=$accepted rejected=$rejected"
}
validate_frames identity
validate_frames sales

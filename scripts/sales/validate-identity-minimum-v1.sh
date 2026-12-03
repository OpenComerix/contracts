#!/bin/sh
set -eu
dir=${1:?prepared fixture directory required}
entry=identity/http/shared/v4/identity-sales-entry-authority-v4.schema.json
previous=identity/http/shared/v3/identity-sales-authority-v3.schema.json
sales=sales/http/shared/v4/sales-finalize-types-v4.schema.json
reuse=identity/http/shared/v5/identity-workload-token-reuse-policy-v5.schema.json

jsonschema metaschema "$entry"
jsonschema metaschema "$reuse"
jsonschema test "$dir/policy.tests.json" --resolve "$reuse" \
  --resolve identity/http/shared/v4/identity-workload-token-reuse-policy-v4.schema.json

# Validate each bounded vector directly. Sourcemeta 16.10.0 can crash when test targets
# select external subschemas by fragment. The wrapper schemas preserve those references.
accepted=0
rejected=0
while IFS="$(printf '\t')" read -r expected schema fixture; do
  if output=$(jsonschema validate "$dir/$schema" "$dir/$fixture" --format-assertion \
    --resolve "$entry" --resolve "$previous" --resolve "$sales" \
    --resolve identity/http/shared/v2/identity-sales-authority-v2.schema.json \
    --resolve sales/http/shared/v3/sales-types-v3.schema.json \
    --resolve catalog/http/shared/v1/catalog-common-v1.schema.json \
    --resolve catalog/http/shared/v1/catalog-entities-v1.schema.json \
    --resolve catalog/http/shared/v1/catalog-sale-capture-v1.schema.json 2>&1); then
    [ "$expected" = accept ] || { echo "IDENTITY_MINIMUM_INVALID_ACCEPTED:$fixture" >&2; exit 1; }
    accepted=$((accepted+1))
  else
    code=$?
    [ "$expected" = reject ] && [ "$code" -eq 2 ] && printf '%s' "$output" | grep -q 'Schema validation failure' || {
      printf 'IDENTITY_MINIMUM_UNEXPECTED_FAILURE:%s:%s\n%s\n' "$fixture" "$code" "$output" >&2
      exit 1
    }
    rejected=$((rejected+1))
  fi
done < "$dir/cases.tsv"
[ "$accepted" -eq 7 ] && [ "$rejected" -eq 28 ]
echo "IDENTITY_MINIMUM SOURCEMETA accepted=$accepted rejected=$rejected"

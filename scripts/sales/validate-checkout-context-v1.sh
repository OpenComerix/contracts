#!/bin/sh
set -eu
dir=${1:?prepared fixture directory required}
accepted=0
rejected=0
while IFS="$(printf '\t')" read -r expected schema fixture; do
  if output=$(jsonschema validate "$dir/$schema" "$dir/$fixture" --format-assertion 2>&1); then
    [ "$expected" = accept ] || { echo "CHECKOUT_CONTEXT_INVALID_ACCEPTED:$fixture" >&2; exit 1; }
    accepted=$((accepted+1))
  else
    code=$?
    [ "$expected" = reject ] && [ "$code" -eq 2 ] && printf '%s' "$output" | grep -q 'Schema validation failure' || {
      printf 'CHECKOUT_CONTEXT_UNEXPECTED_FAILURE:%s:%s\n%s\n' "$fixture" "$code" "$output" >&2
      exit 1
    }
    rejected=$((rejected+1))
  fi
done < "$dir/cases.tsv"
[ "$accepted" -eq 20 ] && [ "$rejected" -eq 35 ]
echo "CHECKOUT_CONTEXT Sourcemeta: accepted=$accepted rejected=$rejected"

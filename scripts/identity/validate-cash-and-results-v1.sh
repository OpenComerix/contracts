#!/bin/sh
set -eu
dir=${1:?prepared cash and result vectors required}
check() {
  jsonschema metaschema "$1"
  jsonschema test "$dir/$2.tests.json" --format-assertion --resolve "$1"
}
check identity/http/shared/v1/identity-cash-workloads-v1.schema.json cash
check inventory/commands/v1/inventory.signed-sale-result.v1.schema.json inventory
check finance/commands/v1/finance.signed-sale-result.v1.schema.json finance

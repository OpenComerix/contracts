#!/bin/sh
set -eu
jsonschema metaschema identity/http/shared/v2/identity-tax-profile-authority-v2.schema.json
jsonschema metaschema "$1/authority-v2.schema.json"
jsonschema test "$1/authority-v2.tests.json" --format-assertion --resolve "$1/authority-v2.schema.json"

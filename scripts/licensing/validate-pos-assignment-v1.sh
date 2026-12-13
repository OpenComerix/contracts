#!/bin/sh
set -eu
for suffix in '' '.result'; do
  schema="licensing/commands/v1/licensing.pos-assignment${suffix}.v1.schema.json"
  jsonschema metaschema "$schema"
  if [ -z "$suffix" ]; then suite=command; else suite=result; fi
  jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$schema"
done

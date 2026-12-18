#!/bin/sh
set -eu
jsonschema metaschema catalog/http/shared/v1/manual-discount-policy-v1.schema.json
jsonschema metaschema catalog/http/shared/v1/manual-discount-capture-v1.schema.json
jsonschema metaschema catalog/events/v1/pricing.manual-discount-policy.changed.v1.schema.json
jsonschema metaschema catalog/events/v1/pricing.manual-discount-policy.changed.v1.consumer.schema.json
jsonschema metaschema identity/http/shared/v1/manual-discount-authority-v1.schema.json
jsonschema metaschema sales/http/shared/v1/manual-discount-approval-v1.schema.json
for suite in Producer Consumer Read Replace Request View DecisionView Decision Actors Binding Bound Observe Observation Before Bundle Delegate Delegated Check Authorized Proof Proven DelegationClaims CommitEvidence PendingBinding Commit Result; do
  jsonschema metaschema "$1/$suite.schema.json"
  jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"
done

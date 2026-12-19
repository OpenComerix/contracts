#!/bin/sh
set -eu
jsonschema metaschema sales/http/shared/v1/cae-intention-v1.schema.json
jsonschema metaschema tax-compliance/http/shared/v1/cae-issuer-v1.schema.json
jsonschema metaschema identity/http/shared/v1/cae-authority-v1.schema.json
jsonschema metaschema fiscal/commands/v1/fiscal.issue-cae.v1.schema.json
jsonschema metaschema fiscal/commands/v1/fiscal.issue-cae.result.v1.schema.json
jsonschema metaschema fiscal/events/v2/fiscal.document.authorized.v2.schema.json
jsonschema metaschema fiscal/events/v2/fiscal.document.rejected.v2.schema.json
jsonschema metaschema fiscal/events/v2/cae-flow-v2.consumer.schema.json
jsonschema metaschema fiscal/http/shared/v1/cae-state-v1.schema.json
jsonschema metaschema fiscal/http/shared/v1/fiscal-operations-v1.schema.json
for suite in Original Intention GetIntention CatalogPrice Capture Address Issuer Step Command Rejected Authorized Result Reader Recovery Copy Upload Import Change Settings DelegationRequest Delegation AuthorizationRequest Authorization MutationConflict Delegation401 Commit Error; do
  jsonschema metaschema "$1/$suite.schema.json"
  jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"
done

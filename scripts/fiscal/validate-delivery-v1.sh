#!/bin/sh
set -eu
jsonschema metaschema identity/http/shared/v1/fiscal-delivery-authority-v1.schema.json
jsonschema metaschema fiscal/http/shared/v1/fiscal-delivery-original-v1.schema.json
jsonschema metaschema fiscal/http/shared/v1/fiscal-delivery-v1.schema.json
for suite in Original Manifest OutputStatus Prepare Prepared DelegationRequest Delegation AuthorizationRequest Authorization ReleaseRequest Release CreateFiscalDeliveryDelegationToken CheckFiscalDeliveryAuthorizationToken CheckFiscalDeliveryReleaseToken GetFiscalOutputStatusToken PrepareFiscalDeliveryToken DownloadFiscalDeliveryToken Error Problem409Mutation Problem409 Delegation401; do
  jsonschema metaschema "$1/$suite.schema.json"
  jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"
done

#!/bin/sh
set -eu
jsonschema metaschema sales/http/shared/v7/sales-resolved-intention-v7.schema.json
jsonschema metaschema sales/http/shared/v7/sales-recovery-v7.schema.json
jsonschema metaschema sales/http/shared/v7/sales-resolved-snapshot-v7.schema.json
jsonschema metaschema sales/events/v5/sales.sale.completed.v5.schema.json
jsonschema metaschema sales/events/v5/sales.sale.completed.v5.consumer.schema.json
jsonschema metaschema identity/http/shared/v7/identity-resolved-sales-v7.schema.json
jsonschema metaschema tax-compliance/http/shared/v3/sale-issuer-v3.schema.json
jsonschema metaschema business-partners/http/shared/v3/sale-recipient-v3.schema.json
jsonschema metaschema sales/http/shared/v2/cae-intention-v2.schema.json
jsonschema metaschema tax-compliance/http/shared/v2/cae-issuer-v2.schema.json
jsonschema metaschema identity/http/shared/v2/cae-authority-v2.schema.json
jsonschema metaschema fiscal/commands/v2/fiscal.issue-cae.v2.schema.json
jsonschema metaschema fiscal/commands/v2/fiscal.issue-cae.result.v2.schema.json
jsonschema metaschema fiscal/events/v3/fiscal.document.authorized.v3.schema.json
jsonschema metaschema fiscal/events/v3/fiscal.document.rejected.v3.schema.json
jsonschema metaschema fiscal/events/v3/cae-flow-v3.consumer.schema.json
jsonschema metaschema fiscal/http/shared/v2/cae-state-v2.schema.json
jsonschema metaschema fiscal/http/shared/v2/fiscal-operations-v2.schema.json
jsonschema metaschema identity/http/shared/v2/fiscal-delivery-authority-v2.schema.json
jsonschema metaschema fiscal/http/shared/v2/fiscal-delivery-original-v2.schema.json
jsonschema metaschema fiscal/http/shared/v2/fiscal-delivery-v2.schema.json
for suite in CatalogCapture Snapshot Issuer IssuerRequest Recipient RecipientRequest CaeIssuer Address Capture Canonical Entry EntryResponse RecipientDecision Commit CommitFrame CommitResult Review Confirm Completed Reader OldReader Projection History PriorV2 PriorV3 PriorV4 PriorV5 Session Page HistoryDelegation Intention Command Result Authorized Rejected Wire Status Evidence Original Manifest UploadRequest Settings ImportStatus DelegationRequest Grant AuthorizationRequest Decision Prepared Release Released IssuerCaptureToken IssuerCheckToken RecipientCaptureToken RecipientCheckToken CaeIntentionToken CaeStepToken CaeResultToken FiscalDelegationToken FiscalCheckToken CaeAddressToken CaeBindingToken CaeTaxCheckToken CaeIssuerToken FiscalGetFiscalStatusToken FiscalGetFiscalDocumentToken FiscalGetFiscalRepresentationToken FiscalCreateFiscalCopyToken FiscalGetFiscalConfigurationToken FiscalPutFiscalConfigurationToken FiscalPrepareFiscalCertificateUploadToken FiscalCreateFiscalCertificateToken FiscalReplaceFiscalCertificateToken FiscalRevokeFiscalCertificateToken CreateFiscalDeliveryDelegationToken CheckFiscalDeliveryAuthorizationToken CheckFiscalDeliveryReleaseToken GetFiscalOutputStatusToken PrepareFiscalDeliveryToken DownloadFiscalDeliveryToken; do
  jsonschema metaschema "$1/$suite.schema.json"
  jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"
done

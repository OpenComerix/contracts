#!/bin/sh
set -eu
jsonschema metaschema sales/http/shared/v6/sales-resolved-intention-v6.schema.json
jsonschema metaschema sales/http/shared/v6/sales-recovery-v6.schema.json
jsonschema metaschema sales/http/shared/v6/sales-resolved-snapshot-v6.schema.json
jsonschema metaschema sales/events/v4/sales.sale.completed.v4.schema.json
jsonschema metaschema sales/events/v4/sales.sale.completed.v4.consumer.schema.json
jsonschema metaschema identity/http/shared/v6/identity-resolved-sales-v6.schema.json
jsonschema metaschema catalog/http/shared/v3/catalog-sale-capture-v3.schema.json
jsonschema metaschema tax-compliance/http/shared/v2/sale-issuer-v2.schema.json
jsonschema metaschema business-partners/http/shared/v2/sale-recipient-v2.schema.json
jsonschema metaschema catalog/http/shared/v3/catalog-sale-offer-v3.schema.json
for suite in Preview PublicRequest PrivateRequest Duplex Canonical Entry EntryResponse Commit Result Continuation Capture0 Capture1 Result0 Result1 Producer Reader Commercial Operation History HistoryAuthority Offer Catalog; do
  jsonschema metaschema "$1/$suite.schema.json"
  jsonschema test "$1/$suite.tests.json" --format-assertion --resolve "$1/$suite.schema.json"
done

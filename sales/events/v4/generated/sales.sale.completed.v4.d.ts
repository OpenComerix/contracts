/**
 * One restricted commercial completion only. Schema revision 1, resolved snapshot 2, no invoice, no new commands. Unknown or invalid data halts processing before checkpoint advancement.
 */
export type SalesSaleCompletedV4 = (OpenComerixDomainEventEnvelopeV1 & {
event_id?: string
organization_id?: string
branch_id: string
pos_id: string
causation_id: string
event_type?: "sales.sale.completed.v4"
schema_version?: 1
producer?: "sales-pos"
aggregate_type?: "sale"
aggregate_version?: 1
payload?: {
sale_id: string
organization_id: string
operation_id: string
process_id: string
sale_version: 1
commercial_number: {
series: string
number: string
numbering_policy_version: string
series_id: string
owning_domain: "sales-pos"
document_type: "retail_sale"
display_number: string
format_version: string
}
commercial_status: "completed"
context: {
organization_id: string
branch_id: string
pos_id: string
warehouse_id: string
location_id: string
cash_register_id: string
cash_shift_id: string
}
occurred_at: string
received_at: string
accepted_at: string
captured_at: string
completed_at: string
operating_date: ({
business_date: string
time_zone: string
date_policy_version: string
} & {
date_policy_version?: "sales-branch-local-day-v1"
[k: string]: unknown
})
capture_id: string
currency: "ARS"
tax_included: true
calculation_policy_version: "sales-resolved-ars-1"
/**
 * @minItems 1
 * @maxItems 100
 */
lines: [{
line_id: string
catalog: {
line_id: string
product_id: string
variant_id: string
presentation_id: string
product_version: number
presentation_version: number
variant_version_source: "product_version"
product_type: ("STOCKED_GOOD" | "NON_STOCK_GOOD" | "SERVICE")
product_status: "active"
presentation_status: "active"
description: string
base_unit: ("unit" | "kg" | "g" | "l" | "ml" | "m" | "cm" | "m2")
presentation_unit: ("unit" | "kg" | "g" | "l" | "ml" | "m" | "cm" | "m2")
conversion_factor: string
allows_fractions: boolean
minimum_quantity: string
quantity_increment: string
sku: string
barcode: (string | null)
price_id: string
price_list_id: string
price_version: number
price_list_version: number
unit_price: string
currency: "ARS"
tax_included: true
price_valid_from: string
price_valid_to: (string | null)
classification: {
code: string
version: number
country_code: "AR"
name: string
selectable: boolean
/**
 * @minItems 1
 * @maxItems 16
 */
components: [{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]
}
}
quantity: string
base_quantity: string
physical_presence_confirmed: boolean
gross_amount: string
discount_amount: string
charge_amount: "0.00"
commercial_total: string
discount_rule: ({
rule_id: string
version: number
eligible: boolean
floor_ars: string
maximum_ars: string
approval_required: boolean
/**
 * @minItems 1
 * @maxItems 64
 */
reason_codes: [string, ...(string)[]]
valid_from: string
valid_to: (string | null)
} | null)
document_eligible: boolean
line_discount: ({
value: ({
amount_ars: string
} | {
percentage: string
})
reason_code: string
approved: boolean
base: string
theoretical: string
amount: string
residue: string
} | null)
document_allocation: ({
weight: string
theoretical: string
assigned: string
residue: string
} | null)
}, ...({
line_id: string
catalog: {
line_id: string
product_id: string
variant_id: string
presentation_id: string
product_version: number
presentation_version: number
variant_version_source: "product_version"
product_type: ("STOCKED_GOOD" | "NON_STOCK_GOOD" | "SERVICE")
product_status: "active"
presentation_status: "active"
description: string
base_unit: ("unit" | "kg" | "g" | "l" | "ml" | "m" | "cm" | "m2")
presentation_unit: ("unit" | "kg" | "g" | "l" | "ml" | "m" | "cm" | "m2")
conversion_factor: string
allows_fractions: boolean
minimum_quantity: string
quantity_increment: string
sku: string
barcode: (string | null)
price_id: string
price_list_id: string
price_version: number
price_list_version: number
unit_price: string
currency: "ARS"
tax_included: true
price_valid_from: string
price_valid_to: (string | null)
classification: {
code: string
version: number
country_code: "AR"
name: string
selectable: boolean
/**
 * @minItems 1
 * @maxItems 16
 */
components: [{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]|[{
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}, {
tax_code: string
jurisdiction_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
rule_ref: {
code: string
version: number
}
}]
}
}
quantity: string
base_quantity: string
physical_presence_confirmed: boolean
gross_amount: string
discount_amount: string
charge_amount: "0.00"
commercial_total: string
discount_rule: ({
rule_id: string
version: number
eligible: boolean
floor_ars: string
maximum_ars: string
approval_required: boolean
/**
 * @minItems 1
 * @maxItems 64
 */
reason_codes: [string, ...(string)[]]
valid_from: string
valid_to: (string | null)
} | null)
document_eligible: boolean
line_discount: ({
value: ({
amount_ars: string
} | {
percentage: string
})
reason_code: string
approved: boolean
base: string
theoretical: string
amount: string
residue: string
} | null)
document_allocation: ({
weight: string
theoretical: string
assigned: string
residue: string
} | null)
})[]]
totals: {
gross: string
discount: string
charges: "0.00"
commercial_total: string
}
fiscal_context: {
context_status: "resolved"
tax_snapshot_schema_version: 2
fiscal_status: "pending"
issuer: {
capture: ({
/**
 * UUIDv7 estable de la operación, igual a Idempotency-Key en escrituras.
 */
operation_id: string
organization_id: string
branch: ({
/**
 * Sucursal autorizada para determinar la fecha civil, sin seleccionar emisor.
 */
branch_id: string
iana_zone: string
time_zone_version: string
} | {
branch_id: string
})
business_date: (string | null)
/**
 * Primer instante de recepción del servidor confiable, conservado en reentregas.
 */
first_received_at: string
/**
 * Regla de fecha operativa de Sales. No activa ventas.
 */
day_policy: "sales-branch-local-day-v1"
/**
 * Finalidad cerrada de la captura.
 */
purpose: "issuer_snapshot"
/**
 * Instante UTC de captura.
 */
captured_at: string
result: ({
state: "unavailable"
/**
 * Motivo restringido, sin secretos.
 */
reason: ("profile_absent" | "verification_required" | "jurisdiction_unverified" | "outside_validity" | "ambiguous_interval" | "zone_history_unavailable" | "representation_limit")
} | {
state: "resolved"
profile_id: string
revision_id: string
/**
 * Versión monotónica del agregado.
 */
version: number
/**
 * Primer día civil incluido.
 */
valid_from: string
/**
 * Día civil excluido o null si el intervalo sigue abierto.
 */
valid_to: (string | null)
source: "tax-compliance"
/**
 * Versión de procedencia de la fuente.
 */
source_version: string
/**
 * Razón social fiscal del emisor.
 */
legal_name: string
/**
 * CUIT declarado de once dígitos, control de dígito verificador en Tax.
 */
cuit: string
/**
 * Condición declarada frente al IVA.
 */
vat_condition: ("registered" | "monotax" | "exempt")
fiscal_address: ({
country: "AR"
province_code: string
locality: string
postal_code: string
street: string
} & {
[k: string]: unknown
})
/**
 * @minItems 1
 * @maxItems 128
 */
jurisdictions: [{
level: ("national" | "province" | "municipality")
code: string
authority: string
/**
 * Primer día civil incluido.
 */
valid_from: string
/**
 * Día civil excluido o null si el intervalo sigue abierto.
 */
valid_to: (string | null)
/**
 * Referencia opaca de procedencia, nunca un archivo ni una credencial.
 */
source_ref: string
}, ...({
level: ("national" | "province" | "municipality")
code: string
authority: string
/**
 * Primer día civil incluido.
 */
valid_from: string
/**
 * Día civil excluido o null si el intervalo sigue abierto.
 */
valid_to: (string | null)
/**
 * Referencia opaca de procedencia, nunca un archivo ni una credencial.
 */
source_ref: string
})[]]
/**
 * @minItems 0
 * @maxItems 128
 */
registrations: {
jurisdiction_code: string
tax_code: string
regime: ("local" | "multilateral" | "national" | "municipal")
/**
 * Primer día civil incluido.
 */
valid_from: string
/**
 * Día civil excluido o null si el intervalo sigue abierto.
 */
valid_to: (string | null)
/**
 * Referencia opaca de procedencia, nunca un archivo ni una credencial.
 */
source_ref: string
status: ({
kind: "registered"
number: string
} | {
kind: ("exempt" | "not_subject")
basis: string
})
}[]
/**
 * @minItems 1
 * @maxItems 128
 */
activities: [{
code: string
jurisdiction_code: string
/**
 * Primer día civil incluido.
 */
valid_from: string
/**
 * Día civil excluido o null si el intervalo sigue abierto.
 */
valid_to: (string | null)
/**
 * Referencia opaca de procedencia, nunca un archivo ni una credencial.
 */
source_ref: string
}, ...({
code: string
jurisdiction_code: string
/**
 * Primer día civil incluido.
 */
valid_from: string
/**
 * Día civil excluido o null si el intervalo sigue abierto.
 */
valid_to: (string | null)
/**
 * Referencia opaca de procedencia, nunca un archivo ni una credencial.
 */
source_ref: string
})[]]
/**
 * Resultado de comprobaciones del propietario, sin habilitar emisión.
 */
verification: "verified"
})
} & {
result?: {
state?: "resolved"
[k: string]: unknown
}
[k: string]: unknown
})
valid_from_utc: string
valid_to_utc: (string | null)
}
recipient: {
reference: {
party_id: string
version: number
role: "CUSTOMER"
}
sale: {
branch_id: string
pos_id: string
sale_id: string
operation_id: string
total_ars: string
profile_id: string
profile_version: number
rule_version: "AR-F2-01-v1"
deduction: boolean
other_identification_required: boolean
}
captured_at: string
recipient: ({
source: "business-partners"
revision_id: string
vat_condition: "CF"
case: "CF0"
party_type: "ANONYMOUS_FINAL_CONSUMER"
reason: "identification_not_required"
} | {
source: "business-partners"
revision_id: string
vat_condition: "CF"
party_type: ("NATURAL_PERSON" | "FOREIGN_ENTITY")
reason: ("threshold" | "voluntary" | "additional_requirement")
case: "CFI"
document: (({
kind: "DNI"
country: "AR"
number: string
} | {
kind: "CUIT"
country: "AR"
number: string
} | {
kind: "CUIL"
country: "AR"
number: string
} | {
kind: "CDI"
country: "AR"
number: string
} | {
kind: "PASSPORT"
country: string
number: string
} | {
kind: "FOREIGN_ID"
country: string
number: string
} | {
kind: "FOREIGN_CARD"
country: string
number: string
}) & {
kind?: ("DNI" | "CUIL" | "CDI" | "FOREIGN_ID" | "FOREIGN_CARD" | "PASSPORT")
[k: string]: unknown
})
provenance: ({
state: "declared"
source: "owner_declaration"
source_ref: string
recorded_at: string
} | {
state: "verified"
source: ("official_record" | "professional_review")
source_ref: string
recorded_at: string
valid_from: string
valid_to: (string | null)
})
legal_name?: string
commercial_address?: {
country: string
province_code: string
locality: string
postal_code: string
street: string
}
} | {
source: "business-partners"
revision_id: string
vat_condition: "CF"
party_type: ("NATURAL_PERSON" | "FOREIGN_ENTITY")
reason: "deduction"
case: "CFG"
document: (({
kind: "DNI"
country: "AR"
number: string
} | {
kind: "CUIT"
country: "AR"
number: string
} | {
kind: "CUIL"
country: "AR"
number: string
} | {
kind: "CDI"
country: "AR"
number: string
} | {
kind: "PASSPORT"
country: string
number: string
} | {
kind: "FOREIGN_ID"
country: string
number: string
} | {
kind: "FOREIGN_CARD"
country: string
number: string
}) & {
kind?: "CUIT"
[k: string]: unknown
})
provenance: ({
state: "declared"
source: "owner_declaration"
source_ref: string
recorded_at: string
} | {
state: "verified"
source: ("official_record" | "professional_review")
source_ref: string
recorded_at: string
valid_from: string
valid_to: (string | null)
})
legal_name?: string
commercial_address?: {
country: string
province_code: string
locality: string
postal_code: string
street: string
}
} | {
source: "business-partners"
revision_id: string
vat_condition: ("RI" | "MT" | "EX")
case: "TAXPAYER"
party_type: ("NATURAL_PERSON" | "LEGAL_ENTITY" | "FOREIGN_ENTITY")
reason: "tax_status"
document: (({
kind: "DNI"
country: "AR"
number: string
} | {
kind: "CUIT"
country: "AR"
number: string
} | {
kind: "CUIL"
country: "AR"
number: string
} | {
kind: "CDI"
country: "AR"
number: string
} | {
kind: "PASSPORT"
country: string
number: string
} | {
kind: "FOREIGN_ID"
country: string
number: string
} | {
kind: "FOREIGN_CARD"
country: string
number: string
}) & {
kind?: "CUIT"
[k: string]: unknown
})
legal_name: string
commercial_address: {
country: string
province_code: string
locality: string
postal_code: string
street: string
}
provenance: (({
state: "declared"
source: "owner_declaration"
source_ref: string
recorded_at: string
} | {
state: "verified"
source: ("official_record" | "professional_review")
source_ref: string
recorded_at: string
valid_from: string
valid_to: (string | null)
}) & {
state?: "verified"
[k: string]: unknown
})
})
}
requested_fiscal_date: string
operation_purpose: "retail_sale"
requested_document_profile: string
/**
 * @minItems 1
 * @maxItems 128
 */
jurisdictions: [{
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}, ...({
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
})[]]
/**
 * @minItems 1
 * @maxItems 64
 */
rules: [{
code: string
version: string
}, ...({
code: string
version: string
})[]]
/**
 * @minItems 1
 * @maxItems 100
 */
lines: [{
line_id: string
/**
 * @minItems 1
 * @maxItems 16
 */
components: [{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]
}, ...({
line_id: string
/**
 * @minItems 1
 * @maxItems 16
 */
components: [{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]|[{
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}, {
component_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
base: string
rate: string
amount: string
included: boolean
rule: {
code: string
version: string
}
reason: (string | null)
theoretical_amount: string
allocated_residue: string
allocated_base: string
base_residue: string
}]
})[]]
/**
 * @minItems 1
 * @maxItems 1600
 */
groups: [{
group_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
rate: string
base: string
amount: string
rule: {
code: string
version: string
}
/**
 * @minItems 1
 * @maxItems 100
 */
line_ids: [string, ...(string)[]]
allocated_base: string
base_residue: string
}, ...({
group_id: string
jurisdiction: {
country: "AR"
level: ("national" | "provincial" | "municipal")
code: string
}
tax_code: string
treatment: ("taxable" | "exempt" | "not_taxable")
concept_code: string
category: ("vat" | "other")
rate: string
base: string
amount: string
rule: {
code: string
version: string
}
/**
 * @minItems 1
 * @maxItems 100
 */
line_ids: [string, ...(string)[]]
allocated_base: string
base_residue: string
})[]]
totals: {
taxable_net: string
vat: string
not_taxable: string
exempt: string
other_taxes: string
total: string
}
exchange: {
currency: "ARS"
base_currency: "ARS"
rate: "1"
source: "same_currency"
captured_at: string
}
/**
 * @minItems 1
 * @maxItems 64
 */
decisions: [{
code: string
rule: {
code: string
version: string
}
}, ...({
code: string
rule: {
code: string
version: string
}
})[]]
}
stock: {
status: ("posted" | "not_required")
command_id: string
result_id: string
recorded_at: string
/**
 * @minItems 0
 * @maxItems 100
 */
movements: {
movement_id: string
movement_version: number
/**
 * @minItems 1
 * @maxItems 100
 */
line_ids: [string, ...(string)[]]
}[]
reconciliation_required: boolean
/**
 * @minItems 0
 * @maxItems 100
 */
reconciliations: {
reconciliation_id: string
occurrence_id: string
code: "inventory_stock_difference_recorded"
severity: "action_required"
}[]
}
payment: {
status: "paid"
command_id: string
result_id: string
payment_id: string
movement_id: string
payment_version: 1
shift_version: number
recorded_at: string
method: "cash"
currency: "ARS"
applied: string
received: string
change: string
}
provenance: {
catalog: "catalog-pricing.captureSaleCatalog.v3"
context: "backend_validated"
calculation: "sales-pos"
snapshot: "immutable_at_acceptance"
}
branch_time_zone_version: number
document_rule: ({
rule_id: string
version: number
eligible: boolean
floor_ars: string
maximum_ars: string
approval_required: boolean
/**
 * @minItems 1
 * @maxItems 64
 */
reason_codes: [string, ...(string)[]]
valid_from: string
valid_to: (string | null)
} | null)
document_discount: ({
value: ({
amount_ars: string
} | {
percentage: string
})
reason_code: string
approved: boolean
base: string
theoretical: string
amount: string
residue: string
} | null)
/**
 * Catalog SHA-256 of RFC 8785 {lines,conditions,document} in request line order. Preserve the exact private bundle at acceptance. Not authority.
 */
pricing_bundle_version: string
}
[k: string]: unknown
})

export interface OpenComerixDomainEventEnvelopeV1 {
event_id: string
event_type: string
schema_version: number
occurred_at: string
producer: string
organization_id: string
branch_id?: (string | null)
pos_id?: (string | null)
aggregate_type: string
aggregate_id: string
aggregate_version: number
correlation_id: string
causation_id?: (string | null)
payload: {
[k: string]: unknown
}
}

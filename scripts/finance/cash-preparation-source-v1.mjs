export const operation = 'getCashPreparation';
export const route = '/finance/cash-registers/{cash_register_id}/preparation';
export const publicApi = 'finance/http/public/v1/finance-cash-preparation-v1.yaml';
export const privateApi = 'finance/http/private/v1/finance-cash-preparation-v1.yaml';
export const types = 'finance/http/shared/v1/finance-cash-preparation-v1.schema.json';
export const policy = 'finance/http/shared/v1/finance-cash-preparation-policy-v1.json';
export const fixtures = 'finance/fixtures/cash-preparation/v1/cases.json';
export const validation = 'finance/fixtures/cash-preparation/v1/validation.json';
export const authorityApi = 'identity/http/private/v1/identity-cash-preparation-authority-v1.yaml';
export const authorityTypes = 'identity/http/shared/v1/identity-cash-preparation-authority-v1.schema.json';
export const authorityOperations = ['createFinanceCashPreparationDelegation', 'checkFinanceCashPreparationAuthorization'];

const financeReadDependencies = [
  'finance/http/shared/v1/finance-open-shift-v1.schema.json',
  'finance/http/shared/v1/finance-types-v1.schema.json',
];
const authorityDependencies = ['identity/http/shared/v1/identity-finance-operational-authority-v1.schema.json'];
export const mappingPaths = {
  [publicApi]: financeReadDependencies,
  [privateApi]: financeReadDependencies,
  [types]: financeReadDependencies,
  [authorityApi]: authorityDependencies,
  [authorityTypes]: authorityDependencies,
};

export const planned = [
  ['finance.cash-preparation.http-public.v1', publicApi, '1.0.0', [operation]],
  ['finance.cash-preparation.http-private.v1', privateApi, '1.0.0', [operation]],
  ['finance.cash-preparation.types.v1', types, 'v1', []],
  ['finance.cash-preparation.policy.v1', policy, 'v1', []],
  ['finance.cash-preparation.fixtures.v1', fixtures, 'v1', []],
  ['finance.cash-preparation.validation.v1', validation, 'v1', []],
  ['identity.cash-preparation-authority.http-private.v1', authorityApi, '1.0.0', authorityOperations],
  ['identity.cash-preparation-authority.types.v1', authorityTypes, 'v1', []],
].map(([id, path, version, operations]) => {
  const domain = path.split('/')[0];
  return {
    id, domain, owner: domain === 'finance' ? 'finance' : 'identity-tenancy', path, version, operations,
    materializeIn: 'F1-OPT-04', status: 'planned', constraint: 'Joint delivery source. Admission and full CI precede consumption.',
  };
});

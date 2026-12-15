import { financeApi as api, checked, validMoney } from './finance';
import { requireId, requireMoney } from './finance';
export interface BankProductDto {
  bankProductId: number;
  productName: string;
  interestRate: number;
  durationDays: number;
  description: string;
}
export interface BankProductDetailDto extends BankProductDto {
  minDeposit: number;
  maxDeposit: number;
}
export interface BankAccount {
  bankAccountId: number;
  bankProductId: number;
  bankProductName: string;
  startMoney: number;
  expectedInterest: number;
  endDate: string;
  status: 'ACTIVE' | 'COMPLETED';
}
export interface BankAccountDetail extends BankAccount {
  memberId: number;
  startDate: string;
}
export interface BankSubscription extends BankAccountDetail {
  money: number;
}
export const bankApi = {
  products: (signal?: AbortSignal) =>
    checked(
      api.get<{ bankProducts: BankProductDto[]; totalCount: number }>('/api/banks/products', {
        signal,
      }),
      (d) =>
        Array.isArray(d.bankProducts) &&
        d.bankProducts.every(
          (p) =>
            Number.isSafeInteger(p.bankProductId) &&
            typeof p.productName === 'string' &&
            Number.isFinite(p.interestRate) &&
            p.interestRate >= 0 &&
            p.durationDays > 0,
        ),
    ),
  product: (id: number, signal?: AbortSignal) =>
    checked(
      api.get<BankProductDetailDto>(`/api/banks/products/${requireId(id)}`, { signal }),
      (d) =>
        validMoney(d.minDeposit) &&
        validMoney(d.maxDeposit) &&
        d.minDeposit <= d.maxDeposit &&
        Number.isFinite(d.interestRate) &&
        d.interestRate >= 0 &&
        d.durationDays > 0,
    ),
  accounts: (signal?: AbortSignal) =>
    checked(
      api.get<{ bankAccounts: BankAccount[]; totalCount: number }>('/api/banks/accounts/me', {
        signal,
      }),
      (d) => Array.isArray(d.bankAccounts) && d.bankAccounts.every(validAccount),
    ),
  account: (id: number, signal?: AbortSignal) =>
    checked(
      api.get<BankAccountDetail>(`/api/banks/accounts/${requireId(id)}`, { signal }),
      validAccount,
    ),
  subscribe: (id: number, deposit: number) =>
    checked(
      api.post<BankSubscription>(`/api/banks/products/${requireId(id)}/subscribe`, {
        deposit: requireMoney(deposit),
      }),
      (d) => validAccount(d) && validMoney(d.money) && Number.isSafeInteger(d.memberId),
    ),
};

function validAccount(d: BankAccount): boolean {
  return (
    Number.isSafeInteger(d.bankAccountId) &&
    d.bankAccountId > 0 &&
    typeof d.bankProductName === 'string' &&
    validMoney(d.startMoney) &&
    validMoney(d.expectedInterest) &&
    ['ACTIVE', 'COMPLETED'].includes(d.status) &&
    typeof d.endDate === 'string'
  );
}

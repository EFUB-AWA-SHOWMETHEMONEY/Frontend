import { api } from './client';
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
    api.get<{ bankProducts: BankProductDto[]; totalCount: number }>('/api/banks/products', {
      signal,
    }),
  product: (id: number, signal?: AbortSignal) =>
    api.get<BankProductDetailDto>(`/api/banks/products/${requireId(id)}`, { signal }),
  accounts: (signal?: AbortSignal) =>
    api.get<{ bankAccounts: BankAccount[]; totalCount: number }>('/api/banks/accounts/me', {
      signal,
    }),
  account: (id: number, signal?: AbortSignal) =>
    api.get<BankAccountDetail>(`/api/banks/accounts/${requireId(id)}`, { signal }),
  subscribe: (id: number, deposit: number) =>
    api.post<BankSubscription>(`/api/banks/products/${requireId(id)}/subscribe`, {
      deposit: requireMoney(deposit),
    }),
};

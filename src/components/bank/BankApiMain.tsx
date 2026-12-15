'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { bankApi } from '@/api/bank';
import { financeError } from '@/api/finance';
import { useMyMoney } from '@/hooks/useMyMoney';
import { useFinanceMutation } from '@/hooks/useFinanceMutation';
import { activeSavings, bankProductView } from '@/utils/bankApi';
import { BankView } from './BankMain';
import BankAccounts from './BankAccounts';
export default function BankApiMain() {
  const client = useQueryClient(),
    money = useMyMoney(),
    mutation = useFinanceMutation();
  const [detailError, setDetailError] = useState('');
  const products = useQuery({
    queryKey: ['bank', 'products'],
    queryFn: ({ signal }) => bankApi.products(signal),
    staleTime: 60000,
  });
  const accounts = useQuery({
    queryKey: ['bank', 'accounts'],
    queryFn: ({ signal }) => bankApi.accounts(signal),
    refetchInterval: 30000,
  });
  const error =
    mutation.error ||
    detailError ||
    (products.error
      ? financeError(products.error)
      : accounts.error
        ? financeError(accounts.error)
        : money.error
          ? financeError(money.error)
          : '');
  return (
    <BankView
      remote={{
        groups: [
          {
            id: 'deposit',
            title: '예금 상품 목록',
            products: (products.data?.bankProducts ?? []).map(bankProductView),
          },
        ],
        balance: money.data?.money ?? 0,
        savings: accounts.data ? activeSavings(accounts.data.bankAccounts) : null,
        ready: products.isSuccess && money.isSuccess,
        pending: mutation.pending || !money.isSuccess,
        error,
        loadProduct: async (id) => {
          try {
            setDetailError('');
            return bankProductView(
              await client.fetchQuery({
                queryKey: ['bank', 'product', id],
                queryFn: ({ signal }) => bankApi.product(Number(id), signal),
              }),
            );
          } catch (cause) {
            setDetailError(financeError(cause));
            return null;
          }
        },
        subscribe: async (id, amount) => {
          const result = await mutation.run(() => bankApi.subscribe(Number(id), amount));
          return result?.bankProductName ?? null;
        },
        extra: (
          <>
            <BankAccounts
              accounts={accounts.data?.bankAccounts ?? []}
              loading={accounts.isPending}
              error={accounts.error ? financeError(accounts.error) : ''}
            />
            {(products.isPending || error) && (
              <p role="status" className="absolute top-[240px] left-[130px] text-xl text-red-dark">
                {error || '불러오는 중…'}
                {error && (
                  <button
                    onClick={() => {
                      void products.refetch();
                      void accounts.refetch();
                      void money.refetch();
                    }}
                  >
                    {' '}
                    다시 조회
                  </button>
                )}
              </p>
            )}
          </>
        ),
      }}
    />
  );
}

'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { bankApi, type BankAccount } from '@/api/bank';
import { financeError, serverTime } from '@/api/finance';
import Modal from '@/components/common/Modal';
import Button from '@/components/common/Button';
export default function BankAccounts({
  accounts,
  loading,
  error,
}: {
  accounts: BankAccount[];
  loading: boolean;
  error: string;
}) {
  const [open, setOpen] = useState(false),
    [selected, setSelected] = useState<number | null>(null);
  const detail = useQuery({
    queryKey: ['bank', 'account', selected],
    queryFn: ({ signal }) => bankApi.account(selected!, signal),
    enabled: open && selected !== null,
  });
  const format = (date: string) =>
    new Date(serverTime(date)).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' });
  return (
    <>
      <Button
        variant="bank"
        className="absolute top-[975px] right-[70px]"
        onClick={() => setOpen(true)}
      >
        내 계좌
      </Button>
      <Modal isOpen={open} onClose={() => setOpen(false)} title="내 계좌">
        <div className="space-y-4 overflow-y-auto">
          {loading ? (
            '불러오는 중…'
          ) : error ? (
            <p role="alert">{error}</p>
          ) : accounts.length === 0 ? (
            '가입한 계좌가 없어요.'
          ) : (
            accounts.map((a) => (
              <button
                key={a.bankAccountId}
                onClick={() => setSelected(a.bankAccountId)}
                className="block w-full rounded-xl border-2 border-brown-muted bg-cream p-4 text-left"
              >
                <strong>{a.bankProductName}</strong> · {a.status === 'ACTIVE' ? '진행 중' : '종료'}
                <p>
                  원금 {a.startMoney.toLocaleString('ko-KR')} · 이자{' '}
                  {a.expectedInterest.toLocaleString('ko-KR')}
                </p>
                <p>만기 {format(a.endDate)}</p>
              </button>
            ))
          )}
          {selected !== null && (
            <section className="rounded-xl bg-ivory p-4" aria-label="계좌 상세">
              {detail.isPending ? (
                '계좌 상세 불러오는 중…'
              ) : detail.error ? (
                <p role="alert">
                  {financeError(detail.error)}{' '}
                  <button onClick={() => void detail.refetch()}>다시 조회</button>
                </p>
              ) : (
                detail.data && (
                  <>
                    <h3>{detail.data.bankProductName}</h3>
                    <p>가입 {format(detail.data.startDate)}</p>
                    <p>만기 {format(detail.data.endDate)}</p>
                    <p>
                      원금 {detail.data.startMoney.toLocaleString('ko-KR')} / 이자{' '}
                      {detail.data.expectedInterest.toLocaleString('ko-KR')}
                    </p>
                    <p>{detail.data.status === 'ACTIVE' ? '진행 중' : '종료'}</p>
                  </>
                )
              )}
            </section>
          )}
        </div>
      </Modal>
    </>
  );
}

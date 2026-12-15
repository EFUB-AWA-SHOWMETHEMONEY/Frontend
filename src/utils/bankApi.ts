import type { BankProductDto, BankProductDetailDto, BankAccount } from '../api/bank';
import { requireMoney } from '../api/finance';
import type { BankProduct } from '../constants/bank';
/** Decimal arithmetic avoids floating point truncation at integer boundaries. */
export function depositInterest(amount: number, rate: number): number {
  requireMoney(amount);
  const text = String(rate);
  if (!/^\d+(?:\.\d+)?$/.test(text)) throw new Error('이자율을 확인할 수 없어요.');
  const [whole, fraction = ''] = text.split('.');
  const result =
    (BigInt(amount) * BigInt(whole + fraction)) /
    (BigInt(100) * BigInt(10) ** BigInt(fraction.length));
  return requireMoney(Number(result));
}
export function activeSavings(accounts: BankAccount[]): number {
  return requireMoney(
    accounts
      .filter((a) => a.status === 'ACTIVE')
      .reduce((sum, a) => sum + requireMoney(a.startMoney), 0),
  );
}
export function bankProductView(dto: BankProductDto | BankProductDetailDto): BankProduct {
  const detail = 'minDeposit' in dto ? dto : null;
  return {
    id: String(dto.bankProductId),
    name: dto.productName,
    description: dto.description,
    kind: 'deposit',
    annualRate: null,
    minimumAmount: detail?.minDeposit ?? null,
    termMonths: null,
    serverTerms: detail
      ? {
          durationDays: detail.durationDays,
          maxDeposit: detail.maxDeposit,
          interestRate: detail.interestRate,
        }
      : undefined,
    details: {
      guide: dto.description,
      interest: `${dto.durationDays}일 전체 기간 ${dto.interestRate}% (소수점 이하 버림)`,
      conditions: detail
        ? `${detail.minDeposit.toLocaleString('ko-KR')} ~ ${detail.maxDeposit.toLocaleString('ko-KR')}코인`
        : null,
      notes: '만기 지급과 계좌 종료는 서버 처리 결과를 따릅니다.',
    },
  };
}

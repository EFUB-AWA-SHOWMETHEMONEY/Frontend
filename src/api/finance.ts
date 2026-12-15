import type { QueryClient } from '@tanstack/react-query';
import type { AxiosRequestConfig } from 'axios';
import { api, ApiError } from './client';

/** Local demo stores are never a fallback for failed server requests. */
export const financeMock =
  process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_FINANCE_MODE === 'mock';
export function validMoney(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
export function requireMoney(value: unknown): number {
  if (!validMoney(value)) throw new Error('서버 금액 응답을 확인할 수 없어요.');
  return value;
}
export function requireId(value: number): number {
  if (!Number.isSafeInteger(value) || value <= 0) throw new Error('잘못된 식별자예요.');
  return value;
}
export function financeError(error: unknown): string {
  if (error instanceof ApiError && (error.status === 0 || error.status >= 500))
    return '처리 결과를 확인할 수 없어요. 잔액과 내역을 새로 조회한 뒤 다시 시도해 주세요.';
  return error instanceof Error ? error.message : '요청에 실패했어요.';
}
export async function refreshFinance(client: QueryClient) {
  await Promise.all([
    client.invalidateQueries({ queryKey: ['members', 'me'] }),
    client.invalidateQueries({ queryKey: ['inventory'] }),
    client.invalidateQueries({ queryKey: ['bank'] }),
    client.invalidateQueries({ queryKey: ['auction'] }),
    // Server creates AUCTION/DEPOSIT notifications on settlement; keep the header badge in sync.
    client.invalidateQueries({ queryKey: ['notifications'] }),
  ]);
}
/** Backend LocalDateTime is KST, not the browser's local timezone. */
export function serverTime(value: string): number {
  return Date.parse(/[zZ]|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}+09:00`);
}
export function koreanDateTime(date: Date): string {
  return new Date(date.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 19);
}

// Scope timeouts to these features; transport errors are never retried here.
export const financeApi = {
  get: <T>(url: string, config?: AxiosRequestConfig) =>
    api.get<T>(url, { timeout: 15000, ...config }),
  post: <T>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
    api.post<T>(url, data, { timeout: 15000, ...config }),
};
export async function checked<T>(request: Promise<T>, valid: (data: T) => boolean): Promise<T> {
  const data = await request;
  try {
    if (valid(data)) return data;
  } catch {
    /* malformed fields are an API error, never a successful transaction */
  }
  throw new ApiError(
    502,
    'INVALID_RESPONSE',
    '서버 응답을 확인할 수 없어요. 잔액과 내역을 다시 조회해주세요.',
  );
}

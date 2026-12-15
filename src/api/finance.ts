import type { QueryClient } from '@tanstack/react-query';
import { ApiError } from './client';

/** Local demo stores are never a fallback for failed server requests. */
export const financeMock = process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_FINANCE_MODE === 'mock';
export function validMoney(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
export function requireMoney(value: unknown): number {
  if (!validMoney(value)) throw new Error('?? ?? ??? ??? ? ???.');
  return value;
}
export function requireId(value: number): number {
  if (!Number.isSafeInteger(value) || value <= 0) throw new Error('??? ?????.');
  return value;
}
export function financeError(error: unknown): string {
  if (error instanceof ApiError && (error.status === 0 || error.status >= 500))
    return '?? ??? ??? ? ???. ??? ??? ?? ??? ? ?? ??? ???.';
  return error instanceof Error ? error.message : '??? ?????.';
}
export async function refreshFinance(client: QueryClient) {
  await Promise.all([
    client.invalidateQueries({ queryKey: ['members', 'me'] }),
    client.invalidateQueries({ queryKey: ['inventory'] }),
    client.invalidateQueries({ queryKey: ['bank'] }),
    client.invalidateQueries({ queryKey: ['auction'] }),
  ]);
}
/** Backend LocalDateTime is KST, not the browser's local timezone. */
export function serverTime(value: string): number {
  return Date.parse(/[zZ]|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}+09:00`);
}
export function koreanDateTime(date: Date): string {
  return new Date(date.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 19);
}

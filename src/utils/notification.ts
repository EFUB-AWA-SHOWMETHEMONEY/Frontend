const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const toServerIso = (value: string) =>
  /[zZ]|[+-]\d{2}:?\d{2}$/.test(value) ? value : `${value}+09:00`;

export const parseServerTime = (value: string) => new Date(toServerIso(value)).getTime();

export function formatRelativeTime(value: string, now = Date.now()) {
  const elapsed = Math.max(0, now - parseServerTime(value));
  if (elapsed < MINUTE) return '방금';
  if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)}분 전`;
  if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)}시간 전`;
  return `${Math.floor(elapsed / DAY)}일 전`;
}

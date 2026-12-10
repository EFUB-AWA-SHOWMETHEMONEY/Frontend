const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

// 'YYYY-MM-DDTHH:mm:ss' (KST)
export function toKstDateTime(time: number) {
  return new Date(time + KST_OFFSET_MS).toISOString().slice(0, 19);
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export function isInt(value: unknown): value is number {
  return Number.isInteger(value);
}

export function isText(value: unknown): value is string {
  return typeof value === 'string' && value !== '';
}

export function parseJsonObject(body: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

/** Contract boundary: unknown payloads must never determine settlement. */
export interface AuctionEvent {
  type: string;
  auctionId: number;
  ts: number;
  [key: string]: unknown;
}
export function parseAuctionEvent(body: string, auctionId: number): AuctionEvent | null {
  try {
    const e = JSON.parse(body) as AuctionEvent;
    return e &&
      (e.auctionId === undefined || e.auctionId === auctionId) &&
      typeof e.type === 'string' &&
      typeof e.ts === 'number' &&
      Number.isFinite(e.ts)
      ? { ...e, auctionId }
      : null;
  } catch {
    return null;
  }
}

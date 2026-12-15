import { financeApi as api, checked, validMoney } from './finance';
import { requireId, requireMoney } from './finance';
import type { AuctionType } from '@/types/auction';
export interface AuctionListing {
  auctionId: number;
  type: AuctionType;
  status: 'READY' | 'OPEN';
  startPrice: number;
  readyStartTime: string;
  entryDeadline: string | null;
  itemInfo: { inventoryId: number; itemName: string; imageUrl: string | null };
  auctionOwner: { memberId: number | null; nickname: string };
}
export interface AuctionJoin {
  auctionId: number;
  type: AuctionType;
  status: 'READY' | 'OPEN';
  startPrice: number;
  currentPrice: number | null;
  currentParticipants: number;
  maxParticipants: number;
  readyStartTime: string;
  entryDeadline: string | null;
  commitDeadline: string | null;
  revealDeadline: string | null;
}
export interface AuctionParticipant {
  memberId: number;
  nickname: string;
  equippedItem: { itemId: number; itemImageUrl: string | null } | null;
}
export interface AuctionSnapshot {
  snapshotAt: number;
  auctionId: number;
  auctionItem: {
    itemId: number;
    itemImageUrl: string | null;
    startPrice: number;
    currentPrice: number | null;
  };
  participantCount: number;
  participants: AuctionParticipant[];
}
export interface HighestBid {
  auctionId: number;
  currentPrice: number;
  highestBidderId: number | null;
  highestBidderNickname: string | null;
  bidCount: number;
  lastBidAt: string | null;
  commitDeadline: string | null;
}
export interface BidAccepted {
  bidId: number;
  auctionId: number;
  bidderId: number;
  amount: number;
  currentPrice: number;
  commitDeadline: string;
}
export interface CommitAccepted {
  bidId: number;
  auctionId: number;
  bidderId: number;
  committedAt: string;
  previousBidInvalidated: boolean;
}
const path = (id: number) => `/api/auctions/${requireId(id)}`;
export const auctionApi = {
  list: (signal?: AbortSignal) =>
    checked(
      api.get<{ auctions: AuctionListing[]; totalCount: number }>('/api/auctions', { signal }),
      (d) =>
        Array.isArray(d.auctions) &&
        d.auctions.every(
          (a) =>
            validMoney(a.startPrice) &&
            a.auctionId > 0 &&
            Boolean(a.itemInfo) &&
            Boolean(a.auctionOwner) &&
            Number.isFinite(Date.parse(a.readyStartTime)),
        ),
    ),
  create: (input: {
    inventoryId: number;
    type: AuctionType;
    startPrice: number;
    readyStartTime: string;
  }) => {
    requireId(input.inventoryId);
    requireMoney(input.startPrice);
    return checked(
      api.post<AuctionJoin>('/api/auctions', input),
      (d) => Number.isSafeInteger(d.auctionId) && d.auctionId > 0,
    );
  },
  join: (id: number, signal?: AbortSignal) =>
    checked(
      api.post<AuctionJoin>(`${path(id)}/join`, undefined, { signal }),
      (d) =>
        d.auctionId === id &&
        validMoney(d.startPrice) &&
        ['READY', 'OPEN'].includes(d.status) &&
        ['PUBLIC', 'PRIVATE'].includes(d.type),
    ),
  leave: (id: number) => api.post<null>(`${path(id)}/leave`),
  participants: (id: number, signal?: AbortSignal) =>
    checked(
      api.get<AuctionSnapshot>(`${path(id)}/participants`, { signal }),
      (d) =>
        d.auctionId === id &&
        Number.isFinite(d.snapshotAt) &&
        Array.isArray(d.participants) &&
        Boolean(d.auctionItem),
    ),
  highest: (id: number, signal?: AbortSignal) =>
    checked(
      api.get<HighestBid>(`${path(id)}/public/bids/highest`, { signal }),
      (d) => d.auctionId === id && validMoney(d.currentPrice) && validMoney(d.bidCount),
    ),
  bid: (id: number, amount: number) =>
    checked(
      api.post<BidAccepted>(`${path(id)}/public/bids`, { amount: requireMoney(amount) }),
      (d) =>
        d.auctionId === id &&
        validMoney(d.currentPrice) &&
        Number.isSafeInteger(d.bidderId) &&
        typeof d.commitDeadline === 'string',
    ),
  commit: (id: number, commitHash: string) =>
    checked(
      api.post<CommitAccepted>(`${path(id)}/private/bids`, { commitHash }),
      (d) =>
        d.auctionId === id && Number.isSafeInteger(d.bidId) && Number.isSafeInteger(d.bidderId),
    ),
  reveal: (id: number, amount: number, salt: string) =>
    checked(
      api.post<{
        bidId: number;
        auctionId: number;
        bidderId: number;
        revealedAmount: number;
        revealedAt: string;
      }>(`${path(id)}/private/bids/reveal`, { amount: requireMoney(amount), salt }),
      (d) => d.auctionId === id && d.revealedAmount === amount && Number.isSafeInteger(d.bidId),
    ),
};

import { api } from './client';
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
    api.get<{ auctions: AuctionListing[]; totalCount: number }>('/api/auctions', { signal }),
  create: (input: {
    inventoryId: number;
    type: AuctionType;
    startPrice: number;
    readyStartTime: string;
  }) => {
    requireId(input.inventoryId);
    requireMoney(input.startPrice);
    return api.post<AuctionJoin>('/api/auctions', input);
  },
  join: (id: number, signal?: AbortSignal) =>
    api.post<AuctionJoin>(`${path(id)}/join`, undefined, { signal }),
  leave: (id: number) => api.post<null>(`${path(id)}/leave`),
  participants: (id: number, signal?: AbortSignal) =>
    api.get<AuctionSnapshot>(`${path(id)}/participants`, { signal }),
  highest: (id: number, signal?: AbortSignal) =>
    api.get<HighestBid>(`${path(id)}/public/bids/highest`, { signal }),
  bid: (id: number, amount: number) =>
    api.post<BidAccepted>(`${path(id)}/public/bids`, { amount: requireMoney(amount) }),
  commit: (id: number, commitHash: string) =>
    api.post<CommitAccepted>(`${path(id)}/private/bids`, { commitHash }),
  reveal: (id: number, amount: number, salt: string) =>
    api.post<{
      bidId: number;
      auctionId: number;
      bidderId: number;
      revealedAmount: number;
      revealedAt: string;
    }>(`${path(id)}/private/bids/reveal`, { amount: requireMoney(amount), salt }),
};

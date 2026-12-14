import { createStore } from 'zustand/vanilla';
import type { TradeUser } from '@/constants/trade';

interface TradeState {
  incoming: { user: TradeUser; expiresAt: number } | null;
  noticeShown: boolean;
}

// 거래 API가 없어서 광장 알림으로 받은 더미 요청을 거래장까지 들고 감
export const tradeStore = createStore<TradeState>()(() => ({
  incoming: null,
  noticeShown: false,
}));

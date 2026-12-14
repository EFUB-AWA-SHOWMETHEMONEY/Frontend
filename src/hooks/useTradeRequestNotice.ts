'use client';

import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { INCOMING_TRADE_USER, TRADE_TIMING } from '@/constants/trade';
import { tradeStore } from '@/stores/tradeStore';

const NOTICE_DELAY_MS = 5000;

export function useTradeRequestNotice(blocked: boolean, durationMs: number) {
  const noticeShown = useStore(tradeStore, (state) => state.noticeShown);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (blocked || noticeShown) return;
    const timer = window.setTimeout(() => {
      tradeStore.setState({
        incoming: { user: INCOMING_TRADE_USER, expiresAt: Date.now() + TRADE_TIMING.incoming },
        noticeShown: true,
      });
      setVisible(true);
    }, NOTICE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [blocked, noticeShown]);

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => setVisible(false), durationMs);
    return () => window.clearTimeout(timer);
  }, [visible, durationMs]);

  return visible
    ? `${INCOMING_TRADE_USER.nickname}님이 거래를 요청을 보냈어요. 거래장에서 확인해보세요!`
    : null;
}

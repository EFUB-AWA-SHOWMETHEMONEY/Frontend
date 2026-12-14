'use client';

import { useCallback, useEffect, useState } from 'react';
import { useStore } from 'zustand';
import {
  TRADE_TIMING,
  type TradeResult,
  type TradeStatus,
  type TradeUser,
} from '@/constants/trade';
import { tradeStore } from '@/stores/tradeStore';
import TradeComplete from './TradeComplete';
import TradeNoticeDialog, { type TradeNotice } from './TradeNoticeDialog';
import TradeRoom from './TradeRoom';
import TradeSearch from './TradeSearch';

interface Trade {
  partner: TradeUser;
  status: TradeStatus;
  acknowledged?: boolean;
  failure?: 'rejected' | 'canceled';
  result?: TradeResult;
}

/** 거래 API가 없어서 상대방의 수락, 거절, 확인, 취소, 만료를 더미 시나리오로 흉내 냄 */
export default function TradeMain() {
  const [trade, setTrade] = useState<Trade | null>(null);
  const storedIncoming = useStore(tradeStore, (state) => state.incoming);
  // 거래장에 들어오기 전에 이미 만료된 요청은 첫 화면부터 보여주지 않음
  const [enteredAt] = useState(() => Date.now());
  const incoming = storedIncoming && storedIncoming.expiresAt > enteredAt ? storedIncoming : null;
  const closeTrade = useCallback(() => setTrade(null), []);
  const completeTrade = useCallback(
    (result: TradeResult) => setTrade((prev) => prev && { ...prev, status: 'SUCCESS', result }),
    [],
  );
  const cancelTrade = useCallback(
    () => setTrade((prev) => prev && { ...prev, status: 'FAILED', failure: 'canceled' }),
    [],
  );

  useEffect(() => {
    if (trade?.status !== 'PENDING' || !trade.acknowledged) return;
    const { partner } = trade;
    const timer = window.setTimeout(
      () =>
        setTrade(
          partner.scenario === 'reject'
            ? { partner, status: 'FAILED', failure: 'rejected' }
            : partner.scenario === 'expire'
              ? { partner, status: 'EXPIRED' }
              : { partner, status: 'ACCEPTED' },
        ),
      partner.scenario === 'expire' ? TRADE_TIMING.expire : TRADE_TIMING.response,
    );
    return () => window.clearTimeout(timer);
  }, [trade]);

  // 받은 요청도 시간이 지나면 만료되어 사라짐
  useEffect(() => {
    if (!storedIncoming) return;
    const timer = window.setTimeout(
      () => tradeStore.setState({ incoming: null }),
      Math.max(0, storedIncoming.expiresAt - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [storedIncoming]);

  const notice = ((): TradeNotice | null => {
    if (!trade) {
      if (!incoming) return null;
      const { user } = incoming;
      return {
        species: user.species,
        title: `${user.nickname}님이 거래를 요청했어요!`,
        description: '거래를 수락하면 거래가 시작돼요',
        onDecline: () => tradeStore.setState({ incoming: null }),
        confirmLabel: '수락',
        onConfirm: () => {
          tradeStore.setState({ incoming: null });
          if (incoming.expiresAt <= Date.now()) return;
          setTrade({ partner: user, status: 'ACCEPTED' });
        },
      };
    }
    const { partner } = trade;
    const base = { species: partner.species, confirmLabel: '확인', onConfirm: closeTrade };
    if (trade.status === 'PENDING' && !trade.acknowledged) {
      return {
        ...base,
        title: `${partner.nickname}님에게 거래를 요청했어요!`,
        description: '상대방이 수락하면 거래가 시작돼요',
        onConfirm: () => setTrade({ ...trade, acknowledged: true }),
      };
    }
    if (trade.status === 'EXPIRED') {
      return {
        ...base,
        title: `${partner.nickname}님에게 보낸 요청이 만료되었어요`,
        description: '상대방이 시간 안에 응답하지 않았어요',
      };
    }
    if (trade.status !== 'FAILED') return null;
    return trade.failure === 'rejected'
      ? {
          ...base,
          title: `${partner.nickname}님이 거래 요청을 거절했습니다`,
          description: '다른 거래 상대를 찾아보세요',
        }
      : {
          ...base,
          title: `${partner.nickname}님이 거래를 취소했습니다`,
          description: '아이템과 코인은 교환되지 않았습니다',
        };
  })();

  // 진행 중에 상대가 취소하면 거래 화면 위에 안내창을 띄움
  const inRoom =
    trade?.status === 'ACCEPTED' || (trade?.status === 'FAILED' && trade.failure === 'canceled');

  return (
    <>
      {trade?.status === 'SUCCESS' && trade.result ? (
        <TradeComplete result={trade.result} onBack={closeTrade} />
      ) : inRoom ? (
        <TradeRoom
          key={trade.partner.id}
          partner={trade.partner}
          onLeave={closeTrade}
          onComplete={completeTrade}
          onCanceled={cancelTrade}
        />
      ) : (
        <TradeSearch
          requestDisabled={trade !== null}
          pendingUserId={trade?.status === 'PENDING' ? trade.partner.id : null}
          onRequest={(user) => setTrade({ partner: user, status: 'PENDING' })}
        />
      )}
      <TradeNoticeDialog notice={notice} />
    </>
  );
}

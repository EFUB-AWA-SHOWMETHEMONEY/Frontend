'use client';
import { useContext, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import type { StompSubscription } from '@stomp/stompjs';
import { StompContext } from '@/components/StompProvider';
import { auctionApi, type AuctionJoin, type AuctionParticipant } from '@/api/auction';
import { revealSavedCommit, submitPrivateCommit } from '@/api/privateAuction';
import { auctionSocket } from '@/api/auctionSocket';
import { fetchItem } from '@/api/item';
import { catalogItemImage, shopItemsQuery } from '@/api/shop';
import { getSpecies } from '@/utils/character';
import { financeError, refreshFinance, serverTime, validMoney } from '@/api/finance';
import { useMyInfo } from '@/hooks/useMyInfo';
import { useMyCharacter } from '@/hooks/useMyCharacter';
import { useMyMoney } from '@/hooks/useMyMoney';
import { useFinanceMutation } from '@/hooks/useFinanceMutation';
import { readCommit } from '@/utils/privateBid';
import {
  appendChat,
  applyParticipantEvent,
  parseAuctionEvent,
  toChatMessage,
  type AuctionEvent,
} from '@/utils/auctionEvents';
import type { MockAuctionRoomData } from '@/types/auctionMock';
import AuctionRoom from './AuctionRoom';

export default function AuctionApiRoom({ auctionId }: { auctionId: string }) {
  const id = Number(auctionId),
    socket = useContext(StompContext),
    member = useMyInfo(),
    viewerCharacter = useMyCharacter(),
    money = useMyMoney();
  const router = useRouter(),
    queryClient = useQueryClient(),
    mutation = useFinanceMutation();
  const [room, setRoom] = useState<MockAuctionRoomData | null>(null),
    [error, setError] = useState('');
  const [ready, setReady] = useState(false),
    [highestName, setHighestName] = useState<string | null>(null);
  const [participants, setParticipants] = useState<AuctionParticipant[]>([]),
    [attempt, setAttempt] = useState(0);
  const [clock, setClock] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const [join, setJoin] = useState<AuctionJoin | null>(null),
    [revealNotice, setRevealNotice] = useState('');
  const subscription = useRef<StompSubscription | null>(null),
    bidLock = useRef(false),
    lastBidTs = useRef(0);
  const client = socket?.client,
    connected = socket?.isConnected ?? false,
    memberId = member.data?.memberId;
  const roomRef = useRef(room),
    participantsRef = useRef<AuctionParticipant[]>([]);
  useEffect(() => {
    roomRef.current = room;
  }, [room]);
  useEffect(() => {
    if (!client || !connected || !memberId || !Number.isSafeInteger(id) || id <= 0) return;
    const EV = auctionSocket.events;
    let disposed = false,
      initialized = false,
      loading = false,
      lastSnapshotAt = 0,
      events: AuctionEvent[] = [];
    // Concurrent snapshot responses can resolve out of order; only a newer one may replace the roster.
    const applySnapshot = (snapshot: {
      snapshotAt: number;
      participants: AuctionParticipant[];
    }) => {
      if (snapshot.snapshotAt < lastSnapshotAt) return;
      lastSnapshotAt = snapshot.snapshotAt;
      participantsRef.current = snapshot.participants; // synchronous: back-to-back events chain
      setParticipants(snapshot.participants);
      setRoom((old) =>
        old
          ? {
              ...old,
              auction: { ...old.auction, participantCount: snapshot.participants.length },
            }
          : old,
      );
    };
    const controller = new AbortController();
    const fail = (cause: unknown) => {
      if (!disposed) setError(financeError(cause));
    };
    const updateJoin = (info: AuctionJoin) => {
      setJoin(info);
      setRoom((old) =>
        old
          ? {
              ...old,
              auction: {
                ...old.auction,
                status: info.status === 'OPEN' ? 'IN_PROGRESS' : 'SCHEDULED',
                endTime: new Date(
                  serverTime(info.commitDeadline ?? info.entryDeadline ?? info.readyStartTime),
                ).toISOString(),
              },
            }
          : old,
      );
    };
    const apply = (e: AuctionEvent) => {
      if (disposed) return;
      if (e.type === EV.closed) {
        const sold =
          (e.status === 'SUCCESS' || e.status === 'CLOSED') &&
          typeof e.winnerId === 'number' &&
          validMoney(e.finalPrice);
        const unsold = e.status === 'FAILED' && e.winnerId === null;
        if (!sold && !unsold) {
          setError('종료 이벤트 계약을 확인할 수 없어요. 결과를 임의로 확정하지 않습니다.');
          setReady(false);
          return;
        }
        setReady(false);
        setRoom((old) =>
          old
            ? {
                ...old,
                auction: { ...old.auction, status: 'ENDED' },
                result: sold
                  ? {
                      auctionId: String(id),
                      endedAt: new Date(e.ts).toISOString(),
                      status: 'SOLD',
                      winnerId: String(e.winnerId),
                      winningAmount: e.finalPrice as number,
                    }
                  : {
                      auctionId: String(id),
                      endedAt: new Date(e.ts).toISOString(),
                      status: 'UNSOLD',
                      winnerId: null,
                      winningAmount: null,
                    },
              }
            : old,
        );
        void refreshFinance(queryClient);
        return;
      }
      if (e.type === EV.opened) {
        void auctionApi
          .join(id, controller.signal)
          .then((info) => {
            if (!disposed) updateJoin(info);
          })
          .catch(fail);
        return;
      }
      if (e.type === EV.bid && e.ts >= lastBidTs.current) {
        // Price/deadline field changes remain confined to this event adapter.
        const price = e.price ?? e.currentPrice;
        if (!validMoney(price) || typeof e.newDeadline !== 'number') return;
        lastBidTs.current = e.ts;
        setHighestName(typeof e.nickname === 'string' ? e.nickname : '입찰자 확인 중');
        setRoom((old) =>
          old && old.auction.type === 'PUBLIC'
            ? {
                ...old,
                auction: {
                  ...old.auction,
                  highestBid: price,
                  highestBidderId: typeof e.bidderId === 'number' ? String(e.bidderId) : null,
                  endTime: new Date(e.newDeadline as number).toISOString(),
                  version: old.auction.version + 1,
                },
              }
            : old,
        );
        void refreshFinance(queryClient);
        return;
      }
      if (e.type === EV.joined || e.type === EV.left) {
        // Seats follow the roster: the event payload updates it at once (idempotent per memberId).
        const next = applyParticipantEvent(participantsRef.current, e);
        if (next) applySnapshot({ snapshotAt: Math.max(e.ts, lastSnapshotAt), participants: next });
        else
          void auctionApi
            .participants(id, controller.signal)
            .then((snapshot) => {
              if (!disposed) applySnapshot(snapshot);
            })
            .catch(fail);
        return;
      }
      const message = toChatMessage(e);
      if (message)
        setRoom((old) => (old ? { ...old, messages: appendChat(old.messages, message) } : old));
    };
    async function initialize(info: AuctionJoin) {
      if (loading) return;
      loading = true;
      try {
        const [snapshot, highest] = await Promise.all([
          auctionApi.participants(id, controller.signal),
          info.type === 'PUBLIC'
            ? auctionApi.highest(id, controller.signal)
            : Promise.resolve(null),
        ]);
        const [item, catalog] = await Promise.all([
          fetchItem(snapshot.auctionItem.itemId, controller.signal),
          queryClient.fetchQuery(shopItemsQuery).catch(() => null),
        ]);
        if (disposed) return;
        if (!validMoney(info.startPrice) || !Array.isArray(snapshot.participants))
          throw new Error('경매 응답 형식을 확인해 주세요.');
        const deadline =
          highest?.commitDeadline ??
          info.commitDeadline ??
          info.entryDeadline ??
          info.readyStartTime;
        applySnapshot(snapshot);
        setHighestName(highest?.highestBidderNickname ?? null);
        lastBidTs.current = highest?.lastBidAt ? serverTime(highest.lastBidAt) : 0;
        const vault = info.type === 'PRIVATE' ? readCommit(memberId!, id) : {};
        setRoom({
          auction: {
            id: String(id),
            itemId: String(item.itemId),
            itemName: item.name,
            itemImage: catalogItemImage(item.imageUrl, catalog?.itemList, {
              itemId: item.itemId,
            }),
            type: info.type,
            startingPrice: info.startPrice,
            startTime: new Date(serverTime(info.readyStartTime)).toISOString(),
            scheduledStartTime: new Date(serverTime(info.readyStartTime)).toISOString(),
            endTime: new Date(serverTime(deadline)).toISOString(),
            participantCount: snapshot.participants.length,
            participantCapacity: info.maxParticipants,
            status: info.status === 'OPEN' ? 'IN_PROGRESS' : 'SCHEDULED',
            canEnter: true,
            sellerId: '',
            highestBid: highest && highest.bidCount > 0 ? highest.currentPrice : null,
            highestBidderId: highest?.highestBidderId ? String(highest.highestBidderId) : null,
            timeBasis: 'REAL',
            version: 0,
          },
          bids: vault.active
            ? [
                {
                  bidId: String(vault.active.bidId),
                  auctionId: String(id),
                  bidderId: String(memberId),
                  amount: vault.active.amount,
                  submittedAt: '',
                },
              ]
            : [],
          messages: [],
          result: null,
        });
        initialized = true;
        setReady(true);
        setError('');
        for (const e of events)
          if (
            e.ts > snapshot.snapshotAt ||
            e.type === EV.closed ||
            e.type === EV.opened ||
            (e.type === EV.bid && e.ts >= lastBidTs.current)
          )
            apply(e);
        events = [];
      } catch (cause) {
        fail(cause);
      } finally {
        loading = false;
      }
    }
    const timeout = setTimeout(() => {
      if (!disposed && !initialized)
        setError('입장 확인 이벤트를 받지 못했어요. 연결 및 WebSocket 계약을 확인해 주세요.');
    }, 15000);
    void auctionApi
      .join(id, controller.signal)
      .then((info) => {
        if (disposed) return;
        updateJoin(info);
        subscription.current = client.subscribe(auctionSocket.topic(id), (message) => {
          const event = parseAuctionEvent(message.body, id);
          if (!event) return;
          if (!initialized) {
            events.push(event);
            if (events.length > 500) {
              fail(new Error('이벤트가 너무 많아요. 다시 연결해 주세요.'));
              return;
            }
            if (event.type === EV.joined && event.memberId === memberId) void initialize(info);
          } else apply(event);
        });
      })
      .catch(fail);
    return () => {
      disposed = true;
      setReady(false);
      clearTimeout(timeout);
      controller.abort();
      subscription.current?.unsubscribe();
      subscription.current = null;
    };
  }, [client, connected, id, memberId, attempt, queryClient]);

  async function submit(amount: number) {
    if (bidLock.current) throw new Error('입찰 처리 중이에요.');
    if (!memberId || !room || !ready || !connected) throw new Error('경매 연결을 확인해 주세요.');
    bidLock.current = true;
    try {
      if (room.auction.type === 'PUBLIC') {
        if (room.auction.highestBidderId === String(memberId))
          throw new Error('현재 최고 입찰자는 다시 입찰할 수 없어요.');
        const bid = await auctionApi.bid(id, amount);
        setRoom((old) =>
          old
            ? {
                ...old,
                auction: {
                  ...old.auction,
                  highestBid: bid.currentPrice,
                  highestBidderId: String(bid.bidderId),
                  endTime: new Date(serverTime(bid.commitDeadline)).toISOString(),
                  version: old.auction.version + 1,
                },
              }
            : old,
        );
        setHighestName(member.data?.nickname ?? null);
      } else {
        const accepted = await submitPrivateCommit(memberId, id, amount, {
          commitDeadline: join?.commitDeadline ?? undefined,
          revealDeadline: join?.revealDeadline ?? undefined,
        });
        setRoom((old) =>
          old
            ? {
                ...old,
                bids: [
                  {
                    bidId: String(accepted.bidId),
                    auctionId: String(id),
                    bidderId: String(memberId),
                    amount,
                    submittedAt: accepted.committedAt,
                  },
                ],
              }
            : old,
        );
      }
    } finally {
      bidLock.current = false;
      await refreshFinance(queryClient);
    }
  }
  async function reveal() {
    if (!memberId) return;
    const outcome = await mutation.run(() => revealSavedCommit(memberId, id));
    if (outcome) setRevealNotice('입찰 금액을 공개했어요. 서버 정산을 기다려 주세요.');
  }
  async function leave() {
    if (bidLock.current || mutation.pending) return;
    if (roomRef.current?.result) {
      router.push('/auction');
      return;
    }
    const result = await mutation.run(async () => {
      await auctionApi.leave(id);
      return true;
    });
    if (result) {
      subscription.current?.unsubscribe();
      subscription.current = null;
      router.push('/auction');
    }
  }
  const chatDestination = auctionSocket.chat(id);
  const status =
    (!Number.isSafeInteger(id) || id <= 0 ? '잘못된 경매 주소예요.' : '') ||
    error ||
    mutation.error ||
    (!connected
      ? '실시간 연결을 기다리는 중이에요.'
      : !ready && !room?.result
        ? '경매 입장을 확인하는 중이에요.'
        : '');
  return (
    <>
      {room && (
        <AuctionRoom
          room={room}
          viewerId={String(memberId)}
          nickname={member.data?.nickname ?? ''}
          viewerCharacter={viewerCharacter}
          remote={{
            balance: money.data?.money ?? 0,
            ready: ready && connected && money.isSuccess && !mutation.pending,
            highestName,
            submit,
            leave,
            chatReady: ready && connected && Boolean(chatDestination),
            send: (content) => {
              if (!client?.connected || !chatDestination)
                throw new Error('채팅 전송 경로가 설정되지 않았어요.');
              client.publish({
                destination: chatDestination,
                body: auctionSocket.chatBody(content),
              });
            },
            // Species is not in the participant API: shared memberId rule. Items need itemCode.
            participants: participants.map((p) => ({
              id: String(p.memberId),
              nickname: p.nickname,
              species: getSpecies(p.memberId),
              item: null,
            })),
            winnerName: participants.find((p) => String(p.memberId) === room.result?.winnerId)
              ?.nickname,
          }}
        />
      )}
      {status && (
        <div
          role="alert"
          className="absolute top-[115px] left-[650px] z-20 max-w-[800px] rounded-xl bg-ivory p-4 text-xl"
        >
          {status}{' '}
          <button
            onClick={() => {
              setReady(false);
              setAttempt((n) => n + 1);
            }}
          >
            다시 연결
          </button>{' '}
          <Link href="/auction">목록</Link>
        </div>
      )}
      {join?.type === 'PRIVATE' && room && !room.result && (
        <div className="absolute top-[370px] left-[1527px] w-[326px] rounded-xl bg-ivory p-4 text-lg">
          <p>
            {revealNotice ||
              '커밋 마감 후 자동으로 공개합니다. 마감까지 이 브라우저에서 로그인 상태를 유지해주세요.'}
          </p>
          <button
            disabled={
              mutation.pending ||
              !join.commitDeadline ||
              !join.revealDeadline ||
              clock < serverTime(join.commitDeadline) ||
              clock >= serverTime(join.revealDeadline)
            }
            onClick={() => void reveal()}
          >
            입찰 금액 공개
          </button>
        </div>
      )}
      {room && <p className="sr-only">참가자: {participants.map((p) => p.nickname).join(', ')}</p>}
    </>
  );
}

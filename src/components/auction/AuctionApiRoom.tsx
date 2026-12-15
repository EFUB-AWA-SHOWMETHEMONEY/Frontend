'use client';
import { useContext, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import type { StompSubscription } from '@stomp/stompjs';
import { StompContext } from '@/components/StompProvider';
import { auctionApi, type AuctionJoin, type AuctionParticipant } from '@/api/auction';
import { ApiError } from '@/api/client';
import { fetchItem } from '@/api/item';
import { financeError, refreshFinance, serverTime, validMoney } from '@/api/finance';
import { useMyInfo } from '@/hooks/useMyInfo';
import { useMyMoney } from '@/hooks/useMyMoney';
import { useFinanceMutation } from '@/hooks/useFinanceMutation';
import { makePrivateCommit, readCommit, saveCommit } from '@/utils/privateBid';
import { parseAuctionEvent, type AuctionEvent } from '@/utils/auctionEvents';
import type { MockAuctionRoomData } from '@/types/auctionMock';
import AuctionRoom from './AuctionRoom';

export default function AuctionApiRoom({ auctionId }: { auctionId: string }) {
  const id = Number(auctionId),
    socket = useContext(StompContext),
    member = useMyInfo(),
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
  const roomRef = useRef(room);
  useEffect(() => {
    roomRef.current = room;
  }, [room]);
  useEffect(() => {
    if (!client || !connected || !memberId || !Number.isSafeInteger(id) || id <= 0) return;
    let disposed = false,
      initialized = false,
      loading = false,
      events: AuctionEvent[] = [];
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
      if (e.type === 'auction_closed') {
        const sold =
          (e.status === 'SUCCESS' || e.status === 'CLOSED') &&
          typeof e.winnerId === 'number' &&
          validMoney(e.finalPrice);
        const unsold = e.status === 'FAILED' && e.winnerId === null;
        if (!sold && !unsold) {
          setError('?? ??? ??? ??? ? ???. ??? ??? ???? ????.');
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
      if (e.type === 'auction_opened') {
        void auctionApi
          .join(id, controller.signal)
          .then((info) => {
            if (!disposed) updateJoin(info);
          })
          .catch(fail);
        return;
      }
      if (e.type === 'bid_accepted' && e.ts >= lastBidTs.current) {
        // Price/deadline field changes remain confined to this event adapter.
        const price = e.price ?? e.currentPrice;
        if (!validMoney(price) || typeof e.newDeadline !== 'number') return;
        lastBidTs.current = e.ts;
        setHighestName(typeof e.nickname === 'string' ? e.nickname : null);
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
      if (e.type === 'user_joined' || e.type === 'user_left') {
        void auctionApi
          .participants(id, controller.signal)
          .then((snapshot) => {
            if (disposed) return;
            setParticipants(snapshot.participants);
            setRoom((old) =>
              old
                ? {
                    ...old,
                    auction: { ...old.auction, participantCount: snapshot.participantCount },
                  }
                : old,
            );
          })
          .catch(fail);
        return;
      }
      if (
        e.type === 'auction_chat' &&
        typeof e.content === 'string' &&
        typeof e.memberId === 'number' &&
        typeof e.nickname === 'string'
      ) {
        setRoom((old) =>
          old
            ? {
                ...old,
                messages: [
                  ...old.messages,
                  {
                    messageId: `${e.ts}:${e.memberId}:${e.content}`,
                    auctionId: String(id),
                    senderId: String(e.memberId),
                    senderName: e.nickname as string,
                    content: e.content as string,
                    createdAt: new Date(e.ts).toISOString(),
                  },
                ].slice(-200),
              }
            : old,
        );
      }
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
        const item = await fetchItem(snapshot.auctionItem.itemId, controller.signal);
        if (disposed) return;
        if (!validMoney(info.startPrice) || !Array.isArray(snapshot.participants))
          throw new Error('?? ?? ??? ??? ???.');
        const deadline =
          highest?.commitDeadline ??
          info.commitDeadline ??
          info.entryDeadline ??
          info.readyStartTime;
        setParticipants(snapshot.participants);
        setHighestName(highest?.highestBidderNickname ?? null);
        lastBidTs.current = highest?.lastBidAt ? serverTime(highest.lastBidAt) : 0;
        const vault = info.type === 'PRIVATE' ? readCommit(memberId!, id) : {};
        setRoom({
          auction: {
            id: String(id),
            itemId: String(item.itemId),
            itemName: item.name,
            itemImage: item.imageUrl || '/assets/ui/coin.svg',
            type: info.type,
            startingPrice: info.startPrice,
            startTime: new Date(serverTime(info.readyStartTime)).toISOString(),
            scheduledStartTime: new Date(serverTime(info.readyStartTime)).toISOString(),
            endTime: new Date(serverTime(deadline)).toISOString(),
            participantCount: snapshot.participantCount,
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
            e.type === 'auction_closed' ||
            e.type === 'auction_opened' ||
            (e.type === 'bid_accepted' && e.ts >= lastBidTs.current)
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
      if (!disposed && !initialized) setError('?? ?? ???? ?? ????. ?? ? WebSocket ??? ??? ???.');
    }, 15000);
    void auctionApi
      .join(id, controller.signal)
      .then((info) => {
        if (disposed) return;
        updateJoin(info);
        subscription.current = client.subscribe(`/topic/auctions/${id}`, (message) => {
          const event = parseAuctionEvent(message.body, id);
          if (!event) return;
          if (!initialized) {
            events.push(event);
            if (events.length > 500) {
              fail(new Error('???? ?? ???. ?? ??? ???.'));
              return;
            }
            if (event.type === 'user_joined' && event.memberId === memberId) void initialize(info);
          } else apply(event);
        });
      })
      .catch(fail);
    return () => {
      disposed = true;
      clearTimeout(timeout);
      controller.abort();
      subscription.current?.unsubscribe();
      subscription.current = null;
    };
  }, [client, connected, id, memberId, attempt, queryClient]);

  async function submit(amount: number) {
    if (bidLock.current) throw new Error('?? ?? ????.');
    if (!memberId || !room || !ready || !connected) throw new Error('?? ??? ??? ???.');
    bidLock.current = true;
    try {
      if (room.auction.type === 'PUBLIC') {
        if (room.auction.highestBidderId === String(memberId))
          throw new Error('?? ?? ???? ?? ??? ? ???.');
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
        const previous = readCommit(memberId, id);
        if (previous.pending) throw new Error('?? ?? ??? ?????. ?? ??? ???? ?? ??? ????.');
        const pending = await makePrivateCommit(amount);
        saveCommit(memberId, id, { ...previous, pending });
        try {
          const accepted = await auctionApi.commit(id, pending.hash);
          saveCommit(memberId, id, {
            commitDeadline: join?.commitDeadline ?? undefined,
            revealDeadline: join?.revealDeadline ?? undefined,
            active: { ...pending, state: 'confirmed', bidId: accepted.bidId },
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
        } catch (cause) {
          if (cause instanceof ApiError && cause.status >= 400 && cause.status < 500)
            saveCommit(memberId, id, previous);
          throw cause;
        }
      }
    } finally {
      bidLock.current = false;
      await refreshFinance(queryClient);
    }
  }
  async function reveal() {
    if (!memberId) return;
    const outcome = await mutation.run(async () => {
      const vault = readCommit(memberId, id);
      if (vault.pending || !vault.active) throw new Error('??? ?? ??? ??? ? ???. ?? ??? ????.');
      if (vault.active.state === 'revealed' || vault.active.state === 'revealing')
        throw new Error('?? ??? ?? ????. ?? ???? ????.');
      saveCommit(memberId, id, { ...vault, active: { ...vault.active, state: 'revealing' } });
      const result = await auctionApi.reveal(id, vault.active.amount, vault.active.salt);
      saveCommit(memberId, id, { ...vault, active: { ...vault.active, state: 'revealed' } });
      return result;
    });
    if (outcome) setRevealNotice('?? ??? ?????. ?? ??? ??? ???.');
  }
  async function leave() {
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
  const chatDestination = process.env.NEXT_PUBLIC_AUCTION_CHAT_DESTINATION?.replace(
    '{auctionId}',
    String(id),
  );
  const status =
    error ||
    mutation.error ||
    (!connected ? '??? ??? ???? ????.' : !ready ? '?? ??? ???? ????.' : '');
  return (
    <>
      {room && (
        <AuctionRoom
          room={room}
          viewerId={String(memberId)}
          nickname={member.data?.nickname ?? ''}
          remote={{
            balance: money.data?.money ?? 0,
            ready: ready && connected && money.isSuccess && !mutation.pending,
            highestName,
            submit,
            leave,
            chatReady: ready && connected && Boolean(chatDestination),
            send: (content) => {
              if (!client?.connected || !chatDestination) throw new Error('?? ?? ??? ???? ????.');
              client.publish({ destination: chatDestination, body: JSON.stringify({ content }) });
            },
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
            ?? ??
          </button>{' '}
          <Link href="/auction">??</Link>
        </div>
      )}
      {join?.type === 'PRIVATE' && room && !room.result && (
        <div className="absolute top-[370px] left-[1527px] w-[326px] rounded-xl bg-ivory p-4 text-lg">
          <p>{revealNotice || '?? ?? ? ???? ?????. ???? ? ?????? ??? ??? ??????.'}</p>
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
            ?? ?? ??
          </button>
        </div>
      )}
      {room && <p className="sr-only">???: {participants.map((p) => p.nickname).join(', ')}</p>}
    </>
  );
}

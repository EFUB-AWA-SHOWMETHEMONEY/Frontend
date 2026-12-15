'use client';

import { useEffect, useState } from 'react';
import { auctionStore } from '@/stores/auctionStore';
import { useAuctionClock } from '@/hooks/useAuctionClock';
import { bidWindowOpen } from '@/utils/auctionBid';
import AuctionBidModal from './AuctionBidModal';
import AuctionResultModal from './AuctionResultModal';
import { useAuctionLifecycle } from '@/hooks/useAuctionLifecycle';
import Image from 'next/image';
import Link from 'next/link';
import Button, { buttonStyles } from '@/components/common/Button';
import type { MockAuctionRoomData } from '@/types/auctionMock';
import AuctionItemPanel from './AuctionItemPanel';
import AuctionAuctioneer from './AuctionAuctioneer';
import AuctionRoomTimer from './AuctionRoomTimer';
import AuctionRoomChat from './AuctionRoomChat';
import AuctionSeats from './AuctionSeats';
import { mockSeatParticipants, type SeatedParticipant } from '@/utils/auctionSeats';
import type { CharacterItemKey, Species } from '@/constants/character';

export default function AuctionRoom({
  room,
  viewerId,
  nickname,
  remote,
  viewerCharacter,
}: {
  viewerCharacter?: { species: Species; item: CharacterItemKey | null };
  remote?: {
    balance: number;
    ready: boolean;
    highestName: string | null;
    winnerName?: string;
    submit: (amount: number) => Promise<void>;
    leave: () => Promise<void>;
    send: (content: string) => void;
    chatReady: boolean;
    participants: SeatedParticipant[];
  };
  room: MockAuctionRoomData;
  viewerId: string;
  nickname: string;
}) {
  const [notice, setNotice] = useState(0);
  useAuctionLifecycle(!remote);
  const { auction } = room;
  const [bidOpen, setBidOpen] = useState(false);
  const now = useAuctionClock(auction.id, Boolean(remote));
  const canBid =
    bidWindowOpen(auction, now) &&
    (!remote ||
      (remote.ready && (auction.type !== 'PUBLIC' || auction.highestBidderId !== viewerId)));
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(0), 3000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  const isPrivate = auction.type === 'PRIVATE';
  const highestBidderName = remote
    ? remote.highestName
    : auction.highestBidderId
      ? auction.highestBidderId === viewerId
        ? nickname
        : '참가자'
      : null;
  const ownBid = room.bids.findLast((bid) => bid.bidderId === viewerId);
  const seated = (
    remote
      ? remote.participants
      : mockSeatParticipants(auction.participantCount, viewerId, nickname)
  ).map((p) => (p.id === viewerId ? { ...p, ...viewerCharacter, nickname: '내 캐릭터' } : p));
  return (
    <section
      className="absolute inset-0 text-[#1c1b1f]"
      aria-label={`${isPrivate ? 'Private' : 'Public'} 경매방`}
    >
      {/* Negative z-index stays inside AuctionViewport's transform stacking context, below Header. */}
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-[url('/assets/auction/room-scene.png')] bg-cover bg-center [image-rendering:pixelated]"
        aria-hidden="true"
      />
      <AuctionSeats participants={seated} />
      <div className="sr-only">
        <span>
          {isPrivate ? 'Private' : 'Public'} ·{' '}
          {auction.status === 'SCHEDULED'
            ? '경매 대기'
            : auction.status === 'ENDED'
              ? '경매 종료'
              : canBid
                ? '진행 중'
                : '입찰 마감'}
        </span>
        <span
          className="flex items-center gap-2"
          aria-label={`참가 인원 ${auction.participantCount}/${auction.participantCapacity}`}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="12" cy="7" r="4" />
            <path d="M4 22v-3a8 8 0 0 1 16 0v3" />
          </svg>
          {auction.participantCount}/{auction.participantCapacity}
        </span>
      </div>
      <AuctionItemPanel auction={auction} highestBidderName={highestBidderName} />
      <AuctionAuctioneer auction={auction} hasOwnBid={Boolean(ownBid)} />
      <AuctionRoomTimer auction={auction} now={now} />
      {!remote && process.env.NODE_ENV === 'development' && auction.status === 'SCHEDULED' && (
        <div className="absolute top-[420px] left-[1527px] w-[326px] rounded-2xl bg-ivory p-4 text-center">
          <p className="mb-3 text-xl">테스트용 · 시작 후 5분</p>
          <Button onClick={() => auctionStore.getState().startDemoAuction(auction.id)}>
            데모 경매 시작
          </Button>
        </div>
      )}
      {!remote &&
        process.env.NODE_ENV === 'development' &&
        auction.status === 'IN_PROGRESS' &&
        !isPrivate && (
          <button
            type="button"
            className="absolute top-[405px] left-[1527px] h-[56px] w-[326px] cursor-pointer rounded-2xl bg-ivory text-xl"
            onClick={() =>
              auctionStore.getState().submitBid(
                {
                  auctionId: auction.id,
                  bidderId: 'mock-rival',
                  requestId: crypto.randomUUID(),
                  value: String(
                    auction.highestBid === null ? auction.startingPrice : auction.highestBid + 100,
                  ),
                },
                () => ({ hydrated: true, balance: Number.MAX_SAFE_INTEGER }),
              )
            }
          >
            테스트용 · 다른 참가자 +100 입찰
          </button>
        )}
      {isPrivate ? (
        <section
          className="absolute top-[285px] left-[1527px] flex h-[67px] w-[326px] items-center justify-between rounded-[23px] border-[3px] border-[#1c1b1f] bg-ivory px-[37px]"
          aria-label="내 최신 입찰가"
        >
          <span className="text-xl text-brown-muted">내 입찰가</span>
          <span className="text-[28px]">{ownBid?.amount.toLocaleString('ko-KR') ?? '—'}</span>
        </section>
      ) : (
        <section
          className="absolute top-[285px] left-[1527px] h-[111px] w-[326px] rounded-[23px] border-[3px] border-[#1c1b1f] bg-ivory px-[37px] pt-[14px]"
          aria-label="최고 입찰자"
        >
          <p className="mb-[10px] text-xl leading-[25px] text-brown-muted">최고 입찰자</p>
          <div className="flex items-center gap-3 text-[28px] leading-[35px]">
            {highestBidderName && auction.highestBidderId === viewerId && (
              <Image src="/assets/profile/tiger.png" alt="" width={48} height={48} />
            )}
            <span className="truncate" title={highestBidderName ?? undefined}>
              {highestBidderName ?? '아직 입찰 없음'}
            </span>
          </div>
        </section>
      )}
      <AuctionRoomChat
        key={auction.id}
        auctionId={auction.id}
        messages={remote ? room.messages : undefined}
        remote={remote ? { send: remote.send, ready: remote.chatReady } : undefined}
        ended={auction.status === 'ENDED' || room.result !== null}
        blocked={bidOpen || room.result !== null}
      />
      <div className="absolute top-[976px] left-[1370px] flex gap-5 [&>a]:h-[66px] [&>a]:w-[180px] [&>button]:h-[66px] [&>button]:w-[280px] [&>button]:text-[28px]">
        <Link
          href="/auction"
          onClick={
            remote
              ? (event) => {
                  event.preventDefault();
                  void remote.leave();
                }
              : undefined
          }
          className={`${buttonStyles({ variant: 'secondary', size: 'exit' })} gap-3 text-[#1c1b1f]! hover:brightness-95`}
        >
          <span aria-hidden="true">←</span>나가기
        </Link>
        <Button
          variant="bank"
          className="enabled:text-[#1c1b1f]"
          disabled={!canBid}
          onClick={() => {
            setNotice(0);
            setBidOpen(true);
          }}
          aria-describedby={notice ? 'auction-bid-notice' : undefined}
        >
          입찰하기
        </Button>
      </div>
      <div
        id="auction-bid-notice"
        className="absolute top-[180px] left-[829px] w-[262px] text-center"
        role="status"
        aria-live="polite"
      >
        {notice > 0 && auction.status !== 'ENDED' && (
          <p
            key={notice}
            className="flex h-[55px] items-center justify-center rounded-full bg-ivory text-2xl text-brown-dark"
          >
            입찰이 완료되었어요!
          </p>
        )}
      </div>
      {bidOpen && auction.status !== 'ENDED' && !room.result && (
        <AuctionBidModal
          auctionId={auction.id}
          bidderId={viewerId}
          remote={
            remote
              ? { auction, balance: remote.balance, ready: remote.ready, submit: remote.submit }
              : undefined
          }
          now={now}
          onClose={() => setBidOpen(false)}
          onSuccess={() => {
            setBidOpen(false);
            setNotice((value) => value + 1);
          }}
        />
      )}
      {room.result && (
        <AuctionResultModal
          auction={auction}
          result={room.result}
          winnerName={room.result.winnerId === viewerId ? nickname : '참가자'}
        />
      )}
    </section>
  );
}

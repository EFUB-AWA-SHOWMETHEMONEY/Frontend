'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import Button from '@/components/common/Button';
import CharacterAvatar from '@/components/common/CharacterAvatar';
import type { Species } from '@/constants/character';
import {
  isOfferComplete,
  TRADE_CHAT_MESSAGES,
  TRADE_TIMING,
  type TradeChatMessage,
  type TradeOffer,
  type TradeResult,
  type TradeUser,
} from '@/constants/trade';
import { useMyCharacter } from '@/hooks/useMyCharacter';
import { useMyInfo } from '@/hooks/useMyInfo';
import { useMyMoney } from '@/hooks/useMyMoney';
import TradeChat from './TradeChat';
import TradeItemPicker from './TradeItemPicker';
import {
  CoinField,
  FieldLabel,
  formatCoin,
  ItemField,
  Pill,
  PillButton,
  TradeArrows,
} from './TradeFields';

const EMPTY_OFFER: TradeOffer = { item: null, coin: null };
const COMPLETE_DELAY_MS = 1000;

interface TradeRoomProps {
  partner: TradeUser;
  onLeave: () => void;
  onCanceled: () => void;
  onComplete: (result: TradeResult) => void;
}

interface OfferCardProps {
  label: string;
  nickname: string;
  species: Species;
  offer: TradeOffer;
  confirmed: boolean;
  otherConfirmed: boolean;
  footer?: string;
  editor?: {
    onPickItem: () => void;
    onRemoveItem: () => void;
    onCoinChange: (coin: number | null) => void;
    coinDisabled: boolean;
  };
}

function OfferCard({
  label,
  nickname,
  species,
  offer,
  confirmed,
  otherConfirmed,
  footer,
  editor,
}: OfferCardProps) {
  return (
    <section
      aria-label={label}
      className="flex w-[790px] flex-col rounded-[20px] bg-cream px-10 pt-10 pb-[37px]"
    >
      <div className="border-b-2 border-disabled pb-5">
        <p className="text-2xl/[30px] text-brown-muted">{label}</p>
        <div className="mt-5 flex items-center gap-3">
          <CharacterAvatar species={species} />
          <span className="min-w-0 flex-1 truncate text-[28px] text-black">{nickname}</span>
          {confirmed ? (
            <Pill tone="done">확인 완료</Pill>
          ) : otherConfirmed ? (
            <Pill tone="waiting">확인 대기</Pill>
          ) : (
            <Pill tone="idle">준비 중</Pill>
          )}
        </div>
      </div>
      <div className="mt-5 flex flex-col gap-[17px]">
        <FieldLabel
          action={
            editor && (
              <PillButton tone="dark" onClick={editor.onPickItem}>
                {offer.item ? '+ 등록' : '등록하기'}
              </PillButton>
            )
          }
        >
          아이템
        </FieldLabel>
        <ItemField
          item={offer.item}
          action={
            editor && (
              <PillButton tone="danger" onClick={editor.onRemoveItem}>
                삭제
              </PillButton>
            )
          }
        />
        <FieldLabel>코인</FieldLabel>
        <CoinField>
          {editor ? (
            <input
              aria-label="거래할 코인"
              inputMode="numeric"
              placeholder="-"
              disabled={editor.coinDisabled}
              value={offer.coin === null ? '' : formatCoin(offer.coin)}
              onChange={(event) => {
                const digits = event.target.value.replace(/\D/g, '');
                editor.onCoinChange(digits ? Number(digits) : null);
              }}
              className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-brown-muted"
            />
          ) : offer.coin === null ? (
            <span className="text-brown-muted">-</span>
          ) : (
            <span>{formatCoin(offer.coin)}</span>
          )}
        </CoinField>
      </div>
      {footer && (
        <p className="mt-[35px] border-t-2 border-disabled pt-5 pb-2 text-2xl/[30px] text-brown-muted">
          {footer}
        </p>
      )}
    </section>
  );
}

export default function TradeRoom({ partner, onLeave, onCanceled, onComplete }: TradeRoomProps) {
  const myNickname = useMyInfo().data?.nickname ?? '';
  const { species: mySpecies } = useMyCharacter();
  const balance = useMyMoney().data?.money;
  const [myOffer, setMyOffer] = useState<TradeOffer>(EMPTY_OFFER);
  const [partnerOffer, setPartnerOffer] = useState<TradeOffer | null>(null);
  const [myConfirmed, setMyConfirmed] = useState(false);
  const [partnerConfirmed, setPartnerConfirmed] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState<TradeChatMessage[]>(TRADE_CHAT_MESSAGES);
  const locked = myConfirmed || partnerConfirmed;
  const partnerReady = partnerOffer !== null;
  const partnerOfferComplete = partnerOffer !== null && isOfferComplete(partnerOffer);
  const myOfferValid =
    isOfferComplete(myOffer) && balance !== undefined && (myOffer.coin ?? 0) <= balance;

  useEffect(() => {
    const timer = window.setTimeout(() => setPartnerOffer(partner.offer), TRADE_TIMING.offer);
    return () => window.clearTimeout(timer);
  }, [partner]);

  useEffect(() => {
    if (!partnerReady || partnerConfirmed || (!myConfirmed && !myOfferValid)) return;
    const delay = myConfirmed ? TRADE_TIMING.response : TRADE_TIMING.confirm;
    const timer = window.setTimeout(() => setPartnerConfirmed(true), delay);
    return () => window.clearTimeout(timer);
  }, [partnerReady, partnerConfirmed, myConfirmed, myOfferValid, myOffer]);

  useEffect(() => {
    if (!partnerConfirmed || partner.scenario !== 'cancel') return;
    const timer = window.setTimeout(onCanceled, TRADE_TIMING.cancel);
    return () => window.clearTimeout(timer);
  }, [partnerConfirmed, partner.scenario, onCanceled]);

  useEffect(() => {
    if (!myConfirmed || !partnerConfirmed || partner.scenario === 'cancel') return;
    const timer = window.setTimeout(
      () => onComplete({ partner, sent: myOffer, received: partnerOffer ?? EMPTY_OFFER }),
      COMPLETE_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, [myConfirmed, partnerConfirmed, partner, myOffer, partnerOffer, onComplete]);

  return (
    <>
      <div
        className={`absolute top-[176px] left-[50px] flex w-[1820px] flex-col rounded-[20px] bg-ivory px-[60px] pt-10 ${locked ? 'h-[760px]' : 'h-[754px]'}`}
      >
        <div className="flex h-[66px] items-center justify-between">
          <h1 className="text-[32px] text-black">진행 중인 거래</h1>
          <Button
            variant="secondary"
            size="close"
            aria-expanded={chatOpen}
            onClick={() => setChatOpen(!chatOpen)}
            className={`h-[66px]! w-40! gap-2.5 ${chatOpen ? 'bg-black! text-ivory!' : ''}`}
          >
            <Image
              src={chatOpen ? '/assets/ui/chat-white.svg' : '/assets/ui/chat.svg'}
              alt=""
              width={24}
              height={24}
            />
            채팅
          </Button>
        </div>
        <div className={`flex justify-between ${locked ? 'mt-10' : 'mt-5'}`}>
          <OfferCard
            label="내 거래"
            nickname={myNickname}
            species={mySpecies}
            offer={myOffer}
            confirmed={myConfirmed}
            otherConfirmed={partnerConfirmed}
            footer={
              locked ? (myConfirmed ? '거래 내용을 확인했어요' : '거래를 확인해주세요') : undefined
            }
            editor={
              locked
                ? undefined
                : {
                    onPickItem: () => setPickerOpen(true),
                    onRemoveItem: () => setMyOffer({ ...myOffer, item: null }),
                    onCoinChange: (coin) =>
                      balance !== undefined &&
                      setMyOffer({
                        ...myOffer,
                        coin: coin === null ? null : Math.min(coin, balance),
                      }),
                    coinDisabled: balance === undefined,
                  }
            }
          />
          <TradeArrows />
          <OfferCard
            label="상대방 거래"
            nickname={partner.nickname}
            species={partner.species}
            offer={partnerOffer ?? EMPTY_OFFER}
            confirmed={partnerConfirmed}
            otherConfirmed={myConfirmed}
            footer={
              locked
                ? partnerConfirmed
                  ? `${partner.nickname}님이 거래를 확인했어요`
                  : `${partner.nickname}님의 확인을 기다리고 있어요`
                : undefined
            }
          />
        </div>
        {!locked && (
          <div className="mt-7 flex flex-col items-center gap-[9px] text-center">
            <p className="text-[32px] leading-10 text-black">
              서로 거래할 아이템과 코인을 확인해 주세요
            </p>
            <p className="text-[28px] leading-[35px] text-brown-muted">
              한 명이라도 거래를 확인하면 양쪽 모두 아이템과 코인을 바꿀 수 없어요
            </p>
          </div>
        )}
        {chatOpen && (
          <TradeChat
            partnerSpecies={partner.species}
            messages={messages}
            onSend={(message) => setMessages([...messages, message])}
            onClose={() => setChatOpen(false)}
          />
        )}
      </div>
      <div className="absolute top-[976px] left-[1370px] flex gap-5">
        <Button variant="secondary" className="h-[66px]! w-[180px]! text-[28px]!" onClick={onLeave}>
          취소
        </Button>
        <Button
          className="h-[66px]! w-[280px]! text-[28px]!"
          disabled={myConfirmed || !myOfferValid || !partnerOfferComplete}
          onClick={() => setMyConfirmed(true)}
        >
          거래 확인
        </Button>
      </div>
      {pickerOpen && !locked && (
        <TradeItemPicker
          current={myOffer.item}
          onClose={() => setPickerOpen(false)}
          onSelect={(item) => {
            setMyOffer({ ...myOffer, item });
            setPickerOpen(false);
          }}
        />
      )}
    </>
  );
}

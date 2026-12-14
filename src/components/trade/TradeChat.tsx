'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import CharacterAvatar from '@/components/common/CharacterAvatar';
import type { Species } from '@/constants/character';
import type { TradeChatMessage } from '@/constants/trade';

const nowTime = () =>
  new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });

interface TradeChatProps {
  partnerSpecies: Species;
  messages: TradeChatMessage[];
  onSend: (message: TradeChatMessage) => void;
  onClose: () => void;
}

export default function TradeChat({ partnerSpecies, messages, onSend, onClose }: TradeChatProps) {
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  return (
    <section
      aria-label="거래 채팅"
      className="absolute top-[123px] right-[57px] z-10 flex h-[486px] w-[486px] flex-col rounded-[23px] border-3 border-black bg-ivory"
    >
      <header className="mx-5 mt-7 flex items-center justify-between border-b-2 border-brown-light pb-[15px]">
        <h3 className="translate-y-0.5 text-2xl/[30px] text-brown-muted">채팅</h3>
        <button
          type="button"
          aria-label="채팅 닫기"
          onClick={onClose}
          className="flex size-6 cursor-pointer items-center justify-center rounded focus-visible:outline-3 focus-visible:outline-brown-dark"
        >
          <Image src="/assets/ui/close.svg" alt="" width={24} height={24} />
        </button>
      </header>
      <ol
        ref={listRef}
        className="mt-6 mr-2.5 flex min-h-0 flex-1 [scrollbar-gutter:stable] flex-col overflow-y-auto pr-5 pb-2 pl-10 [&::-webkit-scrollbar]:w-2.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#d9d2ca] [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-cream"
      >
        {messages.map((message, index) => {
          const previous = messages[index - 1];
          const next = messages[index + 1];
          const startsGroup = previous?.mine !== message.mine;
          const showTime = next?.mine !== message.mine || next.time !== message.time;
          return (
            <li
              key={message.id}
              className={`flex items-end gap-2 ${startsGroup && index > 0 ? 'mt-[31px]' : index > 0 ? 'mt-2.5' : ''} ${message.mine ? 'justify-end' : ''}`}
            >
              {!message.mine &&
                (startsGroup ? (
                  <span className="self-start">
                    <CharacterAvatar species={partnerSpecies} />
                  </span>
                ) : (
                  <span className="w-12 shrink-0" />
                ))}
              {message.mine && showTime && (
                <time className="text-sm text-[#A09CAB]">{message.time}</time>
              )}
              <p
                className={`max-w-[260px] rounded-xl px-4 text-xl leading-[22px] whitespace-pre-line ${message.mine ? 'bg-black py-3 text-white' : 'border-2 border-brown-light bg-white py-[11px] text-black'}`}
              >
                {message.text}
              </p>
              {!message.mine && showTime && (
                <time className="text-sm text-[#A09CAB]">{message.time}</time>
              )}
            </li>
          );
        })}
      </ol>
      <form
        className="mx-[17px] mb-[15px] flex h-[63px] items-center gap-3 rounded-[15px] border-3 border-brown-muted bg-white px-5"
        onSubmit={(event) => {
          event.preventDefault();
          const text = draft.trim();
          if (!text) return;
          onSend({ id: Date.now(), mine: true, text, time: nowTime() });
          setDraft('');
        }}
      >
        <input
          aria-label="메시지"
          placeholder="메세지를 입력하세요"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          className="min-w-0 flex-1 bg-transparent text-xl text-black outline-none placeholder:text-brown-muted"
        />
        <button
          type="submit"
          className="inline-flex h-[33px] shrink-0 cursor-pointer items-center rounded-full bg-coral px-3 text-xl leading-none text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brown-dark"
        >
          보내기
        </button>
      </form>
    </section>
  );
}

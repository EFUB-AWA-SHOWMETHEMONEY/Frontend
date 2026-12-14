'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useStore } from 'zustand';
import { CHAT_MAX_LENGTH } from '@/constants/plaza';
import useStomp from '@/hooks/useStomp';
import { plazaStore } from '@/stores/plazaStore';
import { STOMP_DEST, type ChatPayload, type SocketError } from '@/types/socket';
import { getNicknameColor } from '@/utils/plaza';

// 에러 큐는 이동 에러도 함께 오므로 채팅을 보낸 직후의 에러만 채팅 실패로 봄
const CHAT_ERROR_WINDOW_MS = 2000;
const CHAT_ERROR_DURATION_MS = 3000;
const DEFAULT_CHAT_ERROR = '채팅을 보내지 못했어요. 잠시 후 다시 시도해 주세요.';

export default function PlazaChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const messages = useStore(plazaStore, (state) => state.messages);
  const myMemberId = useStore(plazaStore, (state) => state.myMemberId);
  const { client, isConnected, publish } = useStomp();
  const listRef = useRef<HTMLUListElement>(null);
  const lastSentRef = useRef<{ text: string; at: number } | null>(null);

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, isOpen]);

  useEffect(() => {
    const last = messages.at(-1);
    if (last && last.memberId === myMemberId && last.text === lastSentRef.current?.text) {
      lastSentRef.current = null;
    }
  }, [messages, myMemberId]);

  useEffect(() => {
    if (!client || !isConnected) return;
    const subscription = client.subscribe(STOMP_DEST.ERROR_QUEUE, (message) => {
      const sent = lastSentRef.current;
      if (!sent || Date.now() - sent.at > CHAT_ERROR_WINDOW_MS) return;
      lastSentRef.current = null;
      let body: SocketError | null = null;
      try {
        body = JSON.parse(message.body) as SocketError;
      } catch {
        // body가 JSON이 아니면 기본 문구 사용
      }
      setText((current) => current || sent.text);
      setError(body?.message ?? DEFAULT_CHAT_ERROR);
    });
    return () => {
      try {
        subscription.unsubscribe();
      } catch {
        return;
      }
    };
  }, [client, isConnected]);

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(null), CHAT_ERROR_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [error]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!text.trim() || !isConnected) return;
    const payload: ChatPayload = { text };
    if (!publish(STOMP_DEST.PLAZA_CHAT, payload)) return;
    lastSentRef.current = { text, at: Date.now() };
    setError(null);
    setText('');
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="absolute bottom-10 left-[50px] z-20 flex items-end gap-2 rounded-[20px] bg-black/70 px-5 py-2.5 font-jua text-2xl text-white"
        aria-expanded={false}
      >
        채팅
        <Image src="/assets/ui/keyboard-arrow-up.svg" alt="" width={36} height={36} />
      </button>
    );
  }

  return (
    <section
      aria-label="광장 채팅"
      className="absolute bottom-10 left-[50px] z-20 flex w-[600px] flex-col gap-4 rounded-[20px] bg-black/70 p-5 font-jua text-xl"
    >
      <div className="flex items-start gap-4">
        <ul
          ref={listRef}
          className="flex max-h-[148px] min-w-0 flex-1 flex-col gap-4 overflow-y-auto pr-2.5 [&::-webkit-scrollbar]:w-2.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/30 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-white/10"
          aria-live="polite"
        >
          {messages.map((message) => (
            <li key={`${message.memberId}-${message.ts}`} className="flex gap-3">
              <span className={`shrink-0 ${getNicknameColor(message.memberId)}`}>
                {message.nickname}
              </span>
              <span className="min-w-0 break-words text-white">{message.text}</span>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setIsOpen(false)} aria-label="채팅 닫기">
          <Image
            src="/assets/ui/keyboard-arrow-up.svg"
            alt=""
            width={36}
            height={36}
            className="rotate-180"
          />
        </button>
      </div>
      {(error || !isConnected) && (
        <p role="status" className="text-coral">
          {error ?? '서버와 연결 중이에요. 잠시만 기다려 주세요.'}
        </p>
      )}
      <form
        onSubmit={handleSubmit}
        className="flex h-[57px] items-center gap-2.5 rounded-xl bg-white px-5 py-3"
      >
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') event.currentTarget.blur();
          }}
          maxLength={CHAT_MAX_LENGTH}
          placeholder="메세지를 입력하세요"
          aria-label="채팅 메세지"
          className="min-w-0 flex-1 text-brown-dark outline-none placeholder:text-brown-muted"
        />
        <button
          type="submit"
          disabled={!isConnected}
          className="shrink-0 rounded-[20px] bg-coral px-3 py-1 text-white disabled:opacity-50"
        >
          보내기
        </button>
      </form>
    </section>
  );
}

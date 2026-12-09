'use client';
import Image from 'next/image';
import { useEffect, useId, useRef } from 'react';
import Character from '@/components/common/Character';

interface ProfilePanelProps {
  name: string;
  nickname: string;
  age: number;
  onClose: () => void;
}

export default function ProfilePanel({ name, nickname, age, onClose }: ProfilePanelProps) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const rows = [
    { label: '이름', value: name },
    { label: '닉네임', value: nickname },
    { label: '나이', value: `만 ${age}세` },
  ];

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="absolute top-[calc(100%+56px)] -left-0.75 z-10 flex h-200 w-145 flex-col gap-10 rounded-[20px] border-[3px] border-[#1c1b1f] bg-ivory p-10 font-jua drop-shadow-[0_10px_10px_rgba(0,0,0,0.3)]"
    >
      <div className="flex items-center gap-5">
        <h2 id={titleId} className="min-w-0 flex-1 text-[32px] text-black">
          프로필
        </h2>
        <button type="button" aria-label="프로필 수정" className="size-8 shrink-0 cursor-pointer">
          <Image src="/assets/ui/edit.svg" alt="" width={32} height={32} />
        </button>
        <button
          ref={closeRef}
          type="button"
          aria-label="닫기"
          onClick={onClose}
          className="size-8 shrink-0 cursor-pointer"
        >
          <Image src="/assets/ui/close.svg" alt="" width={32} height={32} />
        </button>
      </div>
      <div className="relative h-75 w-125 shrink-0 overflow-hidden rounded-[20px]">
        <Image
          src="/assets/profile/profile-bg.png"
          alt=""
          width={704}
          height={424}
          className="absolute top-[-0.19%] left-0 h-[100.38%] w-full max-w-none"
        />
        <div className="absolute -top-8.5 left-38">
          <Character species="tiger" direction="left" scale={12} label="내 캐릭터" />
        </div>
      </div>
      <dl className="flex flex-col gap-5">
        {rows.map(({ label, value }) => (
          <div
            key={label}
            className="flex items-center gap-4 overflow-hidden rounded-xl border-[3px] border-brown-muted bg-white px-5 py-3 text-xl whitespace-nowrap"
          >
            <dt className="text-brown-muted">{label}</dt>
            <dd className="truncate text-[#1c1b1f]">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

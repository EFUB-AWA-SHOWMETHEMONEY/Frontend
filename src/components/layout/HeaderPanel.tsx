'use client';
import Image from 'next/image';
import { useEffect, useId, useRef, type ReactNode } from 'react';

interface HeaderPanelProps {
  title: string;
  side: 'left' | 'right';
  onClose: () => void;
  actions?: ReactNode;
  children: ReactNode;
}

export default function HeaderPanel({ title, side, onClose, actions, children }: HeaderPanelProps) {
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

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className={`absolute top-[calc(100%+56px)] z-10 flex h-200 w-145 flex-col gap-10 rounded-[20px] border-[3px] border-[#1c1b1f] bg-ivory p-10 font-jua drop-shadow-[0_10px_10px_rgba(0,0,0,0.3)] ${side === 'left' ? '-left-0.75' : '-right-0.75'}`}
    >
      <div className="flex items-center gap-5">
        <h2 id={titleId} className="min-w-0 flex-1 text-[32px] text-black">
          {title}
        </h2>
        {actions}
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
      {children}
    </section>
  );
}

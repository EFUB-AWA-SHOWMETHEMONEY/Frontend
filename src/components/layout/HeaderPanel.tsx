'use client';
import Image from 'next/image';
import { useEffect, useId, useRef, type ReactNode } from 'react';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface HeaderPanelProps {
  title: string;
  side: 'left' | 'right';
  onClose: () => void;
  actions?: ReactNode;
  children: ReactNode;
}

export default function HeaderPanel({ title, side, onClose, actions, children }: HeaderPanelProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      const panel = panelRef.current;
      if (event.key !== 'Tab' || !panel) return;
      const focusables = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)];
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (!panel.contains(active)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      trigger?.focus();
    };
  }, [onClose]);

  return (
    <section
      ref={panelRef}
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

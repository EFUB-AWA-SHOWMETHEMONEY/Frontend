'use client';

import { useEffect, useId, useRef } from 'react';
import Button from '@/components/common/Button';
import CharacterAvatar from '@/components/common/CharacterAvatar';
import type { Species } from '@/constants/character';

export interface TradeNotice {
  species: Species;
  title: string;
  description: string;
  onDecline?: () => void;
  confirmLabel: string;
  onConfirm: () => void;
}

export default function TradeNoticeDialog({ notice }: { notice: TradeNotice | null }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const isOpen = notice !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    const previousFocus = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={(event) => {
        event.preventDefault();
        (notice?.onDecline ?? notice?.onConfirm)?.();
      }}
      className="fixed inset-0 m-auto box-border h-fit w-[460px] max-w-[calc(100vw-24px)] flex-col items-center gap-10 rounded-xl border border-[#EEEEEE] bg-white px-10 pt-[60px] pb-10 text-center font-jua text-black outline-none backdrop:bg-black/30 open:flex"
    >
      {notice && (
        <>
          <div className="flex flex-col items-center gap-3">
            <CharacterAvatar species={notice.species} size={80} />
            <h2 id={titleId} className="text-2xl/[30px] tracking-[-0.01em]">
              {notice.title}
            </h2>
            <p id={descriptionId} className="text-xl/[25px] tracking-[-0.01em] text-brown-muted">
              {notice.description}
            </p>
          </div>
          <div className="flex gap-5">
            {notice.onDecline && (
              <Button
                variant="secondary"
                className="h-auto! w-[120px]! py-2.5! text-xl! leading-[25px]!"
                onClick={notice.onDecline}
              >
                거절
              </Button>
            )}
            <Button
              className="h-auto! w-[200px]! py-2.5! text-xl! leading-[25px]!"
              onClick={notice.onConfirm}
            >
              {notice.confirmLabel}
            </Button>
          </div>
        </>
      )}
    </dialog>
  );
}

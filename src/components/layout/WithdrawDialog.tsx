'use client';
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Button from '@/components/common/Button';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from '@/constants/layout';
import { getWithdrawErrorMessage, useWithdraw } from '@/hooks/useWithdraw';
import { viewportScale } from '@/utils/viewport';

const FOCUSABLE_SELECTOR = 'button:not([disabled])';

export default function WithdrawDialog({ onClose }: { onClose: () => void }) {
  const withdrawal = useWithdraw();
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const [scale, setScale] = useState(1);
  const pending = withdrawal.isPending;
  const requestClose = useEffectEvent(() => {
    if (!withdrawal.isPending) onClose();
  });

  useLayoutEffect(() => {
    const fit = () =>
      setScale(
        viewportScale(
          document.documentElement.clientWidth,
          window.innerHeight,
          DESIGN_WIDTH,
          DESIGN_HEIGHT,
        ),
      );
    window.addEventListener('resize', fit);
    fit();
    return () => window.removeEventListener('resize', fit);
  }, []);

  useEffect(() => {
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR)?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' && event.key !== 'Tab') return;
      event.stopImmediatePropagation();
      if (event.key === 'Escape') {
        requestClose();
        return;
      }
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusables = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)];
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (!dialog.contains(active) || (event.shiftKey && active === first)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      trigger?.focus();
    };
  }, []);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30"
      onClick={() => {
        if (!pending) onClose();
      }}
    >
      <section
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onClick={(event) => event.stopPropagation()}
        className="flex w-160 flex-col gap-8 rounded-[20px] border-[3px] border-[#1c1b1f] bg-ivory p-10 font-jua drop-shadow-[0_10px_10px_rgba(0,0,0,0.3)]"
        style={{ zoom: scale }}
      >
        <h2 id={titleId} className="text-[32px] text-red">
          정말 탈퇴할까요?
        </h2>
        <p id={descriptionId} className="text-xl leading-8 text-[#1c1b1f]">
          탈퇴하면 잔액, 아이템, 은행 기록 등 내 정보가 모두 삭제되고 되돌릴 수 없어요.
        </p>
        {withdrawal.isError && (
          <p role="alert" className="text-base text-red">
            {getWithdrawErrorMessage(withdrawal.error)}
          </p>
        )}
        <div className="flex justify-end gap-5">
          <Button variant="secondary" size="close" disabled={pending} onClick={onClose}>
            취소
          </Button>
          <Button
            variant="danger"
            size="close"
            disabled={pending}
            onClick={() => withdrawal.mutate()}
          >
            {pending ? '탈퇴 중' : '탈퇴하기'}
          </Button>
        </div>
      </section>
    </div>,
    document.body,
  );
}

'use client';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useMyInfo } from '@/hooks/useMyInfo';
import { revealSavedCommit } from '@/api/privateAuction';
import { financeError, financeMock, refreshFinance } from '@/api/finance';
/** Remains mounted after leaving a room: reveal is allowed without participation. */
export default function PrivateRevealCoordinator() {
  const memberId = useMyInfo().data?.memberId,
    client = useQueryClient();
  const [error, setError] = useState('');
  useEffect(() => {
    if (financeMock || !memberId) return;
    let stopped = false,
      busy = false;
    async function tick() {
      if (busy || stopped) return;
      busy = true;
      try {
        const prefix = `moamoa:api:private:${memberId}:`;
        for (const key of Object.keys(localStorage).filter((key) => key.startsWith(prefix))) {
          const id = Number(key.slice(prefix.length));
          // One failed auction must not block reveals for the others.
          try {
            const result = await revealSavedCommit(memberId!, id, true);
            if (result) await refreshFinance(client);
          } catch (cause) {
            if (!stopped) setError(`경매 ${id} 입찰 공개 실패: ${financeError(cause)}`);
          }
        }
      } catch (cause) {
        if (!stopped) setError(financeError(cause));
      } finally {
        busy = false;
      }
    }
    const timer = setInterval(() => void tick(), 1000);
    void tick();
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [memberId, client]);
  return error ? (
    <div
      role="alert"
      className="fixed bottom-4 left-4 z-50 max-w-lg rounded-xl bg-ivory p-4 text-red-dark"
    >
      {error}
    </div>
  ) : null;
}

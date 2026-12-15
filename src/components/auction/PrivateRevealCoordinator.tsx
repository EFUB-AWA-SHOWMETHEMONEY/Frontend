'use client';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useMyInfo } from '@/hooks/useMyInfo';
import { auctionApi } from '@/api/auction';
import { financeError, financeMock, refreshFinance, serverTime } from '@/api/finance';
import { readCommit, saveCommit } from '@/utils/privateBid';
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
          const task = async () => {
            const vault = readCommit(memberId!, id),
              active = vault.active;
            if (
              !active ||
              vault.pending ||
              active.state !== 'confirmed' ||
              !vault.commitDeadline ||
              !vault.revealDeadline
            )
              return;
            const now = Date.now();
            if (now < serverTime(vault.commitDeadline) || now >= serverTime(vault.revealDeadline))
              return;
            saveCommit(memberId!, id, { ...vault, active: { ...active, state: 'revealing' } });
            try {
              await auctionApi.reveal(id, active.amount, active.salt);
              saveCommit(memberId!, id, { ...vault, active: { ...active, state: 'revealed' } });
              await refreshFinance(client);
            } catch (cause) {
              if (!stopped) setError(`?? ${id} ?? ?? ?? ??: ${financeError(cause)}`);
            }
          };
          if (navigator.locks)
            await navigator.locks.request(`private-reveal:${memberId}:${id}`, task);
          else await task();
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

import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { financeError, refreshFinance } from '@/api/finance';

/** No automatic retry: a lost response can still represent a committed payment. */
export function useFinanceMutation() {
  const client = useQueryClient();
  const lock = useRef(false);
  const mounted = useRef(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const run = useCallback(async <T,>(action: () => Promise<T>): Promise<T | undefined> => {
    if (lock.current) return undefined;
    lock.current = true;
    setPending(true); setError('');
    try { return await action(); }
    catch (cause) { if (mounted.current) setError(financeError(cause)); return undefined; }
    finally {
      await refreshFinance(client);
      lock.current = false;
      if (mounted.current) setPending(false);
    }
  }, [client]);
  return { run, pending, error, setError };
}

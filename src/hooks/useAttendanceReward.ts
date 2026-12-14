import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { claimAttendance } from '@/api/attendance';
import { ApiError } from '@/api/client';
import { MY_MONEY_QUERY_KEY } from '@/hooks/useMyMoney';
import { authStore } from '@/stores/authStore';

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const todayInKst = () => new Date(Date.now() + KST_OFFSET_MS).toISOString().slice(0, 10);
const msUntilKstMidnight = () => DAY_MS - ((Date.now() + KST_OFFSET_MS) % DAY_MS);

function useKstToday() {
  const [today, setToday] = useState(todayInKst);

  useEffect(() => {
    let timer: number | undefined;
    const refresh = () => {
      setToday(todayInKst());
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, msUntilKstMidnight());
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    timer = window.setTimeout(refresh, msUntilKstMidnight());
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return today;
}

// 로그인 유지 중 날짜가 바뀌어도 받을 수 있도록 로그인이 아닌 KST 날짜 기준으로 하루 한 번 요청
export function useAttendanceReward() {
  const queryClient = useQueryClient();
  const today = useKstToday();
  const attendedOn = useStore(authStore, (state) => state.attendedOn);

  const query = useQuery({
    queryKey: ['attendance', today],
    queryFn: async () => {
      const sessionId = authStore.getState().sessionId;
      const isSameSession = () => authStore.getState().sessionId === sessionId;
      try {
        const result = await claimAttendance();
        if (isSameSession()) {
          authStore.getState().markAttended(today);
          void queryClient.invalidateQueries({ queryKey: MY_MONEY_QUERY_KEY });
        }
        return result;
      } catch (error) {
        if (
          isSameSession() &&
          error instanceof ApiError &&
          error.errorCode === 'ALREADY_RECEIVED_REWARD'
        ) {
          authStore.getState().markAttended(today);
        }
        throw error;
      }
    },
    enabled: attendedOn !== today,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: (failureCount, error) =>
      error instanceof ApiError && error.errorCode === 'RESOURCE_BUSY' && failureCount < 2,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  return { today, rewarded: query.isSuccess };
}

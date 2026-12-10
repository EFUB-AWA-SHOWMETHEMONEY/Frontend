import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useStore } from 'zustand';
import { claimAttendance } from '@/api/attendance';
import { ApiError } from '@/api/client';
import { MY_MONEY_QUERY_KEY } from '@/hooks/useMyMoney';
import { authStore } from '@/stores/authStore';

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const todayInKst = () => new Date(Date.now() + KST_OFFSET_MS).toISOString().slice(0, 10);

// 로그인 유지 중 날짜가 바뀌어도 받을 수 있도록 로그인이 아닌 KST 날짜 기준으로 하루 한 번 요청
export function useAttendanceReward() {
  const queryClient = useQueryClient();
  const [today] = useState(todayInKst);
  const attendedOn = useStore(authStore, (state) => state.attendedOn);

  return useQuery({
    queryKey: ['attendance', today],
    queryFn: async () => {
      try {
        const result = await claimAttendance();
        authStore.getState().markAttended(today);
        void queryClient.invalidateQueries({ queryKey: MY_MONEY_QUERY_KEY });
        return result;
      } catch (error) {
        if (error instanceof ApiError && error.errorCode === 'ALREADY_ATTENDED') {
          authStore.getState().markAttended(today);
        }
        throw error;
      }
    },
    enabled: attendedOn !== today,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { claimAttendance } from '@/api/attendance';
import { MY_MONEY_QUERY_KEY } from '@/hooks/useMyMoney';

// 보상 지급 요청이라 한 번만 보내야 해서, 캐시에 결과를 두고 다시 요청하지 않음
// 이미 받은 날은 409로 실패하므로 data가 없으면 보상 없음
export function useAttendanceReward(enabled: boolean) {
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: ['attendance'],
    queryFn: async () => {
      const result = await claimAttendance();
      void queryClient.invalidateQueries({ queryKey: MY_MONEY_QUERY_KEY });
      return result;
    },
    enabled,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

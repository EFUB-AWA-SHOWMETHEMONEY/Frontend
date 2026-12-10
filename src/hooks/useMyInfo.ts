import { useQuery } from '@tanstack/react-query';
import { fetchMyInfo } from '@/api/member';

export const MY_INFO_QUERY_KEY = ['members', 'me'] as const;

export function useMyInfo() {
  return useQuery({
    queryKey: MY_INFO_QUERY_KEY,
    queryFn: ({ signal }) => fetchMyInfo(signal),
    staleTime: Infinity,
  });
}

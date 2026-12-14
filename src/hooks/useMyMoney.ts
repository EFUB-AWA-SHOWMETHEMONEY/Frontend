import { useQuery } from '@tanstack/react-query';
import { fetchMyMoney } from '@/api/member';

export const MY_MONEY_QUERY_KEY = ['members', 'me', 'money'] as const;

export function useMyMoney() {
  return useQuery({
    queryKey: MY_MONEY_QUERY_KEY,
    queryFn: ({ signal }) => fetchMyMoney(signal),
  });
}

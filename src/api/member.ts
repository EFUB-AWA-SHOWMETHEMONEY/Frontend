import { api } from '@/api/client';
import type { NicknameCheckResponse } from '@/types/member';

export function checkNickname(nickname: string): Promise<NicknameCheckResponse> {
  return api.get<NicknameCheckResponse>('/api/members/nickname-check', {
    params: { nickname },
  });
}

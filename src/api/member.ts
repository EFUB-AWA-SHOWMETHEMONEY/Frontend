import { api } from '@/api/client';
import type { MyInfoResponse, NicknameCheckResponse } from '@/types/member';

export function checkNickname(nickname: string): Promise<NicknameCheckResponse> {
  return api.get<NicknameCheckResponse>('/api/members/nickname-check', {
    params: { nickname },
  });
}

export function fetchMyInfo(signal?: AbortSignal): Promise<MyInfoResponse> {
  return api.get<MyInfoResponse>('/api/members/me', { signal });
}

import { api } from '@/api/client';
import type {
  MyInfoResponse,
  MyMoneyResponse,
  NicknameCheckResponse,
  UpdateMyInfoRequest,
} from '@/types/member';

export function checkNickname(nickname: string): Promise<NicknameCheckResponse> {
  return api.get<NicknameCheckResponse>('/api/members/nickname-check', {
    params: { nickname },
  });
}

export function fetchMyInfo(signal?: AbortSignal): Promise<MyInfoResponse> {
  return api.get<MyInfoResponse>('/api/members/me', { signal });
}

export function updateMyInfo(body: UpdateMyInfoRequest): Promise<MyInfoResponse> {
  return api.patch<MyInfoResponse>('/api/members/me', body);
}

export function withdraw(): Promise<null> {
  return api.delete<null>('/api/members/me');
}

export function fetchMyMoney(signal?: AbortSignal): Promise<MyMoneyResponse> {
  return api.get<MyMoneyResponse>('/api/members/me/money', { signal });
}

import { useRef, useState } from 'react';
import { checkNickname } from '@/api/member';

export type NicknameCheckStatus = 'idle' | 'pending' | 'available' | 'taken' | 'error';

export const NICKNAME_CHECK_MESSAGES: Partial<
  Record<NicknameCheckStatus, { text: string; tone: 'success' | 'error' }>
> = {
  available: { text: '사용 가능한 닉네임이에요', tone: 'success' },
  taken: { text: '이미 사용 중인 닉네임이에요', tone: 'error' },
  error: { text: '중복확인에 실패했어요. 다시 시도해 주세요', tone: 'error' },
};

export const canRequestNicknameCheck = (status: NicknameCheckStatus) =>
  status === 'idle' || status === 'error';

interface CheckResult {
  value: string;
  status: Exclude<NicknameCheckStatus, 'idle'>;
}

// 가장 마지막 중복 확인 요청의 응답만 반영하고, 그 사이 입력이 바뀌었다면 결과를 보여주지 않음
export function useNicknameCheck(value: string) {
  const [result, setResult] = useState<CheckResult | null>(null);
  const latestRequestId = useRef(0);

  const status: NicknameCheckStatus = result?.value === value ? result.status : 'idle';

  const check = async () => {
    const requestId = ++latestRequestId.current;
    const requested = value;
    setResult({ value: requested, status: 'pending' });
    try {
      const { isDuplicated } = await checkNickname(requested);
      if (requestId !== latestRequestId.current) return;
      setResult({ value: requested, status: isDuplicated ? 'taken' : 'available' });
    } catch {
      if (requestId !== latestRequestId.current) return;
      setResult({ value: requested, status: 'error' });
    }
  };

  // 확인 후 다른 사용자가 먼저 가입해 409를 받은 경우, 그 사이 다른 닉네임을 확인했다면 그 결과는 유지
  const markTaken = (taken: string) => {
    if (result && result.value !== taken) return;
    latestRequestId.current++;
    setResult({ value: taken, status: 'taken' });
  };

  return { status, check, markTaken };
}

import { useState } from 'react';
import { checkNickname } from '@/api/member';

export type NicknameCheckStatus = 'idle' | 'pending' | 'available' | 'taken' | 'error';

interface CheckResult {
  value: string;
  status: Exclude<NicknameCheckStatus, 'idle'>;
}

// 중복 확인 응답을 기다리는 사이에 입력이 바뀌었을 경우, 해당 응답 자동 무시
export function useNicknameCheck(value: string) {
  const [result, setResult] = useState<CheckResult | null>(null);

  const status: NicknameCheckStatus = result?.value === value ? result.status : 'idle';

  const check = async () => {
    const requested = value;
    setResult({ value: requested, status: 'pending' });
    try {
      const { isDuplicated } = await checkNickname(requested);
      setResult((prev) =>
        prev?.value === requested
          ? { value: requested, status: isDuplicated ? 'taken' : 'available' }
          : prev,
      );
    } catch {
      setResult((prev) =>
        prev?.value === requested ? { value: requested, status: 'error' } : prev,
      );
    }
  };

  // 확인 후 다른 사용자가 먼저 가입해 409를 받은 경우
  const markTaken = (taken: string) => setResult({ value: taken, status: 'taken' });

  return { status, check, markTaken };
}

import { useMutation } from '@tanstack/react-query';
import { ApiError } from '@/api/client';
import { withdraw } from '@/api/member';
import { useClearSession } from '@/hooks/useClearSession';
import { resetMemberStore } from '@/stores/memberStore';

export function useWithdraw() {
  const clearSession = useClearSession();
  const finishWithdraw = () => {
    void resetMemberStore();
    clearSession();
  };

  return useMutation({
    mutationFn: withdraw,
    onSuccess: finishWithdraw,
    onError: (error) => {
      // 이미 삭제된 회원이면 탈퇴된 것과 같으므로 탈퇴 완료로 처리
      if (error instanceof ApiError && error.errorCode === 'MEMBER_NOT_FOUND') finishWithdraw();
    },
  });
}

export function getWithdrawErrorMessage(error: Error) {
  if (error instanceof ApiError && error.errorCode === 'WITHDRAWAL_NOT_ALLOWED') {
    return '진행 중인 경매나 거래가 있어 탈퇴할 수 없어요';
  }
  return '탈퇴에 실패했어요. 다시 시도해 주세요';
}

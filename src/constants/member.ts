export const mockMemberAccount = {
  // 개발 테스트용: NEXT_PUBLIC_MOCK_BALANCE로 초기 Mock 잔액 지정 (저장된 Mock 원장이 없을 때만 적용)
  balance: Number(process.env.NEXT_PUBLIC_MOCK_BALANCE) || 1000,
  savings: 2500,
};

/** 개발 Mock 모드 자동 로그인 계정. mock-server/store.ts의 TEST_MEMBER와 같아야 함. */
export const DEV_MOCK_LOGIN =
  process.env.NODE_ENV === 'production' ? null : { loginId: 'test', password: 'test1234' };

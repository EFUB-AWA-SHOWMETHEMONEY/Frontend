/** Stable identity, intentionally independent of the member's display nickname. */
export const MOCK_AUCTION_MEMBER_ID = 'mock-member-001';
/** Temporary chat policy, measured in UTF-16 code units like HTML maxLength. */
export const AUCTION_CHAT_MAX_LENGTH = 100;

/** Demo configuration only, not a confirmed production auction duration. */
// 개발 테스트용: NEXT_PUBLIC_MOCK_AUCTION_SECONDS로 단축 가능
export const MOCK_AUCTION_DURATION_MS =
  (Number(process.env.NEXT_PUBLIC_MOCK_AUCTION_SECONDS) || 5 * 60) * 1000;
export const MOCK_AUCTION_CLOCK_START = '2026-11-14T14:00:00+09:00';

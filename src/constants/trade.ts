import { PIXELATED_ITEM_DIR, type CharacterItemKey, type Species } from '@/constants/character';

export interface TradeItem {
  key: CharacterItemKey;
  name: string;
}

export interface TradeOffer {
  item: TradeItem | null;
  coin: number | null;
}

/**
 * PENDING 수락 대기, ACCEPTED 수락되어 진행 중, SUCCESS 완료(성공),
 * FAILED 완료(실패: 거절, 취소), EXPIRED 일정 시간 응답이 없어 요청 만료
 */
export type TradeStatus = 'PENDING' | 'ACCEPTED' | 'SUCCESS' | 'FAILED' | 'EXPIRED';

// 거래 API가 없어서 상대방 반응을 유저별로 정해둔 대로 흉내 냄
export type TradeScenario = 'complete' | 'reject' | 'cancel' | 'expire';

export interface TradeUser {
  id: number;
  nickname: string;
  species: Species;
  scenario: TradeScenario;
  offer: TradeOffer;
}

export interface TradeResult {
  partner: TradeUser;
  sent: TradeOffer;
  received: TradeOffer;
}

export interface TradeChatMessage {
  id: number;
  mine: boolean;
  text: string;
  time: string;
}

/** 물건과 가격을 모두 입력해야 거래 완료를 누를 수 있음. 가격은 0도 입력으로 봄 */
export const isOfferComplete = (offer: TradeOffer) => offer.item !== null && offer.coin !== null;

export const tradeItemImage = (key: CharacterItemKey) => `${PIXELATED_ITEM_DIR}/${key}.svg`;

const SUNGLASSES: TradeItem = { key: 'glasses-sun', name: '선글라스' };

export const TRADE_USERS: TradeUser[] = [
  {
    id: 1,
    nickname: 'MO모아',
    species: 'mouse',
    scenario: 'reject',
    offer: { item: null, coin: null },
  },
  {
    id: 2,
    nickname: '모아',
    species: 'rabbit',
    scenario: 'complete',
    offer: { item: SUNGLASSES, coin: 0 },
  },
  {
    id: 3,
    nickname: '모아용',
    species: 'dragon',
    scenario: 'cancel',
    offer: { item: { key: 'hat-crown', name: '왕관' }, coin: 100 },
  },
  {
    id: 4,
    nickname: '머니멍',
    species: 'dog',
    scenario: 'expire',
    offer: { item: { key: 'glasses-round', name: '동그란 안경' }, coin: 300 },
  },
];

// 광장 알림으로 거래를 요청해오는 유저
export const INCOMING_TRADE_USER = TRADE_USERS[1];

export const MY_TRADE_ITEMS: TradeItem[] = [
  { key: 'hat-straw', name: '밀짚모자' },
  SUNGLASSES,
  { key: 'ribbon-bow', name: '리본 헤어핀' },
];

export const TRADE_CHAT_MESSAGES: TradeChatMessage[] = [
  { id: 1, mine: true, text: '안녕하세요!', time: '19:22' },
  { id: 2, mine: false, text: '안녕하세요!', time: '19:30' },
  { id: 3, mine: false, text: '혹시 밀짚모자 있으세요?', time: '19:30' },
  { id: 4, mine: true, text: '네, 밀짚모자, 선글라스,\n리본 헤어핀 있어요.', time: '19:32' },
];

// 상대방이 움직이기까지 걸리는 시간
export const TRADE_TIMING = {
  response: 1500,
  offer: 2000,
  confirm: 4000,
  cancel: 4000,
  // 보낸 요청이 만료되기까지 걸리는 시간.
  expire: 5000,
  // 광장 알림으로 받은 요청을 거래장에서 볼 수 있는 시간
  incoming: 60000,
} as const;

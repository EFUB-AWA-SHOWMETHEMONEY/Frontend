export interface NicknameCheckResponse {
  isDuplicated: boolean;
}

export interface MemberProfile {
  name: string;
  nickname: string;
  age: number;
}

export interface MyEquippedItem {
  itemId: number;
  itemCode: string;
  imageUrl: string | null;
}

export interface UpdateMyInfoRequest {
  nickname?: string;
  age?: number;
}

export interface MyMoneyResponse {
  memberId: number;
  money: number;
}

export interface MyInfoResponse extends MemberProfile {
  memberId: number;
  alarm: boolean;
  equippedItemList: MyEquippedItem[];
}

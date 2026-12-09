import { hydrateMemberStore, memberStore } from '@/stores/memberStore';
import { notificationStore } from '@/stores/notificationStore';

// 같은 브라우저에서 다른 계정으로 로그인해도 이전 계정의 정보가 보이지 않도록 초기화
export function clearMemberData() {
  notificationStore.getState().reset();
  void hydrateMemberStore().then(() => memberStore.getState().resetProfile());
}

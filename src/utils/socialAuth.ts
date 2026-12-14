import { API_URL } from '@/api/client';

// 카카오 인증과 회원 확인은 백엔드가 처리하고, 끝나면 /auth/callback /signup/social /login?error= 로 돌려보냄
export const getKakaoLoginUrl = () => `${API_URL}/oauth2/authorization/kakao`;

let loginNotice: string | null = null;
export const setLoginNotice = (message: string) => {
  loginNotice = message;
};
export const getLoginNotice = () => loginNotice;
export const clearLoginNotice = () => {
  loginNotice = null;
};

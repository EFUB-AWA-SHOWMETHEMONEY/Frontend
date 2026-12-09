const KAKAO_AUTHORIZE_URL = 'https://kauth.kakao.com/oauth/authorize';

const STATE_KEY = 'moamoa-oauth-state';
const REGISTER_TOKEN_KEY = 'moamoa-register-token';

// http로 접속한 기기에서도 되는 방식 사용
function createState(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

export function getKakaoAuthorizeUrl(): string | null {
  const clientId = process.env.NEXT_PUBLIC_KAKAO_CLIENT_ID;
  const redirectUri = process.env.NEXT_PUBLIC_KAKAO_REDIRECT_URI;
  const state = createState();

  // 개발 환경에서 카카오 키가 없으면 카카오를 거치지 않고 목 서버용 인가코드로 콜백 이동
  if (!clientId && process.env.NODE_ENV === 'development') {
    sessionStorage.setItem(STATE_KEY, state);
    return `/oauth/kakao/callback?${new URLSearchParams({ code: 'mock-kakao', state })}`;
  }
  if (!clientId || !redirectUri) return null;

  sessionStorage.setItem(STATE_KEY, state);
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    state,
  });
  return `${KAKAO_AUTHORIZE_URL}?${params}`;
}

export function consumeOAuthState(state: string | null): boolean {
  const saved = sessionStorage.getItem(STATE_KEY);
  sessionStorage.removeItem(STATE_KEY);
  return saved !== null && saved === state;
}

export const getRegisterToken = () => sessionStorage.getItem(REGISTER_TOKEN_KEY);
export const setRegisterToken = (token: string) =>
  sessionStorage.setItem(REGISTER_TOKEN_KEY, token);
export const clearRegisterToken = () => sessionStorage.removeItem(REGISTER_TOKEN_KEY);

let loginNotice: string | null = null;
export const setLoginNotice = (message: string) => {
  loginNotice = message;
};
export const getLoginNotice = () => loginNotice;
export const clearLoginNotice = () => {
  loginNotice = null;
};

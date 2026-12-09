export interface SignupRequest {
  loginId: string;
  password: string;
  nickname: string;
  age: number;
  name: string;
}

export interface LoginRequest {
  loginId: string;
  password: string;
}

export interface ReissueResponse {
  accessToken: string;
  expiresIn: number;
  expiresAt: string;
}

export interface AuthTokenResponse extends ReissueResponse {
  memberId: number;
  nickname: string;
}

export type SocialProvider = 'KAKAO';

export interface SocialLoginRequest {
  provider: SocialProvider;
  authorizationCode: string;
}

export type SocialLoginResponse =
  ({ isNewUser: false } & AuthTokenResponse) | { isNewUser: true; registerToken: string };

export interface SocialSignupRequest {
  registerToken: string;
  nickname: string;
  age: number;
  name: string;
}

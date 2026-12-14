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

// 가입 토큰은 쿠키로 전달됨
export interface SocialSignupRequest {
  nickname: string;
  age: number;
  name: string;
}

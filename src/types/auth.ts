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

export interface AuthTokenResponse {
  memberId: number;
  nickname: string;
  accessToken: string;
  expiresIn: number;
  expiresAt: string;
}

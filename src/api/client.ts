import axios, { type AxiosRequestConfig } from 'axios';
import { authStore } from '@/stores/authStore';
import type { ApiFailure, ApiResponse } from '@/types/api';
import type { ReissueResponse } from '@/types/auth';
import { getAccessToken } from '@/utils/token';

declare module 'axios' {
  interface InternalAxiosRequestConfig {
    _retried?: boolean;
  }
}

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'development' ? 'http://localhost:4000' : '');

const DEFAULT_ERROR_MESSAGE = '요청에 실패했어요. 잠시 후 다시 시도해 주세요.';

const ACCESS_TOKEN_EXPIRED_CODES = ['EXPIRED_ACCESS_TOKEN'];

export class ApiError extends Error {
  readonly status: number;
  readonly errorCode: string;

  constructor(status: number, errorCode: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errorCode = errorCode;
  }
}

function isApiFailure(body: unknown): body is ApiFailure {
  return (
    typeof body === 'object' &&
    body !== null &&
    (body as ApiFailure).success === false &&
    typeof (body as ApiFailure).message === 'string'
  );
}

function toApiError(error: unknown): unknown {
  if (axios.isCancel(error) || !axios.isAxiosError(error)) return error;

  const { response } = error;
  if (!response) return new ApiError(0, 'NETWORK_ERROR', '서버에 연결할 수 없어요.');
  if (isApiFailure(response.data)) {
    const { errorCode, message } = response.data;
    return new ApiError(response.status, errorCode || 'UNKNOWN_ERROR', message);
  }
  return new ApiError(response.status, 'UNKNOWN_ERROR', DEFAULT_ERROR_MESSAGE);
}

const bearer = (token: string) => `Bearer ${encodeURIComponent(token)}`;

type SessionExpiredHandler = (message?: string) => void;

let onSessionExpired: SessionExpiredHandler = () => {};

export function setSessionExpiredHandler(handler: SessionExpiredHandler) {
  onSessionExpired = handler;
}

// 토큰을 지우고 다시 로그인하도록 안내
export function expireSession(message?: string) {
  authStore.getState().clearAccessToken();
  onSessionExpired(message);
}

const reissueClient = axios.create({ baseURL: API_URL, withCredentials: true });

let reissuing: Promise<void> | null = null;

// 같은 브라우저의 다른 탭과도 재발급이 겹치지 않도록 Web Locks로 순서대로 실행
async function runExclusive(task: () => Promise<void>): Promise<void> {
  if (typeof navigator === 'undefined' || !('locks' in navigator)) return task();
  await navigator.locks.request('moamoa-reissue', task);
}

export function reissueAccessToken(): Promise<void> {
  const expiredToken = getAccessToken();
  reissuing ??= runExclusive(async () => {
    // 기다리는 사이 다른 탭이 재발급했고 아직 유효하다면 저장된 새 토큰을 그대로 사용
    await authStore.persist.rehydrate();
    const { accessToken: latestToken, expiresAt } = authStore.getState();
    if (latestToken && latestToken !== expiredToken && expiresAt && expiresAt > Date.now()) return;

    const { data: body } =
      await reissueClient.post<ApiResponse<ReissueResponse>>('/api/auth/reissue');
    if (!body.success) throw new ApiError(200, body.errorCode, body.message);
    authStore.getState().setAccessToken(body.data.accessToken, body.data.expiresIn);
  })
    .catch((error: unknown) => {
      const apiError = toApiError(error);
      // 네트워크 오류 등은 로그인 유지, Refresh Token 자체가 거절된 경우만 로그아웃
      if (apiError instanceof ApiError && apiError.status === 401) expireSession();
      throw apiError;
    })
    .finally(() => {
      reissuing = null;
    });
  return reissuing;
}

export const apiClient = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = bearer(token);
  return config;
});

apiClient.interceptors.response.use(undefined, async (error: unknown) => {
  const apiError = toApiError(error);
  const config = axios.isAxiosError(error) ? error.config : undefined;
  const isExpired =
    apiError instanceof ApiError && ACCESS_TOKEN_EXPIRED_CODES.includes(apiError.errorCode);
  if (!config || config._retried || !isExpired) throw apiError;

  config._retried = true;
  const token = getAccessToken();
  if (!token || config.headers.Authorization === bearer(token)) await reissueAccessToken();
  return apiClient.request(config);
});

async function request<T>(config: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.request<ApiResponse<T>>(config);
  if (response.status === 204) return undefined as T;

  const body = response.data;
  if (!body || body.success !== true) {
    throw new ApiError(
      response.status,
      body?.errorCode || 'INVALID_RESPONSE',
      body?.message || DEFAULT_ERROR_MESSAGE,
    );
  }
  return body.data;
}

export const api = {
  get: <T>(url: string, config?: AxiosRequestConfig) =>
    request<T>({ ...config, method: 'GET', url }),
  post: <T>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
    request<T>({ ...config, method: 'POST', url, data }),
  put: <T>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
    request<T>({ ...config, method: 'PUT', url, data }),
  patch: <T>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
    request<T>({ ...config, method: 'PATCH', url, data }),
  delete: <T>(url: string, config?: AxiosRequestConfig) =>
    request<T>({ ...config, method: 'DELETE', url }),
};

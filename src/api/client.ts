import axios, { type AxiosRequestConfig } from 'axios';
import type { ApiFailure, ApiResponse } from '@/types/api';
import { getAccessToken } from '@/utils/token';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === 'development' ? 'http://localhost:4000' : '');

const DEFAULT_ERROR_MESSAGE = '요청에 실패했어요. 잠시 후 다시 시도해 주세요.';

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
    typeof (body as ApiFailure).errorCode === 'string'
  );
}

export const apiClient = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

apiClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${encodeURIComponent(token)}`;
  return config;
});

apiClient.interceptors.response.use(undefined, (error: unknown) => {
  if (axios.isCancel(error) || !axios.isAxiosError(error)) return Promise.reject(error);

  const { response } = error;
  if (!response) {
    return Promise.reject(new ApiError(0, 'NETWORK_ERROR', '서버에 연결할 수 없어요.'));
  }
  if (isApiFailure(response.data)) {
    const { errorCode, message } = response.data;
    return Promise.reject(new ApiError(response.status, errorCode, message));
  }
  return Promise.reject(new ApiError(response.status, 'UNKNOWN_ERROR', DEFAULT_ERROR_MESSAGE));
});

async function request<T>(config: AxiosRequestConfig): Promise<T> {
  const response = await apiClient.request<ApiResponse<T>>(config);
  if (response.status === 204) return undefined as T;

  const body = response.data;
  if (!body.success) {
    throw new ApiError(response.status, body.errorCode, body.message);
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

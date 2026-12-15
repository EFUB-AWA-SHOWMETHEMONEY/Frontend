export interface ApiSuccess<T> {
  success: true;
  data: T;
  message: string;
}

export interface ApiFailure {
  success: false;
  errorCode: string;
  data: null;
  message: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

// TODO: 서비스 정책에 맞게 나이 범위 확정
export const AGE_OPTIONS = Array.from({ length: 30 }, (_, i) => i + 1);

// 영문, 숫자만 사용한 4~20자. 중복은 서버에서 대소문자 구분 없이 판단
export const LOGIN_ID_PATTERN = /^[A-Za-z0-9]{4,20}$/;

// 앞뒤 공백을 뺀 길이 기준
export const NICKNAME_MAX_LENGTH = 10;
export const NAME_MAX_LENGTH = 20;

// 영문, ASCII 특수문자(32자)를 각각 1개 이상 포함한 8~20자 (숫자 허용, 서버 정규식과 동일)
export const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*[!-/:-@[-`{-~])[A-Za-z0-9!-/:-@[-`{-~]{8,20}$/;

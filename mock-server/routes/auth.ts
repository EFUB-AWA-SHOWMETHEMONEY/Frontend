import type {
  AuthTokenResponse,
  LoginRequest,
  ReissueResponse,
  SignupRequest,
  SocialLoginRequest,
  SocialSignupRequest,
} from '../../src/types/auth';
import { clearRefreshCookie, type Ctx, type Route } from '../http';
import {
  accounts,
  createMemberId,
  isNicknameTaken,
  memberIds,
  profiles,
  refreshTokens,
  socialMembers,
} from '../store';
import { isInt, isText } from '../utils';

const REGISTER_TOKEN_PREFIX = 'register:';
let refreshSeq = 0;

// 목업: 액세스 토큰 = 닉네임 (STOMP CONNECT에서 닉네임으로 사용)
function issueTokens(ctx: Ctx, memberId: number, nickname: string): ReissueResponse {
  const refreshToken = `refresh-${memberId}-${++refreshSeq}`;
  refreshTokens.set(memberId, { token: refreshToken, nickname });
  ctx.res.setHeader(
    'Set-Cookie',
    `refreshToken=${refreshToken}; Path=/; HttpOnly; SameSite=Strict; Max-Age=1209600`,
  );
  const expiresIn = 3600;
  return {
    accessToken: nickname,
    expiresIn,
    expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString().slice(0, 19),
  };
}

function sendAuthToken(
  ctx: Ctx,
  status: number,
  memberId: number,
  nickname: string,
  message: string,
  extra: Record<string, unknown> = {},
) {
  ctx.ok(
    {
      ...extra,
      memberId,
      nickname,
      ...issueTokens(ctx, memberId, nickname),
    } satisfies AuthTokenResponse,
    message,
    status,
  );
}

function registerMember(nickname: string, name: unknown, age: unknown) {
  const memberId = createMemberId();
  memberIds.set(nickname, memberId);
  if (isText(name) && isInt(age)) profiles.set(memberId, { name, age });
  return memberId;
}

export const authRoutes: Route[] = [
  {
    method: 'POST',
    path: '/api/auth/logout',
    handle: (ctx) => {
      const token = ctx.authenticate();
      if (token === null) return;
      const memberId = memberIds.get(token);
      if (memberId !== undefined) refreshTokens.delete(memberId);
      clearRefreshCookie(ctx.res);
      ctx.ok(null, '로그아웃 요청이 성공했습니다.');
    },
  },
  {
    method: 'POST',
    path: '/api/auth/reissue',
    handle: (ctx) => {
      const refreshToken = ctx.req.headers.cookie?.match(/(?:^|;\s*)refreshToken=([^;]+)/)?.[1];
      if (!refreshToken) {
        return ctx.fail(401, 'REFRESH_TOKEN_REQUIRED', 'Refresh Token이 필요합니다.');
      }
      const memberId = Number(refreshToken.split('-')[1]);
      const saved = refreshTokens.get(memberId);
      // 회전으로 폐기됐거나 다른 기기 로그인으로 덮어쓴 토큰 포함
      if (!saved || saved.token !== refreshToken) {
        return ctx.fail(401, 'INVALID_REFRESH_TOKEN', '유효하지 않은 Refresh Token입니다.');
      }
      ctx.ok(issueTokens(ctx, memberId, saved.nickname), '토큰 재발급 요청이 성공했습니다.');
    },
  },
  {
    method: 'POST',
    path: '/api/auth/login',
    handle: (ctx) =>
      ctx.readJson<LoginRequest>(({ loginId, password }) => {
        if (!isText(loginId) || !isText(password)) {
          return ctx.fail(
            400,
            'BAD_REQUEST',
            !isText(loginId) ? 'loginId: 아이디는 필수입니다.' : 'password: 비밀번호는 필수입니다.',
          );
        }
        const account = accounts.get(loginId.toLowerCase());
        if (!account || account.password !== password) {
          return ctx.fail(401, 'INVALID_CREDENTIALS', '아이디 또는 비밀번호가 올바르지 않습니다.');
        }
        sendAuthToken(ctx, 200, account.memberId, account.nickname, '로그인 요청이 성공했습니다.');
      }),
  },
  {
    method: 'POST',
    path: '/api/auth/social/login',
    handle: (ctx) =>
      ctx.readJson<SocialLoginRequest>(({ provider, authorizationCode }) => {
        if (!isText(provider) || !isText(authorizationCode)) {
          return ctx.fail(
            400,
            'BAD_REQUEST',
            !isText(provider)
              ? 'provider: 소셜 로그인 구분은 필수입니다.'
              : 'authorizationCode: 인가코드는 필수입니다.',
          );
        }
        if (provider !== 'KAKAO') {
          return ctx.fail(400, 'UNSUPPORTED_PROVIDER', '지원하지 않는 소셜 로그인입니다.');
        }
        if (authorizationCode === 'invalid') {
          return ctx.fail(401, 'INVALID_AUTHORIZATION_CODE', '유효하지 않은 인가코드입니다.');
        }
        const member = socialMembers.get(authorizationCode);
        if (member) {
          return sendAuthToken(
            ctx,
            200,
            member.memberId,
            member.nickname,
            '소셜 로그인 요청이 성공했습니다.',
            { isNewUser: false },
          );
        }
        ctx.ok(
          { isNewUser: true, registerToken: `${REGISTER_TOKEN_PREFIX}${authorizationCode}` },
          '소셜 로그인 요청이 성공했습니다.',
        );
      }),
  },
  {
    method: 'POST',
    path: '/api/auth/social/signup',
    handle: (ctx) =>
      ctx.readJson<SocialSignupRequest>(({ registerToken, nickname, name, age }) => {
        if (!isText(registerToken) || !isText(nickname)) {
          return ctx.fail(
            400,
            'BAD_REQUEST',
            !isText(registerToken)
              ? 'registerToken: 가입 토큰은 필수입니다.'
              : 'nickname: 닉네임은 필수입니다.',
          );
        }
        if (!registerToken.startsWith(REGISTER_TOKEN_PREFIX)) {
          return ctx.fail(401, 'INVALID_REGISTER_TOKEN', '유효하지 않거나 만료된 가입 토큰입니다.');
        }
        const socialId = registerToken.slice(REGISTER_TOKEN_PREFIX.length);
        if (socialMembers.has(socialId)) {
          return ctx.fail(409, 'ALREADY_REGISTERED', '이미 가입된 소셜 계정입니다.');
        }
        if (isNicknameTaken(nickname)) {
          return ctx.fail(409, 'DUPLICATE_NICKNAME', '이미 사용 중인 닉네임입니다.');
        }
        const memberId = registerMember(nickname, name, age);
        socialMembers.set(socialId, { memberId, nickname });
        sendAuthToken(ctx, 201, memberId, nickname, '소셜 회원가입 요청이 성공했습니다.');
      }),
  },
  {
    method: 'POST',
    path: '/api/auth/signup',
    handle: (ctx) =>
      ctx.readJson<SignupRequest>(({ loginId, password = '', nickname, name, age }) => {
        if (!isText(loginId) || !isText(nickname) || typeof password !== 'string') {
          return ctx.fail(
            400,
            'BAD_REQUEST',
            !isText(loginId)
              ? 'loginId: 아이디는 필수입니다.'
              : !isText(nickname)
                ? 'nickname: 닉네임은 필수입니다.'
                : 'password: 비밀번호는 문자열이어야 합니다.',
          );
        }
        if (accounts.has(loginId.toLowerCase())) {
          return ctx.fail(409, 'DUPLICATE_LOGIN_ID', '이미 사용 중인 아이디입니다.');
        }
        if (isNicknameTaken(nickname)) {
          return ctx.fail(409, 'DUPLICATE_NICKNAME', '이미 사용 중인 닉네임입니다.');
        }
        const memberId = registerMember(nickname, name, age);
        accounts.set(loginId.toLowerCase(), { password, memberId, nickname });
        sendAuthToken(ctx, 201, memberId, nickname, '회원가입 요청이 성공했습니다.');
      }),
  },
];

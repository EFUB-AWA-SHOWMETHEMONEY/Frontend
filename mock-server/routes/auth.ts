import type {
  AuthTokenResponse,
  LoginRequest,
  ReissueResponse,
  SignupRequest,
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
// 목업: 카카오를 거치지 않고 항상 같은 카카오 계정으로 로그인한 것으로 처리
const MOCK_SOCIAL_ID = 'mock-kakao';
const FRONT_URL = process.env.FRONT_URL || 'http://localhost:3000';
let refreshSeq = 0;

function readCookie(ctx: Ctx, name: string) {
  return ctx.req.headers.cookie?.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`))?.[1];
}

function appendCookie(ctx: Ctx, cookie: string) {
  const current = ctx.res.getHeader('Set-Cookie');
  const cookies = Array.isArray(current) ? current : current ? [String(current)] : [];
  ctx.res.setHeader('Set-Cookie', [...cookies, cookie]);
}

function redirect(ctx: Ctx, path: string) {
  ctx.res.writeHead(302, { Location: `${FRONT_URL}${path}` }).end();
}

// 목업: 액세스 토큰 = 닉네임 (STOMP CONNECT에서 닉네임으로 사용)
function issueTokens(ctx: Ctx, memberId: number, nickname: string): ReissueResponse {
  const refreshToken = `refresh-${memberId}-${++refreshSeq}`;
  refreshTokens.set(memberId, { token: refreshToken, nickname });
  appendCookie(
    ctx,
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
      const refreshToken = readCookie(ctx, 'refreshToken');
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
          return ctx.badRequest(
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
    method: 'GET',
    path: '/oauth2/authorization/kakao',
    handle: (ctx) => {
      // 목업: ?error=코드 로 실패 리다이렉트 테스트
      const error = ctx.searchParams.get('error');
      if (error) return redirect(ctx, `/login?error=${encodeURIComponent(error)}`);
      const member = socialMembers.get(MOCK_SOCIAL_ID);
      if (member) {
        issueTokens(ctx, member.memberId, member.nickname);
        return redirect(ctx, '/auth/callback');
      }
      appendCookie(
        ctx,
        `registerToken=${REGISTER_TOKEN_PREFIX}${MOCK_SOCIAL_ID}; Path=/; HttpOnly; SameSite=Lax; Max-Age=600`,
      );
      redirect(ctx, '/signup/social');
    },
  },
  {
    method: 'POST',
    path: '/api/auth/social/signup',
    handle: (ctx) =>
      ctx.readJson<SocialSignupRequest>(({ nickname, name, age }) => {
        if (!isText(nickname)) return ctx.badRequest('nickname: 닉네임은 필수입니다.');
        const registerToken = readCookie(ctx, 'registerToken');
        if (!registerToken?.startsWith(REGISTER_TOKEN_PREFIX)) {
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
        appendCookie(ctx, 'registerToken=; Path=/; HttpOnly; Max-Age=0');
        sendAuthToken(ctx, 201, memberId, nickname, '소셜 회원가입 요청이 성공했습니다.');
      }),
  },
  {
    method: 'POST',
    path: '/api/auth/signup',
    handle: (ctx) =>
      ctx.readJson<SignupRequest>(({ loginId, password = '', nickname, name, age }) => {
        if (!isText(loginId) || !isText(nickname) || typeof password !== 'string') {
          return ctx.badRequest(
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

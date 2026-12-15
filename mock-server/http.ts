import type { IncomingMessage, ServerResponse } from 'node:http';
import type { ApiResponse } from '../src/types/api';
import { EXPIRED_ACCESS_TOKEN, memberIds } from './store';
import { parseJsonObject } from './utils';

export interface Ctx {
  req: IncomingMessage;
  res: ServerResponse;
  searchParams: URLSearchParams;
  // path의 :name 자리에 들어온 값
  params: Record<string, string>;
  sendJson: (status: number, body: ApiResponse<unknown>) => void;
  ok: (data: unknown, message: string, status?: number) => void;
  fail: (status: number, errorCode: string, message: string) => void;
  badRequest: (message?: string) => void;
  // 목업: Bearer ~ 만 있으면 통과. 통과하면 토큰(=닉네임), 실패하면 401 응답 후 null
  authenticate: () => string | null;
  authMember: () => { token: string; memberId: number } | null;
  readJson: <T>(handle: (body: { [K in keyof T]?: unknown }) => void) => void;
}

export interface Route {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  handle: (ctx: Ctx) => void;
}

export function clearRefreshCookie(res: ServerResponse) {
  res.setHeader(
    'Set-Cookie',
    'refreshToken=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  );
}

function createCtx(
  req: IncomingMessage,
  res: ServerResponse,
  searchParams: URLSearchParams,
  params: Record<string, string>,
): Ctx {
  const sendJson: Ctx['sendJson'] = (status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  const ok: Ctx['ok'] = (data, message, status = 200) =>
    sendJson(status, { success: true, data, message });
  const fail: Ctx['fail'] = (status, errorCode, message) =>
    sendJson(status, { success: false, errorCode, data: null, message });
  const badRequest: Ctx['badRequest'] = (message = '잘못된 요청입니다.') =>
    fail(400, 'BAD_REQUEST', message);

  const authenticate = () => {
    const auth = req.headers.authorization;
    if (!auth?.startsWith('Bearer ')) {
      fail(401, 'ACCESS_TOKEN_REQUIRED', 'Access Token이 필요합니다.');
      return null;
    }
    let token: string;
    try {
      token = decodeURIComponent(auth.slice('Bearer '.length));
    } catch {
      fail(401, 'INVALID_ACCESS_TOKEN', '유효하지 않은 Access Token입니다.');
      return null;
    }
    if (token === EXPIRED_ACCESS_TOKEN) {
      fail(401, 'EXPIRED_ACCESS_TOKEN', '만료된 Access Token입니다.');
      return null;
    }
    return token;
  };

  const authMember = () => {
    const token = authenticate();
    if (token === null) return null;
    const memberId = memberIds.get(token);
    if (memberId === undefined) {
      fail(404, 'MEMBER_NOT_FOUND', '존재하지 않는 회원입니다.');
      return null;
    }
    return { token, memberId };
  };

  const readJson: Ctx['readJson'] = (handle) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      const body = parseJsonObject(raw);
      if (!body) return badRequest();
      runSafely(res, () => handle(body));
    });
  };

  return {
    req,
    res,
    searchParams,
    params,
    sendJson,
    ok,
    fail,
    badRequest,
    authenticate,
    authMember,
    readJson,
  };
}

// 핸들러에서 예외가 나도 서버가 죽지 않도록 500으로 응답
function runSafely(res: ServerResponse, run: () => void) {
  try {
    run();
  } catch (error) {
    console.error('[HTTP 처리 오류]', error);
    if (res.headersSent) return res.end();
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        success: false,
        errorCode: 'INTERNAL_SERVER_ERROR',
        data: null,
        message: '요청 처리 중 오류가 발생했습니다.',
      } satisfies ApiResponse<unknown>),
    );
  }
}

function decodeSegment(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

function matchPath(pattern: string, pathname: string): Record<string, string> | null {
  const expected = pattern.split('/');
  const actual = pathname.split('/');
  if (expected.length !== actual.length) return null;
  const params: Record<string, string> = {};
  for (const [i, segment] of expected.entries()) {
    if (segment.startsWith(':')) {
      const value = actual[i] === '' ? null : decodeSegment(actual[i]);
      if (value === null) return null;
      params[segment.slice(1)] = value;
    } else if (segment !== actual[i]) {
      return null;
    }
  }
  return params;
}

export function createRequestHandler(routes: Route[]) {
  return (req: IncomingMessage, res: ServerResponse) => {
    // withCredentials 요청은 * 대신 요청 origin을 그대로 허용해야 함
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin ?? '*');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') return res.writeHead(204).end();

    const { pathname, searchParams } = new URL(req.url ?? '/', 'http://localhost');
    // 먼저 맞는 라우트가 처리하므로 같은 메서드라면 정적 경로를 :param 경로보다 앞에 둘 것
    for (const route of routes) {
      if (route.method !== req.method) continue;
      const params = matchPath(route.path, pathname);
      if (!params) continue;
      return runSafely(res, () => route.handle(createCtx(req, res, searchParams, params)));
    }
    res.writeHead(404).end();
  };
}

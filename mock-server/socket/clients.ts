import type { WebSocket } from 'ws';
import { STOMP_DEST, type PlazaEvent, type SocketError } from '../../src/types/socket';
import { buildFrame } from './stomp';

export interface Client {
  ws: WebSocket;
  authenticated: boolean; // CONNECT 인증을 통과 여부
  memberId: number;
  nickname: string;
  subscriptions: Map<string, string>;
  inPlaza: boolean;
  lastMoveAt: number;
}

export const clients = new Set<Client>();

let messageSeq = 0;

// 특정 클라이언트가 구독한 주소로 메세지 전송
export function sendTo(client: Client, destination: string, payload: unknown) {
  for (const [subId, dest] of client.subscriptions) {
    if (dest !== destination) continue;
    client.ws.send(
      buildFrame(
        'MESSAGE',
        {
          destination,
          subscription: subId,
          'message-id': String(messageSeq++),
          'content-type': 'application/json',
        },
        JSON.stringify(payload),
      ),
    );
  }
}

// /topic/plaza 브로드캐스트
export function broadcastPlaza(payload: PlazaEvent, { silent = false } = {}) {
  for (const client of clients) sendTo(client, STOMP_DEST.PLAZA_TOPIC, payload);
  if (!silent) console.log('[BROADCAST]', payload.type, JSON.stringify(payload));
}

export function makeError(errorCode: SocketError['errorCode'], message: string): SocketError {
  return { success: false, errorCode, message, data: null };
}

export function sendError(client: Client, errorCode: SocketError['errorCode'], message: string) {
  sendTo(client, STOMP_DEST.ERROR_QUEUE, makeError(errorCode, message));
}

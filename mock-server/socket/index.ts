import type { Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { STOMP_DEST, type SocketError } from '../../src/types/socket';
import { createMemberId, memberIds } from '../store';
import { clients, makeError, sendError, type Client } from './clients';
import { handleChat, handleMove, leavePlaza, syncPlazaPresence } from './plaza';
import { buildFrame, parseFrames, type Frame } from './stomp';
import { onAuctionSend, onAuctionSubscribe, onAuctionUnsubscribe } from '../auction';

// CONNECT 인증 실패: ERROR 프레임을 보내고 연결 종료
function rejectConnect(client: Client, errorCode: SocketError['errorCode'], message: string) {
  const error = makeError(errorCode, message);
  client.ws.send(
    buildFrame(
      'ERROR',
      { message: error.errorCode, 'content-type': 'application/json' },
      JSON.stringify(error),
    ),
  );
  client.ws.close();
}

// STOMP 명령 처리
function handleFrame(client: Client, frame: Frame) {
  const isConnectFrame = frame.command === 'CONNECT' || frame.command === 'STOMP';
  if (!client.authenticated && !isConnectFrame) {
    rejectConnect(client, 'INVALID_STOMP_AUTH_HEADER', 'CONNECT 인증 후에 요청해주세요.');
    return;
  }

  switch (frame.command) {
    case 'CONNECT':
    case 'STOMP': {
      if (client.authenticated) {
        sendError(client, 'BAD_REQUEST', '이미 인증된 연결입니다.');
        return;
      }
      // 현재 목업: "Bearer ~"만 있으면 통과
      const auth = frame.headers['Authorization'] ?? frame.headers['authorization'];
      const token = auth?.replace(/^Bearer\s+/, '').trim();
      if (!auth?.startsWith('Bearer ') || !token) {
        rejectConnect(client, 'INVALID_STOMP_AUTH_HEADER', 'STOMP 인증 헤더가 필요합니다.');
        return;
      }
      try {
        client.nickname = decodeURIComponent(token);
      } catch {
        rejectConnect(client, 'INVALID_ACCESS_TOKEN', '유효하지 않은 Access Token입니다.');
        return;
      }
      if (!memberIds.has(client.nickname)) memberIds.set(client.nickname, createMemberId());
      client.memberId = memberIds.get(client.nickname)!;
      client.authenticated = true;
      client.ws.send(buildFrame('CONNECTED', { version: '1.2', 'heart-beat': '0,0' }));
      console.log(`연결: ${client.nickname}`);
      return;
    }

    case 'SUBSCRIBE': {
      const { id, destination } = frame.headers;
      client.subscriptions.set(id, destination);
      syncPlazaPresence(client);
      onAuctionSubscribe(client, destination);
      return;
    }

    case 'UNSUBSCRIBE': {
      const destination = client.subscriptions.get(frame.headers.id);
      client.subscriptions.delete(frame.headers.id);
      syncPlazaPresence(client);
      if (destination) onAuctionUnsubscribe(client, destination);
      return;
    }

    case 'SEND': {
      const dest = frame.headers.destination;
      try {
        if (dest === STOMP_DEST.PLAZA_MOVE) handleMove(client, frame.body);
        else if (dest === STOMP_DEST.PLAZA_CHAT) handleChat(client, frame.body);
        else onAuctionSend(client, dest, frame.body);
      } catch (error) {
        // 여기 오는 건 예상하지 못한 내부 오류
        console.error(`[SEND 처리 오류] ${dest}`, error);
        sendError(client, 'INTERNAL_SERVER_ERROR', '요청 처리 중 오류가 발생했어요.');
      }
      return;
    }

    case 'DISCONNECT': {
      if (frame.headers.receipt) {
        client.ws.send(buildFrame('RECEIPT', { 'receipt-id': frame.headers.receipt }));
      }
      return;
    }
  }
}

export function attachSocket(server: Server) {
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    handleProtocols: (protocols) => [...protocols][0] ?? false,
  });

  wss.on('connection', (ws) => {
    const client: Client = {
      ws,
      authenticated: false,
      memberId: 0,
      nickname: '',
      subscriptions: new Map(),
      inPlaza: false,
      lastMoveAt: 0,
    };
    clients.add(client);

    ws.on('message', (data) => {
      for (const frame of parseFrames(data.toString())) {
        if (ws.readyState !== WebSocket.OPEN) break;
        handleFrame(client, frame);
      }
    });

    ws.on('error', (error) => {
      console.error(`연결 오류: ${client.nickname || '(미인증)'}`, error.message);
    });

    ws.on('close', () => {
      leavePlaza(client);
      clients.delete(client);
      // 연결 끊김: 구독하던 경매방에서도 빠짐
      const destinations = [...client.subscriptions.values()];
      client.subscriptions.clear();
      for (const destination of destinations) onAuctionUnsubscribe(client, destination);
      if (client.nickname) console.log(`연결 종료: ${client.nickname}`);
    });
  });
}

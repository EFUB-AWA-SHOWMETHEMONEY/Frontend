'use client';
import { Client } from '@stomp/stompjs';
import { createContext, useEffect, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { expireSession, reissueAccessToken } from '@/api/client';
import { authStore } from '@/stores/authStore';
import { getAccessToken } from '@/utils/token';
import type { SocketError, SocketErrorCode } from '@/types/socket';

interface StompContextValue {
  client: Client | null;
  isConnected: boolean;
}

export const StompContext = createContext<StompContextValue | null>(null);

interface StompProviderProps {
  children: React.ReactNode;
}

const IS_DEV = process.env.NODE_ENV === 'development';
const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || (IS_DEV ? 'ws://localhost:4000/ws' : null);

// 다시 연결해도 해결되지 않는 인증 에러라 로그인부터 다시 하도록 안내
const RELOGIN_ERROR_CODES: SocketErrorCode[] = [
  'INVALID_STOMP_AUTH_HEADER',
  'INVALID_ACCESS_TOKEN',
  'MEMBER_NOT_FOUND',
];

// 앱 전체에 STOMP 연결을 1개만 만들어 공유
export default function StompProvider({ children }: StompProviderProps) {
  const [client, setClient] = useState<Client | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const accessToken = useStore(authStore, (state) => state.accessToken);
  const reissuedSinceConnect = useRef(false);

  useEffect(() => {
    // 서버 주소와 인증 토큰이 모두 준비된 경우에만 연결
    if (!SOCKET_URL || !getAccessToken()) {
      if (IS_DEV) console.warn('[STOMP] 소켓 주소나 토큰이 없어 연결하지 않아요.');
      return;
    }

    let active = true;
    const stompClient = new Client({
      brokerURL: SOCKET_URL,
      reconnectDelay: 3000,
      beforeConnect: () => {
        const token = getAccessToken();
        stompClient.connectHeaders = token ? { Authorization: `Bearer ${token}` } : {};
      },

      onConnect: () => {
        if (!active) return;
        reissuedSinceConnect.current = false;
        setClient(stompClient);
        setIsConnected(true);
      },
      onWebSocketClose: () => {
        if (active) setIsConnected(false);
      },
      onStompError: (frame) => {
        let error: SocketError | null = null;
        try {
          error = JSON.parse(frame.body) as SocketError;
        } catch {
          // body가 JSON이 아니면 그대로 둠
        }
        console.error('[STOMP] 연결 거절:', error?.errorCode, error?.message);

        // 같은 토큰으로 재연결해도 다시 거절되므로 모든 인증 오류에서 재연결 중단
        void stompClient.deactivate();

        if (error?.errorCode === 'EXPIRED_ACCESS_TOKEN') {
          if (reissuedSinceConnect.current) return;
          reissuedSinceConnect.current = true;
          reissueAccessToken().catch((e: unknown) => console.error('[STOMP] 토큰 재발급 실패:', e));
          return;
        }
        if (error && RELOGIN_ERROR_CODES.includes(error.errorCode)) {
          expireSession('로그인 정보를 확인할 수 없어요. 다시 로그인해 주세요.');
        }
      },
    });

    stompClient.activate();

    return () => {
      active = false;
      setIsConnected(false);
      setClient(null);
      void stompClient.deactivate();
    };
  }, [accessToken]);

  return <StompContext.Provider value={{ client, isConnected }}>{children}</StompContext.Provider>;
}

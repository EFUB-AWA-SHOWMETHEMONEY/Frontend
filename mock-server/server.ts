import http from 'node:http';
import { auctionRoutes } from './auction';
import { createRequestHandler } from './http';
import { attendanceRoutes } from './routes/attendance';
import { authRoutes } from './routes/auth';
import { inventoryRoutes } from './routes/inventory';
import { memberRoutes } from './routes/members';
import { notificationRoutes } from './routes/notifications';
import { plazaRoutes } from './routes/plaza';
import { attachSocket } from './socket';

// 테스트에서도 같은 서버를 임의 포트로 띄울 수 있도록 생성만 담당
export function createMockServer() {
  const server = http.createServer(
    createRequestHandler([
      ...authRoutes,
      ...memberRoutes,
      ...attendanceRoutes,
      ...notificationRoutes,
      ...inventoryRoutes,
      ...plazaRoutes,
      ...auctionRoutes,
    ]),
  );
  attachSocket(server);
  return server;
}

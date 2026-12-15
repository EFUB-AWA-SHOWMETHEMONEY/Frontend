import http from 'node:http';
import { createRequestHandler } from './http';
import { attendanceRoutes } from './routes/attendance';
import { authRoutes } from './routes/auth';
import { inventoryRoutes } from './routes/inventory';
import { memberRoutes } from './routes/members';
import { notificationRoutes } from './routes/notifications';
import { plazaRoutes } from './routes/plaza';
import { startBots } from './socket/bots';
import { attachSocket } from './socket';

const PORT = Number(process.env.MOCK_PORT || 4000);

const server = http.createServer(
  createRequestHandler([
    ...authRoutes,
    ...memberRoutes,
    ...attendanceRoutes,
    ...notificationRoutes,
    ...inventoryRoutes,
    ...plazaRoutes,
  ]),
);

attachSocket(server);
startBots();

server.listen(PORT, () => {
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : PORT;
  console.log(`목업 서버 실행 중`);
  console.log(`웹소켓: ws://localhost:${port}/ws`);
  console.log(`스냅샷: http://localhost:${port}/api/plaza/participants`);
});

import { PLAZA_HEIGHT, PLAZA_WIDTH, type PlazaParticipant } from '../../src/types/socket';
import { BOT_NICKNAMES, nextSeq, participants } from '../store';
import { broadcastPlaza } from './clients';
import { MOVE_INTERVAL_MS } from './plaza';

interface Bot extends PlazaParticipant {
  targetX: number;
  targetY: number;
}

const randomPos = () => ({
  x: Math.round(40 + Math.random() * (PLAZA_WIDTH - 80)),
  y: Math.round(40 + Math.random() * (PLAZA_HEIGHT - 80)),
});

const BOT_ITEMS = [
  { itemId: 1, itemCode: 'hat-straw', itemImageUrl: '/assets/items/1x/hat-straw.png' },
  { itemId: 3, itemCode: 'glasses-round', itemImageUrl: '/assets/items/1x/glasses-round.png' },
  { itemId: 5, itemCode: 'ribbon-bow', itemImageUrl: '/assets/items/1x/ribbon-bow.png' },
];

const BOT_LINES = [
  '안녕하세요!',
  '오늘 퀴즈 풀었어요?',
  '경매 언제 시작해요?',
  '개발 파이팅',
  '쇼미더머니 파이팅',
];

export function startBots() {
  const bots: Bot[] = BOT_NICKNAMES.map((nickname, i) => {
    const pos = randomPos();
    const target = randomPos();
    return {
      memberId: i + 1,
      nickname,
      equippedItem: BOT_ITEMS[i % BOT_ITEMS.length],
      ...pos,
      targetX: target.x,
      targetY: target.y,
    };
  });

  for (const { memberId, nickname, equippedItem, x, y } of bots) {
    participants.set(memberId, { memberId, nickname, equippedItem, x, y });
  }

  setInterval(() => {
    for (const bot of bots) {
      const dx = bot.targetX - bot.x;
      const dy = bot.targetY - bot.y;
      if (dx === 0 && dy === 0) {
        const next = randomPos();
        bot.targetX = next.x;
        bot.targetY = next.y;
        continue;
      }
      bot.x += Math.sign(dx);
      bot.y += Math.sign(dy);
      const p = participants.get(bot.memberId)!;
      p.x = bot.x;
      p.y = bot.y;
      broadcastPlaza(
        {
          type: 'position_update',
          memberId: bot.memberId,
          x: bot.x,
          y: bot.y,
          seq: nextSeq(bot.memberId),
          ts: Date.now(),
        },
        { silent: true },
      );
    }
  }, MOVE_INTERVAL_MS);

  // 8초마다 랜덤 봇이 채팅
  setInterval(() => {
    const bot = bots[Math.floor(Math.random() * bots.length)];
    broadcastPlaza({
      type: 'chat_message',
      memberId: bot.memberId,
      nickname: bot.nickname,
      text: BOT_LINES[Math.floor(Math.random() * BOT_LINES.length)],
      ts: Date.now(),
    });
  }, 8000);
}

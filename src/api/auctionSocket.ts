/**
 * Provisional STOMP contract (2026-11-23 decisions + inferred payloads), isolated here until
 * the backend publishes the auction WebSocket contract. Change names/paths only in this file.
 */
export const auctionSocket = {
  topic: (id: number) => `/topic/auctions/${id}`,
  chat: (id: number) =>
    (process.env.NEXT_PUBLIC_AUCTION_CHAT_DESTINATION || '/app/auctions/{auctionId}/chat').replace(
      '{auctionId}',
      String(id),
    ),
  chatBody: (text: string) => JSON.stringify({ text }),
  events: {
    joined: 'user_joined',
    left: 'user_left',
    opened: 'auction_opened',
    bid: 'bid_accepted',
    closed: 'auction_closed',
    chat: 'auction_chat',
  },
} as const;

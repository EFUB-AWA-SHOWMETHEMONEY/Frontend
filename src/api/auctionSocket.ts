/** Provisional SEND contract, isolated here until backend confirmation. */
export const auctionSocket = {
  topic: (id: number) => `/topic/auctions/${id}`,
  chat: (id: number) =>
    (process.env.NEXT_PUBLIC_AUCTION_CHAT_DESTINATION || '/app/auctions/{auctionId}/chat').replace(
      '{auctionId}',
      String(id),
    ),
  chatBody: (text: string) => JSON.stringify({ text }),
};

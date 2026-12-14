'use client';

import type { ReactNode } from 'react';
import { AUCTION_DESIGN_WIDTH, AUCTION_DESIGN_HEIGHT } from '@/constants/auction';
import { useScaledViewport } from '@/hooks/useScaledViewport';

export default function AuctionViewport({ children }: { children: ReactNode }) {
  const { viewportRef, contentRef } = useScaledViewport({
    width: AUCTION_DESIGN_WIDTH,
    height: AUCTION_DESIGN_HEIGHT,
    lockScroll: true,
  });
  return (
    <div ref={viewportRef} className="fixed inset-0 overflow-hidden bg-[#292134]">
      <div
        ref={contentRef}
        className="invisible absolute top-0 left-1/2 h-[1080px] w-[1920px] origin-top bg-[linear-gradient(#0000004d,#0000004d),url('/assets/backgrounds/auction-bg.webp')] bg-cover bg-center font-jua [&>header]:absolute [&>header]:inset-x-0 [&>header]:top-10 [&>header]:my-0"
      >
        {children}
      </div>
    </div>
  );
}

'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import Header from './Header';
import PrivateRevealCoordinator from '@/components/auction/PrivateRevealCoordinator';
import { financeMock } from '@/api/finance';
import { useStore } from 'zustand';
import { memberStore } from '@/stores/memberStore';
import DesignViewport, { HeaderZoomContext } from './DesignViewport';
import AuctionViewport from '@/components/auction/AuctionViewport';
import { useMyInfo } from '@/hooks/useMyInfo';
import { useMyMoney } from '@/hooks/useMyMoney';
import { hydrateMemberStore } from '@/stores/memberStore';
import { useQuizStore } from '@/stores/quizStore';
import { dailyQuiz } from '@/constants/quiz';

// 1920x1080 공통 틀(DesignViewport)을 쓰는 페이지와 틀 바깥 배경
const DESIGN_PAGES: Record<string, { className?: string; upscale?: boolean }> = {
  '/': { className: 'bg-plaza-grass', upscale: true },
  '/bank': {
    className:
      "bg-[linear-gradient(rgba(0,0,0,0.3),rgba(0,0,0,0.3)),url('/assets/backgrounds/bank-bg.svg')] bg-cover bg-center bg-no-repeat has-[dialog[open]]:bg-[url('/assets/backgrounds/bank-bg.svg')]",
  },
  '/my-home': {
    className:
      "bg-[linear-gradient(rgba(0,0,0,0.3),rgba(0,0,0,0.3)),url('/assets/backgrounds/my-home-bg.webp')] bg-cover bg-top [image-rendering:pixelated]",
  },
  '/trade': {
    className:
      "bg-[linear-gradient(rgba(0,0,0,0.3),rgba(0,0,0,0.3)),url('/assets/backgrounds/trade-bg.webp')] bg-cover bg-center [image-rendering:pixelated]",
  },
};

export default function MainShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const nickname = useMyInfo().data?.nickname ?? '';
  const myMoney = useMyMoney();
  const quizRewards = useQuizStore((state) => state.totalRewards);
  useEffect(() => {
    void hydrateMemberStore();
  }, []);

  const mockBalance = useStore(memberStore, (state) => state.balance);
  const mockRoute =
    financeMock &&
    ['/auction', '/bank', '/shop'].some(
      (path) => pathname === path || pathname.startsWith(`${path}/`),
    );
  const header = (
    <>
      {!financeMock && <PrivateRevealCoordinator />}
      <Header
        nickname={nickname}
        balance={
          mockRoute
            ? mockBalance
            : pathname === '/quiz'
              ? dailyQuiz.initialBalance + quizRewards
              : myMoney.data?.money
        }
        onRetryBalance={
          !mockRoute && pathname !== '/quiz' && myMoney.isError && !myMoney.isFetching
            ? () => void myMoney.refetch()
            : undefined
        }
      />
    </>
  );
  if (pathname === '/auction' || pathname.startsWith('/auction/')) {
    // 경매장은 아직 공통 틀 밖이지만 자체 틀이 1배까지만 줄여서 헤더 배율이 같음
    return (
      <AuctionViewport>
        <HeaderZoomContext value={1}>{header}</HeaderZoomContext>
        <main>{children}</main>
      </AuctionViewport>
    );
  }
  const designPath = Object.keys(DESIGN_PAGES).find(
    (path) => pathname === path || (path !== '/' && pathname.startsWith(`${path}/`)),
  );
  if (designPath) {
    return (
      <DesignViewport {...DESIGN_PAGES[designPath]}>
        {header}
        <main>{children}</main>
      </DesignViewport>
    );
  }
  return (
    <>
      {header}
      <main>{children}</main>
    </>
  );
}

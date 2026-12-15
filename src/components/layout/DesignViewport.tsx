'use client';

import { createContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from '@/constants/layout';
import { lockRootScroll, viewportScale } from '@/utils/viewport';

/** 화면 틀 안의 헤더가 추가로 적용할 배율. null이면 틀 밖이라 헤더가 직접 계산 */
export const HeaderZoomContext = createContext<number | null>(null);

interface DesignViewportProps {
  children: ReactNode;
  /** 틀 바깥 배경 */
  className?: string;
  /** 1920x1080보다 큰 화면에서도 꽉 채우도록 확대. 헤더는 1배까지만 커짐 */
  upscale?: boolean;
}

/** 피그마 1920x1080 화면을 그대로 두고 화면 크기에 맞춰 통째로 확대/축소하는 공통 틀 */
export default function DesignViewport({
  children,
  className = '',
  upscale = false,
}: DesignViewportProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const restoreScroll = lockRootScroll();
    const fit = () => {
      setScale(
        viewportScale(
          viewport.clientWidth,
          viewport.clientHeight,
          DESIGN_WIDTH,
          DESIGN_HEIGHT,
          upscale ? Infinity : 1,
        ),
      );
    };
    const observer = new ResizeObserver(fit);
    observer.observe(viewport);
    fit();
    return () => {
      observer.disconnect();
      restoreScroll();
    };
  }, [upscale]);

  return (
    <div ref={viewportRef} className={`fixed inset-0 overflow-hidden ${className}`}>
      <div
        className="absolute top-0 left-1/2 h-[1080px] w-[1920px] origin-top font-jua"
        style={{
          transform: `translateX(-50%) scale(${scale})`,
          visibility: scale ? 'visible' : 'hidden',
        }}
      >
        <HeaderZoomContext value={scale > 1 ? 1 / scale : 1}>{children}</HeaderZoomContext>
      </div>
    </div>
  );
}

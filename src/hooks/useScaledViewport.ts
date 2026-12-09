'use client';

import { useLayoutEffect, useRef } from 'react';
import { lockRootScroll, viewportScale } from '@/utils/viewport';

interface ScaleOptions {
  width?: number;
  height?: number;
  belowHeader?: boolean;
  lockScroll?: boolean;
}

/** Fixed design dimensions or measured content, with an optional header offset. */
export function useScaledViewport({
  width,
  height,
  belowHeader = false,
  lockScroll = false,
}: ScaleOptions) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    const header = belowHeader ? document.querySelector('header') : null;
    if (!viewport || !content || (belowHeader && !header)) return;
    const restoreScroll = lockScroll ? lockRootScroll() : null;
    const fit = () => {
      if (header) {
        viewport.style.top = `${header.getBoundingClientRect().bottom + Math.min(48, window.innerHeight * 0.04)}px`;
      }
      const scale = viewportScale(
        viewport.clientWidth,
        viewport.clientHeight,
        width ?? content.offsetWidth,
        height ?? content.offsetHeight,
      );
      content.style.transform = `translateX(-50%) scale(${scale})`;
      content.style.visibility = 'visible';
    };
    const observer = new ResizeObserver(fit);
    observer.observe(viewport);
    observer.observe(content);
    if (header) observer.observe(header);
    window.addEventListener('resize', fit);
    fit();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
      restoreScroll?.();
    };
  }, [width, height, belowHeader, lockScroll]);

  return { viewportRef, contentRef };
}

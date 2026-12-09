'use client';

import { useContext, useLayoutEffect, useState } from 'react';
import { HeaderZoomContext } from '@/components/layout/DesignViewport';
import { DESIGN_HEIGHT, DESIGN_WIDTH } from '@/constants/layout';
import { viewportScale } from '@/utils/viewport';

/** 어느 페이지에서나 헤더가 화면 대비 같은 크기가 되도록 적용할 zoom 값 */
export function useHeaderScale() {
  const canvasZoom = useContext(HeaderZoomContext);
  const [windowScale, setWindowScale] = useState(1);

  useLayoutEffect(() => {
    if (canvasZoom !== null) return;
    const root = document.documentElement;
    const fit = () =>
      setWindowScale(
        viewportScale(root.clientWidth, window.innerHeight, DESIGN_WIDTH, DESIGN_HEIGHT),
      );
    const observer = new ResizeObserver(fit);
    observer.observe(root);
    window.addEventListener('resize', fit);
    fit();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [canvasZoom]);

  return canvasZoom ?? windowScale;
}

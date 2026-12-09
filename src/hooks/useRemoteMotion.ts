'use client';

import { useEffect, useState } from 'react';
import type { Direction } from '@/constants/character';
import { getFacing } from '@/utils/character';

const STOP_AFTER_MS = 300;

export function useRemoteMotion(x: number, y: number) {
  const [previous, setPrevious] = useState({ x, y });
  const [direction, setDirection] = useState<Direction>('down');
  const [isWalking, setIsWalking] = useState(false);

  if (previous.x !== x || previous.y !== y) {
    setPrevious({ x, y });
    setDirection(getFacing(x - previous.x, y - previous.y, direction));
    setIsWalking(true);
  }

  useEffect(() => {
    if (!isWalking) return;
    const timer = window.setTimeout(() => setIsWalking(false), STOP_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [isWalking, x, y]);

  return { direction, isWalking };
}

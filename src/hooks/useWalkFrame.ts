'use client';

import { useEffect, useState } from 'react';
import { SPRITE_FPS, SPRITE_WALK_LOOP } from '@/constants/character';

export function useWalkFrame(isWalking: boolean) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!isWalking) return;
    const timer = window.setInterval(
      () => setStep((current) => (current + 1) % SPRITE_WALK_LOOP.length),
      1000 / SPRITE_FPS,
    );
    return () => {
      window.clearInterval(timer);
      setStep(0);
    };
  }, [isWalking]);

  return isWalking ? SPRITE_WALK_LOOP[step] : 0;
}

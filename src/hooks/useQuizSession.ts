'use client';

import { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useQuizStore, type QuizAnswer } from '@/stores/quizStore';
import { financeMock } from '@/api/finance';
import { hydrateMemberStore, memberStore } from '@/stores/memberStore';

// Mock 모드: 새로 저장된 퀴즈 보상만 공용 Mock 원장에 한 번 입금. 실제 모드는 서버 잔액만 표시.
function submitAnswer(answer: QuizAnswer) {
  const before = useQuizStore.getState().record;
  useQuizStore.getState().submit(answer);
  const { record, screen } = useQuizStore.getState();
  if (!financeMock || !record || record === before || screen === 'completed') return;
  void hydrateMemberStore().then(() => memberStore.getState().credit(record.reward));
}

export function useQuizSession() {
  const [session] = useState(() => Symbol('quiz mount'));
  const initialized = useRef(false);
  useEffect(() => {
    if (!initialized.current) {
      useQuizStore.getState().enter(session);
      initialized.current = true;
    }
    const tick = () => useQuizStore.getState().tick();
    const timer = window.setInterval(tick, 1000);
    window.addEventListener('storage', tick);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('storage', tick);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [session]);
  return useQuizStore(
    useShallow((state) => ({
      screen: state.screen,
      remainingSeconds: state.screen === 'completed' ? state.remainingSeconds : 0,
      submit: submitAnswer,
      leave: state.leave,
      storageError: state.storageError,
      ready: state.ready && state.session === session,
    })),
  );
}

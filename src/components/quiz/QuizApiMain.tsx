'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@/api/client';
import { financeError } from '@/api/finance';
import { quizApi, type TodayQuiz } from '@/api/quiz';
import { MY_MONEY_QUERY_KEY } from '@/hooks/useMyMoney';
import { localDate, secondsUntilMidnight, type QuizScreen } from '@/stores/quizStore';
import type { QuizAnswer } from './QuizAnswerButton';
import QuizView from './QuizView';

const QUIZ_TODAY_KEY = ['quiz', 'today'] as const;

export default function QuizApiMain() {
  const client = useQueryClient();
  const today = useQuery({
    queryKey: QUIZ_TODAY_KEY,
    queryFn: ({ signal }) => quizApi.today(signal),
  });
  const [result, setResult] = useState<TodayQuiz | null>(null),
    [answered, setAnswered] = useState<number[]>([]),
    [submitting, setSubmitting] = useState(false),
    [error, setError] = useState(''),
    [remaining, setRemaining] = useState(() => secondsUntilMidnight(new Date()));
  const lock = useRef(false),
    date = useRef(localDate(new Date()));

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = new Date();
      setRemaining(secondsUntilMidnight(now));
      if (localDate(now) === date.current) return;
      date.current = localDate(now);
      setResult(null);
      setAnswered([]);
      void client.invalidateQueries({ queryKey: QUIZ_TODAY_KEY });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [client]);

  const quizzes = today.data?.quizzes ?? [];
  const current = quizzes.find((q) => !q.isSolved && !answered.includes(q.quizId));
  const screen: QuizScreen = result
    ? result.isCorrect
      ? 'correct'
      : 'incorrect'
    : current
      ? 'question'
      : 'completed';
  const shown = result ?? current;
  const hasNext =
    result !== null &&
    quizzes.some((q) => !q.isSolved && !answered.includes(q.quizId) && q.quizId !== result.quizId);

  async function answer(choice: QuizAnswer) {
    if (!current || lock.current) return;
    lock.current = true;
    setSubmitting(true);
    setError('');
    try {
      const submitted = await quizApi.submit(current.quizId, choice === 'O');
      setAnswered((ids) => [...ids, submitted.quizId]);
      setResult(submitted);
      if (submitted.isCorrect)
        void client.invalidateQueries({ queryKey: MY_MONEY_QUERY_KEY, refetchType: 'all' });
      void client.invalidateQueries({ queryKey: QUIZ_TODAY_KEY });
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        setAnswered((ids) => [...ids, current.quizId]);
        setError('이미 정답을 제출한 퀴즈예요.');
        void client.invalidateQueries({ queryKey: QUIZ_TODAY_KEY });
      } else setError(financeError(e));
    } finally {
      lock.current = false;
      setSubmitting(false);
    }
  }

  return (
    <QuizView
      ready={today.isSuccess}
      screen={screen}
      question={shown?.question ?? ''}
      explanation={shown?.explanation ?? ''}
      remainingSeconds={remaining}
      answering={submitting}
      error={error || (today.isError ? financeError(today.error) : null)}
      onAnswer={(choice) => void answer(choice)}
      onNext={
        hasNext
          ? () => {
              setResult(null);
              setError('');
            }
          : undefined
      }
    />
  );
}

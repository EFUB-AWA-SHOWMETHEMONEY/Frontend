'use client';

import { dailyQuiz } from '@/constants/quiz';
import { useQuizSession } from '@/hooks/useQuizSession';
import QuizView from './QuizView';

export default function QuizDemo() {
  const { screen, remainingSeconds, submit, leave, storageError, ready } = useQuizSession();
  return (
    <QuizView
      ready={ready}
      screen={screen}
      question={dailyQuiz.question}
      explanation={dailyQuiz.explanation}
      remainingSeconds={remainingSeconds}
      error={storageError}
      onAnswer={submit}
      onLeave={leave}
    />
  );
}

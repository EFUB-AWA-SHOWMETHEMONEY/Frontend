'use client';

import { financeMock } from '@/api/finance';
import QuizApiMain from '@/components/quiz/QuizApiMain';
import QuizDemo from '@/components/quiz/QuizDemo';

export default function QuizPage() {
  return financeMock ? <QuizDemo /> : <QuizApiMain />;
}

import { financeApi as api, checked, requireId } from './finance';

export interface TodayQuiz {
  quizId: number;
  question: string;
  isSolved: boolean;
  isCorrect: boolean | null;
  answer: boolean | null;
  explanation: string | null;
}

const validQuiz = (q: TodayQuiz) =>
  Number.isSafeInteger(q.quizId) &&
  q.quizId > 0 &&
  typeof q.question === 'string' &&
  typeof q.isSolved === 'boolean';

export const quizApi = {
  today: (signal?: AbortSignal) =>
    checked(
      api.get<{ quizzes: TodayQuiz[]; totalCount: number }>('/api/quiz/today', { signal }),
      (d) => Array.isArray(d.quizzes) && d.quizzes.every(validQuiz),
    ),
  submit: (quizId: number, answer: boolean) =>
    checked(
      api.post<TodayQuiz>(`/api/quiz/today/${requireId(quizId)}`, { answer }),
      (d) => validQuiz(d) && d.quizId === quizId && typeof d.isCorrect === 'boolean',
    ),
};

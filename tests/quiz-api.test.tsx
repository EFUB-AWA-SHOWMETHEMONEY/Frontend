import assert from 'node:assert/strict';
import test from 'node:test';
import type { AxiosAdapter } from 'axios';
import { apiClient } from '../src/api/client';
import { quizApi } from '../src/api/quiz';

async function withAdapter(adapter: AxiosAdapter, run: () => Promise<void>) {
  const old = apiClient.defaults.adapter;
  apiClient.defaults.adapter = adapter;
  try {
    await run();
  } finally {
    apiClient.defaults.adapter = old;
  }
}
const ok = (config: Parameters<AxiosAdapter>[0], data: unknown, status = 200) =>
  Promise.resolve({
    config,
    status,
    statusText: '',
    headers: {},
    data,
  });

test('today quiz list keeps unsolved quizzes with null answer and explanation', () =>
  withAdapter(
    (config) => {
      assert.equal(config.url, '/api/quiz/today');
      return ok(config, {
        success: true,
        data: {
          quizzes: [
            {
              quizId: 10,
              question: '1+1=2?',
              isSolved: true,
              isCorrect: true,
              answer: true,
              explanation: '이유',
            },
            {
              quizId: 11,
              question: '스프링은 자바 기반인가요?',
              isSolved: false,
              isCorrect: null,
              answer: null,
              explanation: null,
            },
          ],
          totalCount: 2,
        },
      });
    },
    async () => {
      const { quizzes } = await quizApi.today();
      assert.deepEqual(
        quizzes.map((q) => [q.quizId, q.isSolved]),
        [
          [10, true],
          [11, false],
        ],
      );
    },
  ));

test('submit sends O/X as boolean and requires the graded result', () =>
  withAdapter(
    (config) => {
      assert.equal(config.url, '/api/quiz/today/11');
      assert.deepEqual(JSON.parse(config.data), { answer: false });
      return ok(config, {
        success: true,
        data: {
          quizId: 11,
          question: 'q',
          isSolved: true,
          isCorrect: false,
          answer: true,
          explanation: '해설',
        },
      });
    },
    async () => {
      const result = await quizApi.submit(11, false);
      assert.equal(result.isCorrect, false);
      assert.equal(result.explanation, '해설');
    },
  ));

test('submit rejects an ungraded response and surfaces 409 duplicate submission', async () => {
  await withAdapter(
    (config) =>
      ok(config, {
        success: true,
        data: { quizId: 11, question: 'q', isSolved: true, isCorrect: null },
      }),
    () => assert.rejects(quizApi.submit(11, true)),
  );
  await withAdapter(
    (config) =>
      ok(config, { success: false, data: null, message: '이미 정답을 제출했습니다.' }, 409),
    () => assert.rejects(quizApi.submit(11, true), { status: 409 }),
  );
});

import Image from 'next/image';
import { dailyQuiz } from '@/constants/quiz';
import { formatCountdown } from '@/stores/quizStore';
import styles from './quiz.module.css';

export default function QuizStatusCard({
  completed,
  correct,
  remainingSeconds,
}: {
  completed: boolean;
  correct: boolean;
  remainingSeconds: number;
}) {
  return completed ? (
    <section
      className={`${styles.statusCard} ${styles.countdownCard}`}
      aria-label="다음 퀴즈까지 남은 시간"
    >
      <h2 className={styles.cardTitle}>남은 시간</h2>
      <p className={styles.countdown} role="timer" aria-live="off">
        {formatCountdown(remainingSeconds)}
      </p>
    </section>
  ) : correct ? (
    <section
      className={`${styles.statusCard} ${styles.rewardCard}`}
      data-correct
      aria-label="정답 보상"
    >
      <h2 className={styles.cardTitle}>정답 보상</h2>
      <p className={styles.rewardAmount}>
        <Image src="/assets/ui/coin.svg" alt="" width={54} height={54} />+{dailyQuiz.correctReward}
      </p>
      <p className={styles.rewardHint}>보유 화폐에 보상이 지급되었습니다.</p>
    </section>
  ) : (
    <section
      className={`${styles.statusCard} ${styles.rewardCard}`}
      data-correct={false}
      aria-label="보상 없음"
    >
      <h2 className={styles.cardTitle}>보상 없음</h2>
      <p className={`${styles.rewardHint} mt-6`}>
        정답을 맞히면 {dailyQuiz.correctReward}코인을 받을 수 있어요.
      </p>
    </section>
  );
}

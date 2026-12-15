'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import Button from '@/components/common/Button';
import ShopViewport from '@/components/shop/ShopViewport';
import QuizAnswerButton, { type QuizAnswer } from '@/components/quiz/QuizAnswerButton';
import QuizStatusCard from '@/components/quiz/QuizStatusCard';
import QuizSpeechBubble from '@/components/quiz/QuizSpeechBubble';
import type { QuizScreen } from '@/stores/quizStore';
import styles from '@/components/quiz/quiz.module.css';

export interface QuizViewProps {
  ready: boolean;
  screen: QuizScreen;
  question: string;
  explanation: string;
  remainingSeconds: number;
  answering?: boolean;
  error?: string | null;
  onAnswer: (answer: QuizAnswer) => void;
  onLeave?: () => void;
  onNext?: () => void;
}

export default function QuizView({
  ready,
  screen,
  question,
  explanation,
  remainingSeconds,
  answering = false,
  error,
  onAnswer,
  onLeave,
  onNext,
}: QuizViewProps) {
  const router = useRouter();
  return (
    <ShopViewport designWidth={1920} dimBackground>
      <div className={styles.screen}>
        {/* The asset already includes the panel border, padding and bottom shadow. */}
        <Image
          className={styles.shop}
          src="/assets/quiz/npc-quiz-shop.png"
          alt="선물과 모자가 진열된 상점의 NPC"
          width={1826}
          height={489}
          priority
          unoptimized
        />
        {ready && (
          <div className={styles.quizRow}>
            <QuizSpeechBubble screen={screen} question={question} explanation={explanation} />
            {screen === 'question' ? (
              <div className={styles.answers} role="group" aria-labelledby="quiz-question">
                <QuizAnswerButton
                  answer="O"
                  selected={false}
                  disabled={answering}
                  onSelect={onAnswer}
                />
                <QuizAnswerButton
                  answer="X"
                  selected={false}
                  disabled={answering}
                  onSelect={onAnswer}
                />
              </div>
            ) : (
              <QuizStatusCard
                correct={screen === 'correct'}
                completed={screen === 'completed'}
                remainingSeconds={remainingSeconds}
              />
            )}
          </div>
        )}
        {error && (
          <p role="alert" className={styles.storageError}>
            {error}
          </p>
        )}
        <footer className={`${styles.footer} gap-6`}>
          <Button
            size="exit"
            variant="secondary"
            aria-label="← 상점으로 돌아가기"
            onClick={() => {
              onLeave?.();
              router.push('/shop');
            }}
          >
            <Image src="/assets/ui/arrow-left.svg" alt="" width={32} height={32} className="mr-2" />
            상점으로 돌아가기
          </Button>
          {onNext && (
            <Button size="exit" onClick={onNext}>
              다음 퀴즈 풀기
            </Button>
          )}
        </footer>
      </div>
    </ShopViewport>
  );
}

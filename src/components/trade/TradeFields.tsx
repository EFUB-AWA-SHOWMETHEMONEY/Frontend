import Image from 'next/image';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { tradeItemImage, type TradeItem } from '@/constants/trade';

export const formatCoin = (value: number) => value.toLocaleString('ko-KR');

const PILL_TONES = {
  idle: 'bg-ivory text-brown-muted',
  waiting: 'bg-ivory text-quiz-blue',
  done: 'bg-quiz-blue text-white',
  dark: 'bg-brown-dark text-white',
  danger: 'bg-red-light text-red',
  info: 'bg-quiz-blue-light text-quiz-blue',
} as const;

const pillClass = (tone: keyof typeof PILL_TONES) =>
  `inline-flex h-[33px] shrink-0 items-center rounded-full px-3 text-xl leading-none whitespace-nowrap ${PILL_TONES[tone]}`;

export function Pill({ tone, children }: { tone: keyof typeof PILL_TONES; children: ReactNode }) {
  return <span className={pillClass(tone)}>{children}</span>;
}

export function PillButton({
  tone,
  children,
  ...props
}: { tone: keyof typeof PILL_TONES } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`${pillClass(tone)} cursor-pointer focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brown-dark`}
      {...props}
    >
      {children}
    </button>
  );
}

export function TradeItemImage({ item }: { item: TradeItem }) {
  return (
    <Image
      src={tradeItemImage(item.key)}
      alt=""
      width={60}
      height={30}
      unoptimized
      className="h-[30px] w-[60px] shrink-0 object-contain [image-rendering:pixelated]"
    />
  );
}

const FIELD =
  '-mx-[3px] flex items-center rounded-[15px] border-3 border-brown-light bg-white px-5';

export function ItemField({ item, action }: { item: TradeItem | null; action?: ReactNode }) {
  return (
    <div className={`${FIELD} h-[81px] gap-4`}>
      {item ? (
        <>
          <TradeItemImage item={item} />
          <span className="min-w-0 flex-1 truncate text-[28px] text-black">{item.name}</span>
          {action}
        </>
      ) : (
        <span className="text-2xl/[30px] text-brown-muted">등록된 아이템이 없습니다</span>
      )}
    </div>
  );
}

export function CoinField({ children }: { children: ReactNode }) {
  return (
    <div className={`${FIELD} h-[65px] gap-4 text-[28px] text-black`}>
      <Image src="/assets/ui/coin.svg" alt="" width={28} height={28} />
      {children}
    </div>
  );
}

export function FieldLabel({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex min-h-[30px] items-center justify-between">
      <span className="text-2xl/[30px] text-brown-muted">{children}</span>
      {action}
    </div>
  );
}

export function TradeArrows() {
  return (
    <Image
      src="/assets/ui/trade-arrows.svg"
      alt=""
      width={88}
      height={86}
      className="shrink-0 self-center"
    />
  );
}

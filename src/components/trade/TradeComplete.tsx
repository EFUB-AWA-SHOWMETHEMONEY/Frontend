import Image from 'next/image';
import Link from 'next/link';
import Button from '@/components/common/Button';
import type { TradeOffer } from '@/constants/trade';
import { CoinField, FieldLabel, formatCoin, ItemField, Pill, TradeArrows } from './TradeFields';
import type { TradeResult } from './TradeRoom';

function ResultCard({
  title,
  offer,
  received = false,
}: {
  title: string;
  offer: TradeOffer;
  received?: boolean;
}) {
  return (
    <section
      aria-label={title}
      className="flex w-[790px] flex-col rounded-[20px] bg-cream px-10 pt-10 pb-[37px]"
    >
      <h2 className="border-b-2 border-disabled pb-5 text-[28px] leading-[35px] text-black">
        {title}
      </h2>
      <div className="mt-5 flex flex-col gap-[17px]">
        <FieldLabel>아이템</FieldLabel>
        <ItemField
          item={offer.item}
          action={
            received && (
              <Link
                href="/my-home"
                className="inline-flex h-[33px] shrink-0 items-center rounded-full bg-brown-dark px-3 text-xl leading-none text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brown-dark"
              >
                바로 착용하기
              </Link>
            )
          }
        />
        <FieldLabel>코인</FieldLabel>
        <CoinField>
          <span className={offer.coin === null ? 'text-brown-muted' : ''}>
            {offer.coin === null ? '-' : formatCoin(offer.coin)}
          </span>
        </CoinField>
      </div>
    </section>
  );
}

export default function TradeComplete({
  result,
  onBack,
}: {
  result: TradeResult;
  onBack: () => void;
}) {
  return (
    <>
      <div className="absolute top-[176px] left-[50px] flex h-[767px] w-[1820px] flex-col items-center rounded-[20px] bg-ivory px-[60px] pt-24">
        <Pill tone="info">거래 완료</Pill>
        <h1 className="mt-2 text-[32px] leading-10 text-black">
          {result.partner.nickname}님과의 거래가 성공적으로 완료되었어요!
        </h1>
        <p className="mt-[9px] text-[28px] leading-[35px] text-brown-muted">
          아이템과 코인이 정상적으로 교환되었습니다
        </p>
        <div className="mt-[39px] flex w-full justify-between">
          <ResultCard title="보냈어요" offer={result.sent} />
          <TradeArrows />
          <ResultCard title="받았어요" offer={result.received} received />
        </div>
      </div>
      <div className="absolute top-[974px] left-[660px]">
        <Button size="exit" variant="secondary" onClick={onBack}>
          <span className="inline-flex items-center justify-center gap-[0.25em]">
            <Image src="/assets/ui/arrow-left.svg" alt="" width={32} height={32} />
            <span>거래장으로 돌아가기</span>
          </span>
        </Button>
      </div>
    </>
  );
}

'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Button from '@/components/common/Button';
import Character from '@/components/common/Character';
import Input from '@/components/common/Input';
import { CHARACTER_ITEMS, type CharacterItemKey } from '@/constants/character';
import { findProduct, type ShopProduct } from '@/constants/shop';
import { useMyCharacter } from '@/hooks/useMyCharacter';
import { useShopStore } from '@/hooks/useShopStore';

const COLUMNS = 5;
const MIN_SLOTS = COLUMNS * 2;

const toItemKey = (product: ShopProduct): CharacterItemKey | null => {
  const key = product.image
    .split('/')
    .pop()!
    .replace(/\.svg$/, '');
  return key in CHARACTER_ITEMS ? (key as CharacterItemKey) : null;
};

export default function MyHomeMain() {
  const router = useRouter();
  const { species, item: equippedItem } = useMyCharacter();
  const inventory = useShopStore((state) => state.inventory);
  const [query, setQuery] = useState('');
  // undefined면 아직 바꾸지 않은 상태라 현재 착용 아이템을 보여줌
  const [draftItem, setDraftItem] = useState<CharacterItemKey | null>();
  const wornItem = draftItem === undefined ? equippedItem : draftItem;

  const products = inventory
    .map((entry) => findProduct(entry.productId))
    .filter((product): product is ShopProduct => !!product)
    .filter((product) => product.name.includes(query.trim()));
  const slotCount = Math.max(MIN_SLOTS, Math.ceil(products.length / COLUMNS) * COLUMNS);

  return (
    <>
      <h1 className="absolute top-[212px] left-[70px] text-[40px] leading-[61px] text-black [-webkit-text-stroke:16px_#FFFDF9] [paint-order:stroke_fill]">
        마이홈
      </h1>
      <div className="absolute top-[321px] left-[50px] flex h-[632px] w-[1820px] items-center gap-[60px] rounded-[20px] bg-ivory px-20 py-10">
        <div className="relative h-[520px] w-[378px] shrink-0 overflow-hidden rounded-[20px] border-3 border-black">
          <Image
            src="/assets/my-home/room-bg.png"
            alt=""
            width={378}
            height={520}
            loading="eager"
            unoptimized
            className="absolute inset-0 size-full object-cover [image-rendering:pixelated]"
          />
          <Character
            species={species}
            item={wornItem}
            direction="left"
            scale={16}
            label="내 캐릭터"
            className="absolute top-[7px] left-[79px]"
          />
        </div>
        <div className="flex h-full min-w-0 flex-1 flex-col gap-10">
          <div className="flex items-center gap-10">
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="아이템 이름으로 찾기"
              aria-label="아이템 이름으로 찾기"
              className="flex-1 gap-4"
              icon={
                <span className="flex size-7 shrink-0 items-center justify-center">
                  <Image src="/assets/ui/search.svg" alt="" width={25} height={25} />
                </span>
              }
            />
            <Button
              variant="bank"
              size="tab"
              disabled={wornItem === equippedItem}
              onClick={() => {
                // TODO: 착용 아이템 저장 API 연동
              }}
            >
              저장
            </Button>
          </div>
          <ul
            aria-label="보유 아이템 목록"
            className="grid min-h-0 flex-1 [scrollbar-color:var(--color-beige)_var(--color-cream)] auto-rows-[200px] grid-cols-[repeat(5,200px)] gap-10 overflow-y-auto border-r-10 border-cream"
          >
            {Array.from({ length: slotCount }, (_, index) => {
              const product = products[index];
              if (!product) {
                return (
                  <li
                    key={`empty-${index}`}
                    aria-hidden
                    className="rounded-[10px] border-3 border-dashed border-brown-light bg-cream"
                  />
                );
              }
              const key = toItemKey(product);
              const selected = key !== null && key === wornItem;
              return (
                <li key={product.id}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    aria-label={product.name}
                    disabled={key === null}
                    onClick={() => setDraftItem(selected ? null : key)}
                    className={`flex size-full items-center justify-center rounded-[10px] border-3 bg-cream p-2.5 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-brown-dark enabled:cursor-pointer ${selected ? 'border-brown-dark' : 'border-brown-light'}`}
                  >
                    <Image
                      src={product.image.replace('/assets/items/', '/assets/items/pixelated/')}
                      alt=""
                      width={120}
                      height={50}
                      unoptimized
                      className="h-[50px] w-[120px] object-contain [image-rendering:pixelated]"
                    />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <div className="absolute top-[1010px] left-[660px]">
        <Button size="exit" variant="secondary" onClick={() => router.push('/')}>
          <span className="inline-flex items-center justify-center gap-[0.25em]">
            <Image src="/assets/ui/arrow-left.svg" alt="" width={32} height={32} />
            <span>마이홈 나가기</span>
          </span>
        </Button>
      </div>
    </>
  );
}

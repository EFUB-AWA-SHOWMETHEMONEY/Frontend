'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import Button, { buttonStyles } from '@/components/common/Button';
import Character from '@/components/common/Character';
import Input from '@/components/common/Input';
import Toast from '@/components/common/Toast';
import {
  CHARACTER_ITEMS,
  PIXELATED_ITEM_DIR,
  type CharacterItemKey,
  type Species,
} from '@/constants/character';
import { findProduct, type ShopProduct } from '@/constants/shop';
import { useMyCharacter } from '@/hooks/useMyCharacter';
import { useShopStore } from '@/hooks/useShopStore';
import { getCharacterTop } from '@/utils/character';

const COLUMNS = 5;
const MIN_SLOTS = COLUMNS * 2;
const TOAST_DURATION_MS = 3000;
const PREVIEW_SCALE = 16;
const PREVIEW_DIRECTION = 'left';
const PREVIEW_TOP = 7;

// 아이템을 바꿔도 캐릭터가 움직이지 않도록 가장 높이 올라가는 아이템 기준으로 내림
const previewTop = (species: Species) => {
  const tops = (Object.keys(CHARACTER_ITEMS) as CharacterItemKey[]).map((key) =>
    getCharacterTop(species, PREVIEW_DIRECTION, key),
  );
  return PREVIEW_TOP + Math.max(0, -Math.min(...tops)) * PREVIEW_SCALE;
};

export default function MyHomeMain() {
  const { species, item: equippedItem } = useMyCharacter();
  const inventory = useShopStore((state) => state.inventory);
  const [query, setQuery] = useState('');
  // undefined면 아직 바꾸지 않은 상태라 현재 착용 아이템을 보여줌
  const [draftItem, setDraftItem] = useState<CharacterItemKey | null>();
  const wornItem = draftItem === undefined ? equippedItem : draftItem;
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), TOAST_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const keyword = query.trim();
  const ownedProducts = inventory
    .map((entry) => findProduct(entry.productId))
    .filter((product): product is ShopProduct => !!product);
  const products = ownedProducts.filter((product) => product.name.includes(keyword));
  const slotCount = Math.max(MIN_SLOTS, Math.ceil(products.length / COLUMNS) * COLUMNS);
  const emptyMessage =
    ownedProducts.length === 0
      ? '아직 보유한 아이템이 없어요'
      : products.length === 0
        ? `'${keyword}'에 해당하는 아이템이 없어요`
        : null;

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
            fill
            loading="eager"
            unoptimized
            className="object-cover [image-rendering:pixelated]"
          />
          <div className="absolute left-[79px]" style={{ top: previewTop(species) }}>
            <Character
              species={species}
              item={wornItem}
              direction={PREVIEW_DIRECTION}
              scale={PREVIEW_SCALE}
              label="내 캐릭터"
            />
          </div>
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
              inputClassName="[&::-webkit-search-cancel-button]:appearance-none"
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
                // TODO: 착용 아이템 저장 API 연동 후 성공 시 useMyInfo 쿼리 무효화 + setDraftItem(undefined)
                setToast({ id: Date.now(), message: '착용 아이템 저장은 준비 중이에요' });
              }}
            >
              저장
            </Button>
          </div>
          {emptyMessage ? (
            <p
              role="status"
              className="flex flex-1 items-center justify-center text-2xl text-brown-muted"
            >
              {emptyMessage}
            </p>
          ) : (
            // border-r은 스크롤바와 마지막 열 사이 간격용
            <ul
              aria-label="보유 아이템 목록"
              style={{ gridTemplateColumns: `repeat(${COLUMNS}, 200px)` }}
              className="grid min-h-0 flex-1 [scrollbar-color:var(--color-beige)_var(--color-cream)] auto-rows-[200px] gap-10 overflow-y-auto border-r-10 border-cream"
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
                const selected = product.itemKey === wornItem;
                return (
                  <li key={product.id}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      aria-label={product.name}
                      onClick={() => setDraftItem(selected ? null : product.itemKey)}
                      className={`flex size-full items-center justify-center rounded-[10px] border-3 bg-cream p-2.5 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-brown-dark enabled:cursor-pointer ${selected ? 'border-brown-dark' : 'border-brown-light'}`}
                    >
                      <Image
                        src={`${PIXELATED_ITEM_DIR}/${product.itemKey}.svg`}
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
          )}
        </div>
      </div>
      <div className="absolute top-[1010px] left-[660px]">
        <Link href="/" className={buttonStyles({ variant: 'secondary', size: 'exit' })}>
          <span className="inline-flex items-center justify-center gap-[0.25em]">
            <Image src="/assets/ui/arrow-left.svg" alt="" width={32} height={32} />
            <span>마이홈 나가기</span>
          </span>
        </Link>
      </div>
      {toast && <Toast key={toast.id} message={toast.message} />}
    </>
  );
}

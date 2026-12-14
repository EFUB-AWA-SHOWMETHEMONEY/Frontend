'use client';

import { useState } from 'react';
import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal';
import { MY_TRADE_ITEMS, type TradeItem } from '@/constants/trade';
import { TradeItemImage } from './TradeFields';

export default function TradeItemPicker({
  current,
  onClose,
  onSelect,
}: {
  current: TradeItem | null;
  onClose: () => void;
  onSelect: (item: TradeItem) => void;
}) {
  const [selectedKey, setSelectedKey] = useState(current?.key ?? null);
  const selected = MY_TRADE_ITEMS.find((item) => item.key === selectedKey);

  return (
    <Modal
      isOpen
      onClose={onClose}
      title="거래 아이템 등록"
      description="거래할 아이템을 선택해주세요"
      className="h-fit! w-[566px]! overflow-visible!"
      actions={
        <Button
          size="close"
          className="w-[164px]!"
          disabled={!selected}
          onClick={() => selected && onSelect(selected)}
        >
          등록하기
        </Button>
      }
    >
      <ul aria-label="보유 아이템" className="flex w-[490px] justify-center gap-10">
        {MY_TRADE_ITEMS.map((item) => {
          const isSelected = item.key === selectedKey;
          return (
            <li key={item.key} className="shrink-0">
              <button
                type="button"
                aria-label={item.name}
                aria-pressed={isSelected}
                onClick={() => setSelectedKey(item.key)}
                className={`flex size-[120px] cursor-pointer items-center justify-center rounded-md bg-cream focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-brown-dark ${isSelected ? 'border-2 border-b-4 border-coral' : 'border-[1.8px] border-brown-light'}`}
              >
                <TradeItemImage item={item} />
              </button>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}

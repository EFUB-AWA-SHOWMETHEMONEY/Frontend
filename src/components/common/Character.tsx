import {
  CHARACTER_ITEM_DIR,
  CHARACTER_ITEMS,
  CHARACTER_SHEET_DIR,
  SPRITE_COLUMNS,
  SPRITE_DIRECTIONS,
  SPRITE_FRAME,
  type CharacterItemKey,
  type Direction,
  type Species,
} from '@/constants/character';
import { getItemPlacement } from '@/utils/character';

interface CharacterProps {
  species: Species;
  direction?: Direction;
  frame?: number;
  item?: CharacterItemKey | null;
  scale?: number; // 없으면 광장 배율(--s)을 따름
  label?: string;
  className?: string;
}

// 아이템은 칸 밖으로 조금 나올 수 있어서 잘라내지 않음
export default function Character({
  species,
  direction = 'down',
  frame = 0,
  item = null,
  scale,
  label,
  className = '',
}: CharacterProps) {
  const unit = (value: number) =>
    scale === undefined ? `calc(${value}px * var(--s))` : `${value * scale}px`;
  const row = SPRITE_DIRECTIONS.indexOf(direction);
  const placement = item ? getItemPlacement(species, direction, frame, item) : null;
  const itemSpec = item ? CHARACTER_ITEMS[item] : null;

  return (
    <div
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={`relative [image-rendering:pixelated] ${className}`}
      style={{ width: unit(SPRITE_FRAME.w), height: unit(SPRITE_FRAME.h) }}
    >
      <div
        className="absolute inset-0 bg-no-repeat"
        style={{
          backgroundImage: `url(${CHARACTER_SHEET_DIR}/${species}.png)`,
          backgroundSize: `${unit(SPRITE_FRAME.w * SPRITE_COLUMNS)} ${unit(SPRITE_FRAME.h * SPRITE_DIRECTIONS.length)}`,
          backgroundPosition: `${unit(-frame * SPRITE_FRAME.w)} ${unit(-row * SPRITE_FRAME.h)}`,
        }}
      />
      {placement && itemSpec && (
        <div
          className="absolute bg-size-[100%_100%] bg-no-repeat"
          style={{
            left: unit(placement.left),
            top: unit(placement.top),
            width: unit(itemSpec.w),
            height: unit(itemSpec.h),
            backgroundImage: `url(${CHARACTER_ITEM_DIR}/${item}.png)`,
            transform: placement.flip ? 'scaleX(-1)' : undefined,
          }}
        />
      )}
    </div>
  );
}

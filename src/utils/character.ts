import {
  CHARACTER_ITEMS,
  DEFAULT_SPECIES,
  FLIPPED_DIRECTIONS,
  SPECIES,
  SPECIES_SPEC,
  SPRITE_BOB_Y,
  type CharacterItemKey,
  type Direction,
  type Species,
} from '@/constants/character';

// TODO: 서버가 종족을 내려주면 그 값으로 교체
export const getSpecies = (memberId: number | null): Species =>
  memberId === null ? DEFAULT_SPECIES : SPECIES[memberId % SPECIES.length];

const isCharacterItemKey = (code: string): code is CharacterItemKey =>
  Object.hasOwn(CHARACTER_ITEMS, code);

export const getItemKey = (
  item: { itemCode: string } | null | undefined,
): CharacterItemKey | null => (item && isCharacterItemKey(item.itemCode) ? item.itemCode : null);

// 프레임 좌상단 기준 아이템 위치. 그리지 않는 방향이면 null
export function getItemPlacement(
  species: Species,
  direction: Direction,
  frame: number,
  key: CharacterItemKey,
) {
  const item = CHARACTER_ITEMS[key];
  const anchor = SPECIES_SPEC[species].anchorsByDir[direction][item.slot];
  if (!anchor) return null;
  const flip = FLIPPED_DIRECTIONS.has(direction);
  return {
    left: anchor.x - (flip ? item.w - item.pivot.x : item.pivot.x),
    top: anchor.y - item.pivot.y + (SPRITE_BOB_Y[frame] ?? 0),
    flip,
  };
}

// 대각선 이동이면 이미 보고 있던 쪽을 유지
export function getFacing(dx: number, dy: number, current: Direction): Direction {
  const horizontal = dx < 0 ? 'left' : dx > 0 ? 'right' : null;
  const vertical = dy < 0 ? 'up' : dy > 0 ? 'down' : null;
  if (horizontal && vertical) {
    return current === horizontal || current === vertical ? current : horizontal;
  }
  return horizontal ?? vertical ?? current;
}

// 캐릭터(아이템 포함)의 가장 위 픽셀 행. 걷기 bob은 빼고 계산
export function getCharacterTop(
  species: Species,
  direction: Direction,
  key: CharacterItemKey | null,
) {
  const earTop = SPECIES_SPEC[species].earTop;
  const placement = key ? getItemPlacement(species, direction, 0, key) : null;
  return placement ? Math.min(earTop, placement.top) : earTop;
}

import spec from './sprite-spec.json';

export type Species = keyof typeof spec.species;
export type Direction = 'down' | 'left' | 'right' | 'up';
export type ItemSlot = 'hat' | 'glasses' | 'ribbon';
export type CharacterItemKey = keyof typeof spec.items;

interface Point {
  x: number;
  y: number;
}

interface CharacterItem {
  slot: ItemSlot;
  name: string;
  w: number;
  h: number;
  pivot: Point;
}

interface SpeciesSpec {
  earTop: number;
  anchorsByDir: Record<Direction, Record<ItemSlot, Point | null>>;
}

export const SPRITE_FRAME = spec.frame;
export const SPRITE_ANCHOR = spec.anchor;
export const SPRITE_DIRECTIONS = spec.sheet.rows as Direction[];
export const SPRITE_COLUMNS = spec.sheet.cols.length;
export const SPRITE_FPS = spec.sheet.fps;
export const SPRITE_BOB_Y = spec.sheet.bobY;
export const SPRITE_WALK_LOOP = spec.sheet.walkLoop;

export const SPECIES = Object.keys(spec.species) as Species[];
export const SPECIES_SPEC = spec.species as Record<Species, SpeciesSpec>;
export const CHARACTER_ITEMS = spec.items as Record<CharacterItemKey, CharacterItem>;

export const DEFAULT_SPECIES: Species = 'tiger';

export const FLIPPED_DIRECTIONS: ReadonlySet<Direction> = new Set(['left', 'up']);

export const CHARACTER_SHEET_DIR = '/assets/character';
export const CHARACTER_ITEM_DIR = '/assets/items/1x';
export const PIXELATED_ITEM_DIR = '/assets/items/pixelated';

// TODO: 백엔드 itemId가 확정되면 교체
export const ITEM_KEY_BY_ID: Record<number, CharacterItemKey> = {
  1: 'hat-straw',
  2: 'hat-crown',
  3: 'glasses-round',
  4: 'glasses-sun',
  5: 'ribbon-bow',
  6: 'hat-wizard',
  7: 'angel-ring',
  8: 'glasses-heart',
};

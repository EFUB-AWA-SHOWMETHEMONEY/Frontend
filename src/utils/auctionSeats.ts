import {
  CHARACTER_ITEMS,
  SPECIES,
  type CharacterItemKey,
  type Species,
} from '../constants/character';

export interface SeatedParticipant {
  id: string;
  nickname: string;
  species: Species;
  item: CharacterItemKey | null;
}

// Cushions measured from /assets/auction/room-scene.png (1920x1080): 132x46, 168px apart.
const ROWS = [
  { left: 706, top: 564, count: 7 },
  { left: 622, top: 724, count: 7 },
  { left: 748, top: 884, count: 6 },
];
/** Character frame is 16x24 at scale 8 (128x192), centered on the cushion. */
export const SEAT_SCALE = 8;
/** Seated pose: hide the back-view sprite's legs and feet (frame rows 21-23 = 3 rows x 8px). */
export const SEAT_CLIP_BOTTOM = 3 * SEAT_SCALE;
/** The clipped torso rests on the cushion's upper half, like the design. */
const TORSO_ON_CUSHION = 40;
export const AUCTION_SEATS = ROWS.flatMap((row) =>
  Array.from({ length: row.count }, (_, i) => ({
    left: row.left + i * 168 + 2,
    top: row.top + TORSO_ON_CUSHION - (24 * SEAT_SCALE - SEAT_CLIP_BOTTOM),
  })),
);

/** Keeps existing seats, frees seats of members who left, fills new members into the lowest free seat. */
export function assignSeats(
  previous: ReadonlyMap<string, number>,
  ids: readonly string[],
  capacity = AUCTION_SEATS.length,
): Map<string, number> {
  const unique = [...new Set(ids)];
  const next = new Map<string, number>();
  for (const id of unique) {
    const seat = previous.get(id);
    if (seat !== undefined && seat < capacity) next.set(id, seat);
  }
  const used = new Set(next.values());
  let seat = 0;
  for (const id of unique) {
    if (next.has(id)) continue;
    while (used.has(seat)) seat++;
    if (seat >= capacity) break;
    next.set(id, seat);
    used.add(seat);
  }
  return next;
}

/** Mock rooms only know a head count: the viewer plus sample members with existing assets. */
export function mockSeatParticipants(
  count: number,
  viewerId: string,
  nickname: string,
): SeatedParticipant[] {
  const items = Object.keys(CHARACTER_ITEMS) as CharacterItemKey[];
  return Array.from({ length: Math.min(Math.max(count, 1), AUCTION_SEATS.length) }, (_, i) =>
    i === 0
      ? { id: viewerId, nickname, species: SPECIES[0], item: null }
      : {
          id: `mock-participant-${i}`,
          nickname: `참가자 ${i}`,
          species: SPECIES[i % SPECIES.length],
          item: i % 3 === 0 ? null : items[i % items.length],
        },
  );
}

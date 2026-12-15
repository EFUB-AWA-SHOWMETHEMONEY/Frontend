'use client';

import { useState } from 'react';
import Character from '@/components/common/Character';
import {
  AUCTION_SEATS,
  SEAT_CLIP_BOTTOM,
  SEAT_SCALE,
  assignSeats,
  type SeatedParticipant,
} from '@/utils/auctionSeats';

/** One character per participant on the room's chairs; existing members keep their seat. */
export default function AuctionSeats({ participants }: { participants: SeatedParticipant[] }) {
  const ids = participants.map((p) => p.id);
  const key = ids.join('|');
  const [seating, setSeating] = useState(() => ({ key, seats: assignSeats(new Map(), ids) }));
  if (seating.key !== key) setSeating({ key, seats: assignSeats(seating.seats, ids) });
  const byId = new Map(participants.map((p) => [p.id, p]));

  return (
    <ul className="pointer-events-none absolute inset-0" aria-label="경매 참가자 좌석">
      {[...seating.seats].map(([id, seat]) => {
        const participant = byId.get(id);
        if (!participant) return null;
        return (
          <li
            key={id}
            className="absolute"
            // Clip only the bottom (legs/feet); hats may still extend above the frame.
            style={{
              left: AUCTION_SEATS[seat].left,
              top: AUCTION_SEATS[seat].top,
              clipPath: `inset(-100% -100% ${SEAT_CLIP_BOTTOM}px -100%)`,
            }}
          >
            <Character
              species={participant.species}
              item={participant.item}
              direction="up"
              scale={SEAT_SCALE}
              label={participant.nickname}
            />
          </li>
        );
      })}
    </ul>
  );
}

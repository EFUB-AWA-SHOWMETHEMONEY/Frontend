import { memo, useMemo, useState } from 'react';
import { useStore } from 'zustand';
import type { StoreApi } from 'zustand/vanilla';
import Character from '@/components/common/Character';
import {
  SPRITE_ANCHOR,
  SPRITE_FRAME,
  type CharacterItemKey,
  type Direction,
  type Species,
} from '@/constants/character';
import type { PlayerMotion } from '@/hooks/usePlayerMovement';
import { useRemoteMotion } from '@/hooks/useRemoteMotion';
import { useWalkFrame } from '@/hooks/useWalkFrame';
import { plazaStore } from '@/stores/plazaStore';
import type { EquippedItem, PlazaParticipant } from '@/types/socket';
import { getCharacterTop, getItemKey, getSpecies } from '@/utils/character';
import { getNicknameColor, px } from '@/utils/plaza';

interface CharacterBodyProps {
  nickname: string;
  species: Species;
  item?: CharacterItemKey | null;
  direction?: Direction;
  isWalking?: boolean;
  isMe?: boolean;
  nicknameColor?: string;
}

function CharacterBody({
  nickname,
  species,
  item = null,
  direction = 'down',
  isWalking = false,
  isMe = false,
  nicknameColor = 'text-white',
}: CharacterBodyProps) {
  const frame = useWalkFrame(isWalking);
  const labelBottom = SPRITE_FRAME.h - getCharacterTop(species, direction, item) + 1;
  return (
    <div className="absolute" style={{ left: px(-SPRITE_ANCHOR.x), top: px(-SPRITE_ANCHOR.y) }}>
      <span
        className={`absolute left-1/2 -translate-x-1/2 rounded-full bg-brown-dark/80 px-[calc(3.5px*var(--s))] py-[calc(1px*var(--s))] leading-tight whitespace-nowrap ${nicknameColor}`}
        style={{ bottom: px(labelBottom), fontSize: px(4) }}
      >
        {nickname}
      </span>
      <Character
        species={species}
        item={item}
        direction={direction}
        frame={frame}
        label={isMe ? '내 캐릭터' : `${nickname} 캐릭터`}
      />
    </div>
  );
}

const RemoteCharacter = memo(function RemoteCharacter({
  participant,
}: {
  participant: PlazaParticipant;
}) {
  const { direction, isWalking } = useRemoteMotion(participant.x, participant.y);
  return (
    <div
      className="pointer-events-none absolute transition-[left,top] duration-[120ms] ease-linear"
      style={{ left: px(participant.x), top: px(participant.y), zIndex: participant.y }}
    >
      <CharacterBody
        nickname={participant.nickname}
        species={getSpecies(participant.memberId)}
        item={getItemKey(participant.equippedItem)}
        direction={direction}
        isWalking={isWalking}
      />
    </div>
  );
});
export function PlayerCharacter({
  motionStore,
  nickname,
}: {
  motionStore: StoreApi<PlayerMotion>;
  nickname: string;
}) {
  const direction = useStore(motionStore, (state) => state.direction);
  const isWalking = useStore(motionStore, (state) => state.isWalking);
  const myMemberId = useStore(plazaStore, (state) => state.myMemberId);
  const equippedItem = useStore(plazaStore, (state) =>
    state.myMemberId === null ? undefined : state.participants[state.myMemberId]?.equippedItem,
  );
  const [known, setKnown] = useState<{ memberId: number | null; item: EquippedItem | null }>({
    memberId: null,
    item: null,
  });
  const memberId = myMemberId ?? known.memberId;
  const item = equippedItem === undefined ? known.item : equippedItem;
  if (memberId !== known.memberId || item !== known.item) setKnown({ memberId, item });

  return (
    <CharacterBody
      nickname={nickname}
      species={getSpecies(memberId)}
      item={getItemKey(item)}
      direction={direction}
      isWalking={isWalking}
      isMe
      nicknameColor={memberId === null ? undefined : getNicknameColor(memberId)}
    />
  );
}

export function RemoteCharacters() {
  const participants = useStore(plazaStore, (state) => state.participants);
  const myMemberId = useStore(plazaStore, (state) => state.myMemberId);
  const others = useMemo(
    () =>
      myMemberId === null
        ? []
        : Object.values(participants).filter((p) => p.memberId !== myMemberId),
    [participants, myMemberId],
  );
  return others.map((participant) => (
    <RemoteCharacter key={participant.memberId} participant={participant} />
  ));
}

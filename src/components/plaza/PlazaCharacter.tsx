import { memo } from 'react';
import Character from '@/components/common/Character';
import {
  SPRITE_ANCHOR,
  SPRITE_FRAME,
  type CharacterItemKey,
  type Direction,
  type Species,
} from '@/constants/character';
import { useRemoteMotion } from '@/hooks/useRemoteMotion';
import { useWalkFrame } from '@/hooks/useWalkFrame';
import type { PlazaParticipant } from '@/types/socket';
import { getCharacterTop, getItemKey, getSpecies } from '@/utils/character';
import { px } from '@/utils/plaza';

interface CharacterBodyProps {
  nickname: string;
  species: Species;
  item?: CharacterItemKey | null;
  direction?: Direction;
  isWalking?: boolean;
  isMe?: boolean;
  nicknameColor?: string;
}

export function CharacterBody({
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

export const RemoteCharacter = memo(function RemoteCharacter({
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

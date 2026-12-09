import Character from '@/components/common/Character';
import type { CharacterItemKey, Species } from '@/constants/character';
import { getCharacterTop } from '@/utils/character';

const VISIBLE_SPRITE_PIXELS = 15;

interface CharacterAvatarProps {
  species: Species;
  item?: CharacterItemKey | null;
  size?: number;
  className?: string;
}

export default function CharacterAvatar({
  species,
  item = null,
  size = 48,
  className = '',
}: CharacterAvatarProps) {
  const scale = size / VISIBLE_SPRITE_PIXELS;
  const top = (getCharacterTop(species, 'down', item) - 1) * scale;

  return (
    <div
      aria-hidden
      className={`relative shrink-0 overflow-hidden rounded-full bg-[#bfe3f2] ${className}`}
      style={{ width: size, height: size }}
    >
      <div className="absolute left-0" style={{ top: -top }}>
        <Character species={species} item={item} scale={scale} />
      </div>
      <div className="absolute inset-0 rounded-full border-[2.4px] border-brown-dark" />
    </div>
  );
}

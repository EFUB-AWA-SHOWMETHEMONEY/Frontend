import Image from 'next/image';
import type { Species } from '@/constants/character';

export default function CharacterAvatar({
  species,
  size = 48,
}: {
  species: Species;
  size?: number;
}) {
  return (
    <Image
      src={`/assets/profile/${species}.png`}
      alt=""
      aria-hidden
      width={size}
      height={size}
      className="shrink-0 rounded-full"
    />
  );
}

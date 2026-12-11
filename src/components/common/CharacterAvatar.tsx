import Image from 'next/image';
import type { Species } from '@/constants/character';

export default function CharacterAvatar({ species }: { species: Species }) {
  return (
    <Image
      src={`/assets/profile/${species}.png`}
      alt=""
      aria-hidden
      width={48}
      height={48}
      className="shrink-0 rounded-full"
    />
  );
}

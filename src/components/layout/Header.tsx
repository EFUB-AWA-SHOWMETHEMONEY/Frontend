'use client';
import Image from 'next/image';
import { useCallback, useState } from 'react';
import ProfilePanel from './ProfilePanel';
import { mockMemberAccount } from '@/constants/member';
import { useHeaderScale } from '@/hooks/useHeaderScale';

export interface HeaderProps {
  nickname: string;
  balance: number;
}
export default function Header({ nickname, balance }: HeaderProps) {
  const zoom = useHeaderScale();
  const [profileOpen, setProfileOpen] = useState(false);
  const closeProfile = useCallback(() => setProfileOpen(false), []);

  return (
    <>
      {profileOpen && (
        <div
          aria-hidden
          className="fixed -inset-[100vmax] z-20 bg-black/30"
          onClick={closeProfile}
        />
      )}
      <header
        className={`relative mx-auto mt-10 mb-12 grid h-[88px] w-[1820px] grid-cols-[minmax(0,1fr)_166px_minmax(0,1fr)] items-center rounded-[20px] border-[3px] border-b-8 border-brown-dark bg-ivory px-[47px] font-jua ${profileOpen ? 'z-30' : 'z-10'}`}
        style={{ zoom }}
      >
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={profileOpen}
          onClick={() => setProfileOpen((open) => !open)}
          className="flex min-w-0 cursor-pointer items-center gap-3 justify-self-start text-[28px]"
        >
          <Image
            src="/assets/ui/avatar-tiger.svg"
            alt=""
            width={48}
            height={48}
            className="shrink-0"
          />
          <span className="truncate" title={nickname}>
            {nickname}
          </span>
        </button>
        <Image src="/assets/ui/logo-sub.svg" alt="MoaMoa" width={166} height={48} priority />
        <div className="flex items-center gap-5 justify-self-end">
          <div
            role="group"
            className="flex min-w-[148px] items-center justify-between gap-6 rounded-full bg-cream px-3 py-[7px] text-2xl leading-7"
            aria-label={`보유금 ${balance.toLocaleString('ko-KR')}`}
          >
            <Image src="/assets/ui/coin.svg" alt="" width={28} height={28} />
            <span>{balance.toLocaleString('ko-KR')}</span>
          </div>
          <Image src="/assets/ui/mail.svg" alt="우편함" width={44} height={34} />
        </div>
        {profileOpen && (
          <ProfilePanel
            name={mockMemberAccount.name}
            nickname={nickname}
            age={mockMemberAccount.age}
            onClose={closeProfile}
          />
        )}
      </header>
    </>
  );
}

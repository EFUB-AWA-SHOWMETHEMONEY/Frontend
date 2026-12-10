'use client';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import NotificationPanel from './NotificationPanel';
import ProfilePanel from './ProfilePanel';
import CharacterAvatar from '@/components/common/CharacterAvatar';
import { useHeaderScale } from '@/hooks/useHeaderScale';
import { useMyCharacter } from '@/hooks/useMyCharacter';
import { useNotificationEnabled } from '@/hooks/useNotificationSetting';
import { useNotifications } from '@/hooks/useNotifications';
import { headerPanelStore } from '@/stores/headerPanelStore';

type HeaderPanelKey = 'profile' | 'notification';

export interface HeaderProps {
  nickname: string;
  balance?: number;
  onRetryBalance?: () => void;
}
export default function Header({ nickname, balance, onRetryBalance }: HeaderProps) {
  const zoom = useHeaderScale();
  const balanceText = balance === undefined ? '-' : balance.toLocaleString('ko-KR');
  const { species, item } = useMyCharacter();
  const notifications = useNotifications();
  const notificationEnabled = useNotificationEnabled();
  const unreadCount = notificationEnabled ? (notifications.data?.unreadCount ?? 0) : 0;
  const pathname = usePathname();
  const lastPathname = useRef(pathname);
  const [openPanel, setOpenPanel] = useState<HeaderPanelKey | null>(null);
  const closePanel = useCallback(() => setOpenPanel(null), []);
  const togglePanel = (panel: HeaderPanelKey) =>
    setOpenPanel((current) => (current === panel ? null : panel));

  // 알림은 다른 화면으로 이동할 때마다 다시 불러옴
  const { refetch: refetchNotifications } = notifications;
  useEffect(() => {
    if (lastPathname.current === pathname) return;
    lastPathname.current = pathname;
    void refetchNotifications();
  }, [pathname, refetchNotifications]);

  useEffect(() => {
    if (!openPanel) return;
    headerPanelStore.setState({ isOpen: true });
    return () => headerPanelStore.setState({ isOpen: false });
  }, [openPanel]);

  return (
    <>
      {openPanel && (
        // 화면 틀의 transform 안에서는 fixed가 틀 기준이 되므로, 틀보다 넉넉히 키워 화면 전체를 덮음
        <div aria-hidden className="fixed -inset-[100vmax] z-20 bg-black/30" onClick={closePanel} />
      )}
      <header
        className={`relative mx-auto mt-10 mb-12 grid h-[88px] w-[1820px] grid-cols-[minmax(0,1fr)_166px_minmax(0,1fr)] items-center rounded-[20px] border-[3px] border-b-8 border-brown-dark bg-ivory px-[47px] font-jua ${openPanel ? 'z-30' : 'z-10'}`}
        style={{ zoom }}
      >
        <button
          type="button"
          aria-label={nickname ? `${nickname} 프로필 열기` : '프로필 열기'}
          aria-haspopup="dialog"
          aria-expanded={openPanel === 'profile'}
          onClick={() => togglePanel('profile')}
          className="flex min-w-0 cursor-pointer items-center gap-3 justify-self-start text-[28px]"
        >
          <CharacterAvatar species={species} item={item} />
          <span className="truncate" title={nickname}>
            {nickname}
          </span>
        </button>
        <Image src="/assets/ui/logo-sub.svg" alt="MoaMoa" width={166} height={48} priority />
        <div className="flex items-center gap-5 justify-self-end">
          <div
            role="group"
            className="flex min-w-[148px] items-center justify-between gap-6 rounded-full bg-cream px-3 py-[7px] text-2xl leading-7"
            aria-label={
              balance !== undefined
                ? `보유금 ${balanceText}`
                : onRetryBalance
                  ? '보유금을 불러오지 못했어요'
                  : '보유금 불러오는 중'
            }
          >
            <Image src="/assets/ui/coin.svg" alt="" width={28} height={28} />
            {balance === undefined && onRetryBalance ? (
              <button
                type="button"
                onClick={onRetryBalance}
                className="cursor-pointer text-lg text-red hover:underline"
              >
                다시 시도
              </button>
            ) : (
              <span>{balanceText}</span>
            )}
          </div>
          <button
            type="button"
            aria-label={unreadCount > 0 ? `알림, 안 읽은 알림 ${unreadCount}개` : '알림'}
            aria-haspopup="dialog"
            aria-expanded={openPanel === 'notification'}
            onClick={() => togglePanel('notification')}
            className="relative shrink-0 cursor-pointer"
          >
            <Image src="/assets/ui/mail.svg" alt="" width={44} height={34} />
            {unreadCount > 0 && (
              <span
                aria-hidden
                className="absolute -top-2.5 -right-3 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-ivory bg-red px-1.5 text-sm leading-none text-white"
              >
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>
        </div>
        {openPanel === 'profile' && <ProfilePanel onClose={closePanel} />}
        {openPanel === 'notification' && <NotificationPanel onClose={closePanel} />}
      </header>
    </>
  );
}

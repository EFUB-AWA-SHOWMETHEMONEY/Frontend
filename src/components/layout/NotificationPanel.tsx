'use client';
import Image from 'next/image';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { useStore } from 'zustand';
import Badge from '@/components/common/Badge';
import { NOTIFICATION_BADGES, NOTIFICATION_LABELS } from '@/constants/notification';
import { useNotificationSetting } from '@/hooks/useNotificationSetting';
import { useLocalNotificationActions, useNotifications } from '@/hooks/useNotifications';
import { notificationStore } from '@/stores/notificationStore';
import type { MoaNotification } from '@/types/notification';
import { formatRelativeTime } from '@/utils/notification';
import HeaderPanel from './HeaderPanel';

const NOW_REFRESH_MS = 30 * 1000;

export default function NotificationPanel({ onClose }: { onClose: () => void }) {
  const { data, isPending, isError, refetch } = useNotifications();
  const notifications = data?.notifications ?? [];
  const enabled = useStore(notificationStore, (state) => state.enabled);
  const setting = useNotificationSetting();
  const [now, setNow] = useState(() => Date.now());
  const toggleLabelId = useId();

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), NOW_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return (
    <HeaderPanel title="알림" side="right" onClose={onClose}>
      <ul className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto pr-2.5 [&::-webkit-scrollbar]:w-2.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#d9d2ca] [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-cream">
        {notifications.length > 0 ? (
          notifications.map((notification) => (
            <NotificationCard
              key={notification.notificationId}
              notification={notification}
              now={now}
            />
          ))
        ) : (
          <li role={isError ? 'alert' : undefined} className="m-auto text-xl text-brown-muted">
            {isPending
              ? '알림을 불러오는 중이에요'
              : isError
                ? '알림을 불러오지 못했어요. 잠시 후 다시 시도해 주세요'
                : '새로운 알림이 없어요'}
          </li>
        )}
      </ul>
      <div className="flex items-center gap-3 self-end">
        {setting.isError && (
          <p role="alert" className="text-sm text-red">
            설정을 바꾸지 못했어요. 다시 시도해 주세요
          </p>
        )}
        <span id={toggleLabelId} className="text-xl text-brown-muted">
          알림 표시
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-labelledby={toggleLabelId}
          disabled={setting.isPending}
          onClick={() => setting.mutate(!enabled)}
          className="shrink-0 cursor-pointer disabled:cursor-wait"
        >
          <Image
            src={enabled ? '/assets/ui/toggle-on.svg' : '/assets/ui/toggle-off.svg'}
            alt=""
            width={64}
            height={32}
          />
        </button>
      </div>
    </HeaderPanel>
  );
}

function NotificationCard({ notification, now }: { notification: MoaNotification; now: number }) {
  const { notificationId: id, type, content, createdAt, isRead } = notification;
  const { markRead, remove } = useLocalNotificationActions();

  return (
    <li className="flex shrink-0 flex-col items-end gap-3 rounded-[20px] border-3 border-brown-muted bg-white px-5 py-3 text-xl leading-[25px]">
      <div className="flex w-full items-center gap-3">
        <Badge variant={NOTIFICATION_BADGES[type]}>{NOTIFICATION_LABELS[type]}</Badge>
        <time dateTime={`${createdAt}+09:00`} className="text-brown-light">
          {formatRelativeTime(createdAt, now)}
        </time>
      </div>
      <p className="w-full text-[#1c1b1f]">{content}</p>
      <div className="flex gap-3">
        {!isRead && <ActionButton onClick={() => markRead(id)}>읽음</ActionButton>}
        <ActionButton onClick={() => remove(id)}>삭제</ActionButton>
      </div>
    </li>
  );
}

function ActionButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="cursor-pointer rounded-[10px] border-3 border-brown-light bg-ivory px-3 py-1 text-brown-muted"
    >
      {children}
    </button>
  );
}

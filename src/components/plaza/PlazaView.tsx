'use client';

import Image from 'next/image';
import { useEffect, useState, type CSSProperties } from 'react';
import { useStore } from 'zustand';
import { PlayerCharacter, RemoteCharacters } from '@/components/plaza/PlazaCharacter';
import PlazaChat from '@/components/plaza/PlazaChat';
import Toast from '@/components/common/Toast';
import {
  BUILDING_SIGNS,
  PLAZA_BACKGROUND,
  PLAZA_IMAGE_DIR,
  PLAZA_OBJECTS,
} from '@/constants/plaza';
import { ATTENDANCE_REWARD } from '@/constants/attendance';
import { DESIGN_WIDTH } from '@/constants/layout';
import { useAttendanceReward } from '@/hooks/useAttendanceReward';
import { useMyInfo } from '@/hooks/useMyInfo';
import { usePlayerMovement } from '@/hooks/usePlayerMovement';
import { usePlazaSocket } from '@/hooks/usePlazaSocket';
import { useTradeRequestNotice } from '@/hooks/useTradeRequestNotice';
import { authStore } from '@/stores/authStore';
import { plazaStore } from '@/stores/plazaStore';
import { PLAZA_HEIGHT, PLAZA_WIDTH } from '@/types/socket';
import { px } from '@/utils/plaza';

const TOAST_DURATION_MS = 3000;
// 광장은 항상 1920x1080 공통 틀 안에 그려지므로 배율 고정
const PLAZA_SCALE = DESIGN_WIDTH / PLAZA_WIDTH;

const BUILDING_LABELS = Object.fromEntries(
  PLAZA_OBJECTS.filter((o) => o.label).map((o) => [o.id, o.label!]),
);

export default function PlazaView() {
  const { playerRef, positionRef, pendingEntranceId, motionStore } = usePlayerMovement();
  usePlazaSocket(positionRef);
  const plazaNickname = useStore(plazaStore, (state) =>
    state.myMemberId === null ? undefined : state.participants[state.myMemberId]?.nickname,
  );
  const nickname = useMyInfo().data?.nickname ?? plazaNickname ?? '';
  const [justLoggedIn] = useState(() => !authStore.getState().plazaWelcomed);
  const [showWelcome, setShowWelcome] = useState(justLoggedIn);
  const { today, rewarded } = useAttendanceReward();
  const rewardNotifiedOn = useStore(authStore, (state) => state.rewardNotifiedOn);
  const showReward = !showWelcome && rewarded && rewardNotifiedOn !== today;

  useEffect(() => {
    if (!showWelcome) return;
    authStore.getState().markPlazaWelcomed();
    const timer = window.setTimeout(() => setShowWelcome(false), TOAST_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [showWelcome]);

  useEffect(() => {
    if (!showReward) return;
    const timer = window.setTimeout(
      () => authStore.getState().markRewardNotified(today),
      TOAST_DURATION_MS,
    );
    return () => window.clearTimeout(timer);
  }, [showReward, today]);

  const tradeNotice = useTradeRequestNotice(showWelcome || showReward, TOAST_DURATION_MS);
  const toastMessage = pendingEntranceId
    ? `${BUILDING_LABELS[pendingEntranceId]}은 준비 중이에요`
    : showWelcome
      ? `${nickname}님 안녕하세요. 오늘도 좋은 하루 되세요!`
      : showReward
        ? `출석 보상 ${ATTENDANCE_REWARD.toLocaleString('ko-KR')} 코인을 받았어요!`
        : tradeNotice;

  return (
    <div className="absolute inset-0 z-0 overflow-hidden bg-plaza-grass">
      <div
        className="absolute top-1/2 left-1/2 -translate-1/2 font-jua [image-rendering:pixelated]"
        style={
          {
            '--s': PLAZA_SCALE,
            width: px(PLAZA_WIDTH),
            height: px(PLAZA_HEIGHT),
          } as CSSProperties
        }
      >
        <Image
          src={PLAZA_BACKGROUND}
          alt=""
          fill
          unoptimized
          priority
          draggable={false}
          className="pointer-events-none select-none"
        />

        {PLAZA_OBJECTS.map((object) => (
          <Image
            key={object.id}
            src={`${PLAZA_IMAGE_DIR}/${object.image}`}
            alt={object.label ?? ''}
            width={object.w}
            height={object.h}
            unoptimized
            draggable={false}
            className="pointer-events-none absolute max-w-none select-none"
            style={{
              left: px(object.x),
              top: px(object.y),
              width: px(object.w),
              height: px(object.h),
              zIndex: object.zY,
            }}
          />
        ))}

        {BUILDING_SIGNS.map((sign) => (
          <span
            key={sign.id}
            className="pointer-events-none absolute -translate-1/2 leading-none whitespace-nowrap select-none"
            style={{
              left: px(sign.x),
              top: px(sign.y),
              fontSize: px(sign.size),
              color: sign.color,
              zIndex: 1000,
            }}
          >
            {BUILDING_LABELS[sign.id]}
          </span>
        ))}

        <div
          ref={playerRef}
          className="pointer-events-none absolute"
          style={{
            left: 'calc(var(--x) * var(--s) * 1px)',
            top: 'calc(var(--y) * var(--s) * 1px)',
          }}
        >
          <PlayerCharacter motionStore={motionStore} nickname={nickname} />
        </div>

        <RemoteCharacters />
      </div>

      {toastMessage && <Toast message={toastMessage} />}
      <PlazaChat />
    </div>
  );
}

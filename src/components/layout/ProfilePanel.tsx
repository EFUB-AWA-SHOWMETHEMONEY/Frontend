'use client';
import Image from 'next/image';
import { useId, useState, type SubmitEvent } from 'react';
import Button from '@/components/common/Button';
import Character from '@/components/common/Character';
import DuplicateCheckButton from '@/components/common/DuplicateCheckButton';
import { AGE_OPTIONS, NICKNAME_MAX_LENGTH } from '@/constants/signup';
import { useLogout } from '@/hooks/useLogout';
import { useMyCharacter } from '@/hooks/useMyCharacter';
import { useMyInfo } from '@/hooks/useMyInfo';
import {
  NICKNAME_CHECK_MESSAGES,
  canRequestNicknameCheck,
  useNicknameCheck,
} from '@/hooks/useNicknameCheck';
import { isDuplicateNicknameError, useUpdateMyInfo } from '@/hooks/useUpdateMyInfo';
import type { MemberProfile, UpdateMyInfoRequest } from '@/types/member';
import HeaderPanel from './HeaderPanel';
import WithdrawDialog from './WithdrawDialog';

const CARD_CLASS =
  'flex items-center gap-4 overflow-hidden rounded-xl border-[3px] border-brown-muted bg-white px-5 py-3 text-xl whitespace-nowrap';
const EDIT_CARD_CLASS = `${CARD_CLASS} focus-within:border-brown-dark`;
const READONLY_CARD_CLASS =
  'flex items-center gap-4 overflow-hidden rounded-xl border-[3px] border-brown-light bg-cream px-5 py-3 text-xl whitespace-nowrap';
const EDIT_INPUT_CLASS = 'min-w-0 flex-1 bg-transparent text-[#1c1b1f] outline-none';

export default function ProfilePanel({ onClose }: { onClose: () => void }) {
  const logout = useLogout();
  const [confirmingWithdraw, setConfirmingWithdraw] = useState(false);
  const { species, item } = useMyCharacter();
  const myInfo = useMyInfo();
  const [editing, setEditing] = useState(false);
  const profile = myInfo.data;

  const rows = [
    { label: '이름', value: profile?.name },
    { label: '닉네임', value: profile?.nickname },
    { label: '나이', value: profile && `만 ${profile.age}세` },
  ];

  return (
    <HeaderPanel
      title="프로필"
      side="left"
      onClose={onClose}
      actions={
        <button
          type="button"
          aria-label="프로필 수정"
          aria-pressed={editing}
          disabled={!profile}
          onClick={() => setEditing((value) => !value)}
          className="size-8 shrink-0 cursor-pointer disabled:cursor-default disabled:opacity-50"
        >
          <Image src="/assets/ui/edit.svg" alt="" width={32} height={32} />
        </button>
      }
    >
      <div className="relative h-75 w-125 shrink-0 overflow-hidden rounded-[20px]">
        <Image
          src="/assets/profile/profile-bg.png"
          alt=""
          width={704}
          height={424}
          className="absolute top-[-0.19%] left-0 h-[100.38%] w-full max-w-none"
        />
        <div className="absolute -top-8.5 left-38">
          <Character species={species} item={item} direction="left" scale={12} label="내 캐릭터" />
        </div>
      </div>
      {editing && profile ? (
        <ProfileEditForm
          profile={profile}
          onCancel={() => setEditing(false)}
          onSaved={() => setEditing(false)}
        />
      ) : (
        <>
          <dl aria-busy={myInfo.isPending} className="flex flex-col gap-5">
            {rows.map(({ label, value }) => (
              <div key={label} className={CARD_CLASS}>
                <dt className="text-brown-muted">{label}</dt>
                <dd className="truncate text-[#1c1b1f]">
                  {myInfo.isPending ? <span className="text-brown-light">불러오는 중</span> : value}
                </dd>
              </div>
            ))}
          </dl>
          {myInfo.isError && (
            <p role="alert" className="text-sm text-red">
              내 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요
            </p>
          )}
          <div className="mt-auto flex flex-col items-end gap-2 text-xl">
            <div className="flex items-center gap-4">
              <button
                type="button"
                disabled={logout.isPending}
                onClick={() => logout.mutate()}
                className="cursor-pointer text-brown-muted hover:underline disabled:cursor-default disabled:no-underline"
              >
                {logout.isPending ? '로그아웃 중' : '로그아웃'}
              </button>
              <span aria-hidden className="h-5 w-0.5 bg-brown-light" />
              <button
                type="button"
                disabled={logout.isPending}
                onClick={() => setConfirmingWithdraw(true)}
                className="cursor-pointer text-red hover:underline disabled:cursor-default disabled:no-underline"
              >
                탈퇴
              </button>
            </div>
            {logout.isError && (
              <p role="alert" className="text-sm text-red">
                로그아웃에 실패했어요. 다시 시도해 주세요
              </p>
            )}
          </div>
        </>
      )}
      {confirmingWithdraw && <WithdrawDialog onClose={() => setConfirmingWithdraw(false)} />}
    </HeaderPanel>
  );
}

interface ProfileEditFormProps {
  profile: MemberProfile;
  onCancel: () => void;
  onSaved: () => void;
}

function ProfileEditForm({ profile, onCancel, onSaved }: ProfileEditFormProps) {
  const update = useUpdateMyInfo();
  const [nickname, setNickname] = useState(profile.nickname);
  const [age, setAge] = useState(String(profile.age));
  const nicknameMessageId = useId();

  const trimmedNickname = nickname.trim();
  const nicknameChanged = trimmedNickname !== profile.nickname;
  const needsNicknameCheck = trimmedNickname.toLowerCase() !== profile.nickname.toLowerCase();
  const nicknameRejected =
    isDuplicateNicknameError(update.error) && update.variables?.nickname === trimmedNickname;
  const nicknameCheck = useNicknameCheck(trimmedNickname);
  const isNicknameTooLong = trimmedNickname.length > NICKNAME_MAX_LENGTH;
  const isNicknameFormatValid = trimmedNickname !== '' && !isNicknameTooLong;
  const nicknameMessage = isNicknameTooLong
    ? { text: `닉네임은 ${NICKNAME_MAX_LENGTH}자 이하로 입력해 주세요`, tone: 'error' }
    : nicknameRejected
      ? NICKNAME_CHECK_MESSAGES.taken
      : !needsNicknameCheck
        ? undefined
        : nicknameCheck.status === 'idle'
          ? { text: '닉네임을 바꾸면 중복확인이 필요해요', tone: 'error' }
          : NICKNAME_CHECK_MESSAGES[nicknameCheck.status];
  const canSave =
    isNicknameFormatValid &&
    !nicknameRejected &&
    (!needsNicknameCheck || nicknameCheck.status === 'available') &&
    !update.isPending;

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSave) return;
    const changes: UpdateMyInfoRequest = {};
    if (nicknameChanged) changes.nickname = trimmedNickname;
    if (Number(age) !== profile.age) changes.age = Number(age);
    if (Object.keys(changes).length === 0) {
      onSaved();
      return;
    }
    update.mutate(changes, { onSuccess: onSaved });
  };

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col gap-5">
      <div className={READONLY_CARD_CLASS}>
        <span className="text-brown-muted">이름</span>
        <span className="truncate text-brown-muted">{profile.name}</span>
      </div>
      <div>
        <label className={EDIT_CARD_CLASS}>
          <span className="text-brown-muted">닉네임</span>
          <input
            autoFocus
            autoComplete="nickname"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            aria-describedby={nicknameMessageId}
            aria-invalid={nicknameMessage?.tone === 'error' || undefined}
            className={EDIT_INPUT_CLASS}
          />
          {needsNicknameCheck && (
            <DuplicateCheckButton
              label="닉네임 중복확인"
              size="small"
              pending={nicknameCheck.status === 'pending'}
              disabled={!isNicknameFormatValid || !canRequestNicknameCheck(nicknameCheck.status)}
              onClick={nicknameCheck.check}
            />
          )}
        </label>
        <p
          id={nicknameMessageId}
          aria-live="polite"
          className={`px-1 text-sm leading-[18px] ${nicknameMessage ? 'mt-[5px]' : ''} ${nicknameMessage?.tone === 'success' ? 'text-green' : 'text-red'}`}
        >
          {nicknameMessage?.text}
        </p>
      </div>
      <label className={`${EDIT_CARD_CLASS} relative`}>
        <span className="text-brown-muted">나이</span>
        <select
          value={age}
          onChange={(event) => setAge(event.target.value)}
          className={`${EDIT_INPUT_CLASS} cursor-pointer appearance-none pr-8`}
        >
          {AGE_OPTIONS.map((option) => (
            <option key={option} value={option}>
              만 {option}세
            </option>
          ))}
        </select>
        <Image
          src="/assets/ui/bank-select-arrow.png"
          alt=""
          width={24}
          height={24}
          className="pointer-events-none absolute top-1/2 right-5 -translate-y-1/2"
        />
      </label>
      {update.isError && !isDuplicateNicknameError(update.error) && (
        <p role="alert" className="text-sm text-red">
          정보 수정에 실패했어요. 다시 시도해 주세요
        </p>
      )}
      <div className="mt-auto flex justify-end gap-5">
        <Button variant="secondary" size="close" disabled={update.isPending} onClick={onCancel}>
          취소
        </Button>
        <Button type="submit" size="close" disabled={!canSave}>
          {update.isPending ? '저장 중' : '저장'}
        </Button>
      </div>
    </form>
  );
}

'use client';
import Image from 'next/image';
import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';
import { useStore } from 'zustand';
import Button from '@/components/common/Button';
import Character from '@/components/common/Character';
import DuplicateCheckButton from '@/components/common/DuplicateCheckButton';
import { AGE_OPTIONS, NAME_MAX_LENGTH, NICKNAME_MAX_LENGTH } from '@/constants/signup';
import { useLogout } from '@/hooks/useLogout';
import {
  NICKNAME_CHECK_MESSAGES,
  canRequestNicknameCheck,
  useNicknameCheck,
} from '@/hooks/useNicknameCheck';
import { memberStore, type MemberProfile } from '@/stores/memberStore';

const CARD_CLASS =
  'flex items-center gap-4 overflow-hidden rounded-xl border-[3px] border-brown-muted bg-white px-5 py-3 text-xl whitespace-nowrap';
const EDIT_CARD_CLASS = `${CARD_CLASS} focus-within:border-brown-dark`;
const EDIT_INPUT_CLASS = 'min-w-0 flex-1 bg-transparent text-[#1c1b1f] outline-none';

export default function ProfilePanel({ onClose }: { onClose: () => void }) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const logout = useLogout();
  const [editing, setEditing] = useState(false);
  const name = useStore(memberStore, (state) => state.name);
  const nickname = useStore(memberStore, (state) => state.nickname);
  const age = useStore(memberStore, (state) => state.age);

  useEffect(() => {
    closeRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const rows = [
    { label: '이름', value: name },
    { label: '닉네임', value: nickname },
    { label: '나이', value: `만 ${age}세` },
  ];

  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="absolute top-[calc(100%+56px)] -left-0.75 z-10 flex h-200 w-145 flex-col gap-10 rounded-[20px] border-[3px] border-[#1c1b1f] bg-ivory p-10 font-jua drop-shadow-[0_10px_10px_rgba(0,0,0,0.3)]"
    >
      <div className="flex items-center gap-5">
        <h2 id={titleId} className="min-w-0 flex-1 text-[32px] text-black">
          프로필
        </h2>
        <button
          type="button"
          aria-label="프로필 수정"
          aria-pressed={editing}
          onClick={() => setEditing((value) => !value)}
          className="size-8 shrink-0 cursor-pointer"
        >
          <Image src="/assets/ui/edit.svg" alt="" width={32} height={32} />
        </button>
        <button
          ref={closeRef}
          type="button"
          aria-label="닫기"
          onClick={onClose}
          className="size-8 shrink-0 cursor-pointer"
        >
          <Image src="/assets/ui/close.svg" alt="" width={32} height={32} />
        </button>
      </div>
      <div className="relative h-75 w-125 shrink-0 overflow-hidden rounded-[20px]">
        <Image
          src="/assets/profile/profile-bg.png"
          alt=""
          width={704}
          height={424}
          className="absolute top-[-0.19%] left-0 h-[100.38%] w-full max-w-none"
        />
        <div className="absolute -top-8.5 left-38">
          <Character species="tiger" direction="left" scale={12} label="내 캐릭터" />
        </div>
      </div>
      {editing ? (
        <ProfileEditForm
          profile={{ name, nickname, age }}
          onCancel={() => setEditing(false)}
          onSave={(profile) => {
            if (memberStore.getState().updateProfile(profile)) setEditing(false);
          }}
        />
      ) : (
        <>
          <dl className="flex flex-col gap-5">
            {rows.map(({ label, value }) => (
              <div key={label} className={CARD_CLASS}>
                <dt className="text-brown-muted">{label}</dt>
                <dd className="truncate text-[#1c1b1f]">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-auto flex flex-col items-end gap-2 text-xl">
            <button
              type="button"
              disabled={logout.isPending}
              onClick={() => logout.mutate()}
              className="cursor-pointer text-brown-muted hover:underline disabled:cursor-default disabled:no-underline"
            >
              {logout.isPending ? '로그아웃 중' : '로그아웃'}
            </button>
            {logout.isError && (
              <p role="alert" className="text-sm text-red">
                로그아웃에 실패했어요. 다시 시도해 주세요
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}

interface ProfileEditFormProps {
  profile: MemberProfile;
  onCancel: () => void;
  onSave: (profile: MemberProfile) => void;
}

function ProfileEditForm({ profile, onCancel, onSave }: ProfileEditFormProps) {
  const [name, setName] = useState(profile.name);
  const [nickname, setNickname] = useState(profile.nickname);
  const [age, setAge] = useState(String(profile.age));
  const nicknameMessageId = useId();

  const trimmedName = name.trim();
  const trimmedNickname = nickname.trim();
  const nicknameChanged = trimmedNickname !== profile.nickname;
  const nicknameCheck = useNicknameCheck(trimmedNickname);
  const isNicknameTooLong = trimmedNickname.length > NICKNAME_MAX_LENGTH;
  const isNicknameFormatValid = trimmedNickname !== '' && !isNicknameTooLong;
  const nicknameMessage = isNicknameTooLong
    ? { text: `닉네임은 ${NICKNAME_MAX_LENGTH}자 이하로 입력해 주세요`, tone: 'error' }
    : !nicknameChanged
      ? undefined
      : nicknameCheck.status === 'idle'
        ? { text: '닉네임을 바꾸면 중복확인이 필요해요', tone: 'error' }
        : NICKNAME_CHECK_MESSAGES[nicknameCheck.status];
  const canSave =
    trimmedName !== '' &&
    isNicknameFormatValid &&
    (!nicknameChanged || nicknameCheck.status === 'available');

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSave) return;
    onSave({ name: trimmedName, nickname: trimmedNickname, age: Number(age) });
  };

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col gap-5">
      <label className={EDIT_CARD_CLASS}>
        <span className="text-brown-muted">이름</span>
        <input
          autoFocus
          autoComplete="name"
          maxLength={NAME_MAX_LENGTH}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={EDIT_INPUT_CLASS}
        />
      </label>
      <div>
        <label className={EDIT_CARD_CLASS}>
          <span className="text-brown-muted">닉네임</span>
          <input
            autoComplete="nickname"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            aria-describedby={nicknameMessageId}
            aria-invalid={nicknameMessage?.tone === 'error' || undefined}
            className={EDIT_INPUT_CLASS}
          />
          {nicknameChanged && (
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
      <div className="mt-auto flex justify-end gap-5">
        <Button variant="secondary" size="close" onClick={onCancel}>
          취소
        </Button>
        <Button type="submit" size="close" disabled={!canSave}>
          저장
        </Button>
      </div>
    </form>
  );
}

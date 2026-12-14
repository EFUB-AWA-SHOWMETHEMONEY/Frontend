'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import Button, { buttonStyles } from '@/components/common/Button';
import CharacterAvatar from '@/components/common/CharacterAvatar';
import Input from '@/components/common/Input';
import { TRADE_USERS, type TradeUser } from '@/constants/trade';

function SearchGuide({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex w-full flex-col items-center gap-10 rounded-[20px] border-3 border-black bg-white py-10 text-center">
      <Image src="/assets/ui/users.svg" alt="" width={48} height={48} />
      <div className="flex flex-col gap-3">
        <p className="text-[32px] text-black">{title}</p>
        <p className="text-[28px] text-brown-muted">{description}</p>
      </div>
    </div>
  );
}

export default function TradeSearch({
  requestDisabled,
  pendingUserId,
  onRequest,
}: {
  requestDisabled: boolean;
  pendingUserId: number | null;
  onRequest: (user: TradeUser) => void;
}) {
  const [query, setQuery] = useState('');
  const [keyword, setKeyword] = useState('');
  const results = keyword ? TRADE_USERS.filter((user) => user.nickname.includes(keyword)) : [];

  return (
    <>
      <h1 className="absolute top-[176px] left-[70px] text-[40px] leading-[61px] text-black [-webkit-text-stroke:16px_#FFFDF9] [paint-order:stroke_fill]">
        거래장
      </h1>
      <div className="absolute top-[284px] left-[50px] flex h-[659px] w-[1820px] flex-col justify-center gap-[60px] rounded-[20px] bg-ivory px-20 py-10">
        <section aria-labelledby="trade-search-title" className="flex flex-col gap-5">
          <h2 id="trade-search-title" className="text-[32px] text-black">
            거래할 유저 검색
          </h2>
          <form
            role="search"
            className="flex items-center gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              setKeyword(query.trim());
            }}
          >
            <Input
              aria-label="닉네임"
              placeholder="닉네임을 입력해주세요"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="h-[60px] flex-1"
              inputClassName="text-2xl! text-black!"
            />
            <Button
              type="submit"
              variant="selected"
              size="tab"
              className="w-auto! gap-2.5 border-b-3! bg-black! px-10!"
            >
              <Image src="/assets/ui/search-white.svg" alt="" width={25} height={25} />
              검색
            </Button>
          </form>
        </section>
        <section aria-labelledby="trade-result-title" className="flex flex-col gap-5">
          <h2 id="trade-result-title" className="text-[32px] text-black">
            검색 결과
          </h2>
          {!keyword ? (
            <SearchGuide
              title="거래할 유저의 닉네임을 검색해주세요"
              description="검색 결과에서 거래 상대를 선택할 수 있어요"
            />
          ) : results.length === 0 ? (
            <SearchGuide
              title={`'${keyword}' 닉네임의 유저가 없어요`}
              description="닉네임을 다시 확인해주세요"
            />
          ) : (
            <ul className="flex h-[327px] flex-col gap-2.5 overflow-y-auto rounded-[20px] border-3 border-black bg-white px-10 py-5">
              {results.map((user) => (
                <li
                  key={user.id}
                  className="flex shrink-0 items-center gap-5 border-b border-disabled pb-2.5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <CharacterAvatar species={user.species} />
                    <span className="truncate text-[28px] text-black">{user.nickname}</span>
                  </div>
                  <Button
                    size="close"
                    className="w-auto! px-10!"
                    aria-label={`${user.nickname}님에게 거래 요청`}
                    disabled={requestDisabled}
                    onClick={() => onRequest(user)}
                  >
                    {user.id === pendingUserId ? '응답 대기' : '거래 요청'}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <div className="absolute top-[976px] left-[652px]">
        <Link href="/" className={buttonStyles({ variant: 'secondary', size: 'exit' })}>
          <span className="inline-flex items-center justify-center gap-[0.25em]">
            <Image src="/assets/ui/arrow-left.svg" alt="" width={32} height={32} />
            <span>거래장 나가기</span>
          </span>
        </Link>
      </div>
    </>
  );
}

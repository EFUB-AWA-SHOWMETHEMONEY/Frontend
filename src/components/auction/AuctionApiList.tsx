'use client';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { auctionApi } from '@/api/auction';
import { catalogItemImage, shopItemsQuery } from '@/api/shop';
import { financeError, koreanDateTime, requireMoney, serverTime } from '@/api/finance';
import { useFinanceMutation } from '@/hooks/useFinanceMutation';
import { useInventory } from '@/hooks/useInventory';
import { useMyInfo } from '@/hooks/useMyInfo';
import type { AuctionSummary, AuctionType, CreateAuctionInput } from '@/types/auction';
import AuctionList from './AuctionList';
import AuctionCreateModal from './AuctionCreateModal';
export default function AuctionApiList() {
  const router = useRouter(),
    member = useMyInfo(),
    inventory = useInventory(),
    mutation = useFinanceMutation();
  const list = useQuery({
    queryKey: ['auction', 'list'],
    queryFn: ({ signal }) => auctionApi.list(signal),
    refetchInterval: 15000,
  });
  const catalog = useQuery(shopItemsQuery);
  const [filter, setFilter] = useState<AuctionType | 'ALL'>('ALL'),
    [page, setPage] = useState(1),
    [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<{ message: string; sequence: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const auctions: AuctionSummary[] = (list.data?.auctions ?? []).map((a) => {
    const beforeEntry = a.status === 'READY' && now < serverTime(a.readyStartTime);
    const entryClosed = a.entryDeadline !== null && now >= serverTime(a.entryDeadline);
    return {
      id: String(a.auctionId),
      itemId: '',
      itemName: a.itemInfo.itemName,
      itemImage: catalogItemImage(a.itemInfo.imageUrl, catalog.data?.itemList, {
        name: a.itemInfo.itemName,
      }),
      type: a.type,
      startingPrice: requireMoney(a.startPrice),
      startTime: new Date(serverTime(a.readyStartTime)).toISOString(),
      participantCount: 0,
      participantCapacity: 0,
      countsUnknown: true,
      status: a.status === 'READY' ? 'SCHEDULED' : 'IN_PROGRESS',
      beforeEntry,
      canEnter:
        Boolean(member.data) &&
        a.auctionOwner.memberId !== member.data?.memberId &&
        !beforeEntry &&
        !entryClosed,
    };
  });
  async function create(input: CreateAuctionInput) {
    try {
      const result = await mutation.run(() =>
        auctionApi.create({
          inventoryId: Number(input.ownedItemInstanceId),
          type: input.type,
          startPrice: input.startingPrice,
          readyStartTime: koreanDateTime(new Date(input.startTime)),
        }),
      );
      if (!result) return '생성 결과를 확인해 주세요. 목록을 조회한 뒤 다시 시도해 주세요.';
      setCreating(false);
      setFilter('ALL');
      setPage(1);
      setNotice({ message: '경매가 생성되었어요.', sequence: Date.now() });
      return null;
    } catch (error) {
      return financeError(error);
    }
  }
  return (
    <>
      <AuctionList
        auctions={auctions}
        filter={filter}
        page={page}
        notice={notice}
        onFilterChange={(v) => {
          setFilter(v);
          setPage(1);
        }}
        onPageChange={setPage}
        onCreate={() => setCreating(true)}
        onEnter={(id) => router.push(`/auction/${id}`)}
      />
      {(list.isPending || list.isError || mutation.error || inventory.isError) && (
        <div
          role="status"
          className="absolute top-[220px] left-[330px] z-10 rounded-xl bg-ivory p-4 text-xl"
        >
          {mutation.error ||
            (list.error
              ? financeError(list.error)
              : inventory.error
                ? financeError(inventory.error)
                : '불러오는 중…')}{' '}
          {list.isError && <button onClick={() => void list.refetch()}>다시 조회</button>}
        </div>
      )}
      {creating && (
        <AuctionCreateModal
          onClose={() => setCreating(false)}
          onCreate={create}
          inventory={{
            hydrated: inventory.isSuccess,
            items: (inventory.data?.inventoryList ?? [])
              .filter((i) => !i.isEquipped)
              .map((i) => ({
                instanceId: String(i.inventoryId),
                product: { name: i.name, image: i.imageUrl || `/assets/items/${i.itemCode}.svg` },
              })),
          }}
        />
      )}
    </>
  );
}

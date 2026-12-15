'use client';
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { shopApi, type ShopItem } from '@/api/shop';
import { fetchItem } from '@/api/item';
import { financeError, validMoney } from '@/api/finance';
import { useMyMoney } from '@/hooks/useMyMoney';
import { useFinanceMutation } from '@/hooks/useFinanceMutation';
import { ShopView, type ShopProductView } from './ShopMain';
export function shopProductView(item: ShopItem): ShopProductView {
  return {
    id: String(item.itemId),
    name: item.name,
    purchasePrice: item.price,
    salePrice: 0,
    category: item.category === 'HAT' ? 'hat' : 'face',
    categoryLabel: { HAT: '모자', GLASSES: '안경', ACCESSORY: '장식' }[item.category],
    image: item.imageUrl || `/assets/items/${item.itemCode}.svg`,
    description: '',
  };
}
export default function ShopApiMain() {
  const client = useQueryClient(),
    money = useMyMoney(),
    mutation = useFinanceMutation();
  const [detailError, setDetailError] = useState(''),
    [loadingDetail, setLoadingDetail] = useState(false),
    detailLock = useRef(false);
  const items = useQuery({
    queryKey: ['shop', 'items'],
    queryFn: ({ signal }) => shopApi.items(signal),
    staleTime: 30000,
  });
  const error =
    detailError ||
    mutation.error ||
    (items.error ? financeError(items.error) : money.error ? financeError(money.error) : '');
  return (
    <ShopView
      remote={{
        products: (items.data?.itemList ?? []).map(shopProductView),
        balance: money.data?.money ?? 0,
        ready: items.isSuccess && money.isSuccess,
        pending: mutation.pending || loadingDetail,
        error,
        loading: items.isPending,
        retry: () => {
          setDetailError('');
          mutation.setError('');
          void items.refetch();
          void money.refetch();
        },
        detail: async (product) => {
          if (detailLock.current) return null;
          detailLock.current = true;
          setLoadingDetail(true);
          setDetailError('');
          mutation.setError('');
          try {
            const detail = await client.fetchQuery({
              queryKey: ['shop', 'item', product.id],
              queryFn: ({ signal }) => fetchItem(Number(product.id), signal),
              staleTime: 0,
            });
            if (!detail.forSale) throw new Error('상점에서 판매하지 않는 아이템입니다.');
            return {
              ...product,
              name: detail.name,
              image: detail.imageUrl || product.image,
              purchasePrice: detail.price,
              description: detail.description,
            };
          } catch (cause) {
            setDetailError(financeError(cause));
            return null;
          } finally {
            detailLock.current = false;
            setLoadingDetail(false);
          }
        },
        purchase: async (product) => {
          if (
            !money.data ||
            !validMoney(product.purchasePrice) ||
            product.purchasePrice > money.data.money
          ) {
            mutation.setError('잔액과 가격을 확인해주세요.');
            return false;
          }
          const result = await mutation.run(() => shopApi.purchase(Number(product.id)));
          return Boolean(result);
        },
      }}
    />
  );
}

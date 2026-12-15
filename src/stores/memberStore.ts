import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { bankProductGroups } from '../constants/bank';
import { createMockBankSubscription, type MockBankSubscription } from '../utils/bank';
import { mockMemberAccount } from '../constants/member';
import { createShopState, type ShopState } from './shopStore';

interface MemberState extends ShopState {
  savings: number;
  subscriptions: (MockBankSubscription & { requestId: string })[];
  hydrated: boolean;
  finishHydration: () => void;
  subscribeToBank: (
    productId: string,
    amount: number,
    months: number,
    requestId: string,
  ) => boolean;
  /** Public bid coins held per mock auction (auction policy 2026-11-23: deduct on bid). */
  auctionHolds: Record<string, number>;
  credit: (amount: number) => boolean;
  holdAuctionBid: (auctionId: string, amount: number) => boolean;
  releaseAuctionHold: (auctionId: string) => void;
  settleAuctionWin: (auctionId: string, amount: number, type: 'PUBLIC' | 'PRIVATE') => boolean;
}

/** One mock ledger keeps the member balance, inventory and savings consistent. */
export const createMemberStore = (storage?: StateStorage) => {
  const backingStorage: StateStorage = {
    getItem: (name) => {
      const source = storage ?? localStorage;
      // Import the previous bank ledger only when no shared ledger has been saved.
      return Promise.resolve(source.getItem(name)).then(async (saved) => {
        if (saved !== null) return saved;
        return source.getItem('moamoa-bank-mock-v1');
      });
    },
    setItem: (name, value) => (storage ?? localStorage).setItem(name, value),
    removeItem: (name) => (storage ?? localStorage).removeItem(name),
  };
  return createStore<MemberState>()(
    persist(
      (set, get, api) => {
        const shop = createShopState(set, get, api);
        return {
          ...shop,
          savings: mockMemberAccount.savings,
          subscriptions: [],
          hydrated: false,
          finishHydration: () => set({ hydrated: true }),
          purchase: (id) =>
            get().hydrated ? shop.purchase(id) : { ok: false, reason: 'not-ready' },
          sell: (id) => (get().hydrated ? shop.sell(id) : { ok: false, reason: 'not-ready' }),
          subscribeToBank: (productId, amount, months, requestId) => {
            const state = get();
            if (
              !state.hydrated ||
              !requestId ||
              state.subscriptions.some((s) => s.requestId === requestId)
            )
              return false;
            const product = bankProductGroups
              .flatMap((g) => g.products)
              .find((p) => p.id === productId);
            if (!product) return false;
            const subscription = createMockBankSubscription(product, amount, months, state.balance);
            if (!subscription) return false;
            set({
              balance: state.balance - amount,
              savings: state.savings + amount,
              subscriptions: [...state.subscriptions, { ...subscription, requestId }],
            });
            return true;
          },
          auctionHolds: {},
          credit: (amount) => {
            if (!get().hydrated || !Number.isSafeInteger(amount) || amount < 0) return false;
            set((state) => ({ balance: state.balance + amount }));
            return true;
          },
          // A new Public bid returns this member's previous hold on the same auction first.
          holdAuctionBid: (auctionId, amount) => {
            const state = get();
            const available = state.balance + (state.auctionHolds[auctionId] ?? 0);
            if (
              !state.hydrated ||
              !Number.isSafeInteger(amount) ||
              amount <= 0 ||
              amount > available
            )
              return false;
            set({
              balance: available - amount,
              auctionHolds: { ...state.auctionHolds, [auctionId]: amount },
            });
            return true;
          },
          releaseAuctionHold: (auctionId) => {
            const { [auctionId]: held, ...rest } = get().auctionHolds;
            if (held === undefined) return;
            set((state) => ({ balance: state.balance + held, auctionHolds: rest }));
          },
          // Public: already paid at bid time, so only the hold is cleared. Private: charged at close.
          settleAuctionWin: (auctionId, amount, type) => {
            const state = get();
            const { [auctionId]: held, ...rest } = state.auctionHolds;
            if (type === 'PUBLIC') {
              if (held === undefined) return false;
              set({ auctionHolds: rest, balance: state.balance + held - amount });
              return true;
            }
            if (!state.hydrated || amount > state.balance) return false;
            set({ balance: state.balance - amount });
            return true;
          },
        };
      },
      {
        name: 'moamoa-member-mock-v1',
        version: 1,
        storage: createJSONStorage(() => backingStorage),
        skipHydration: true,
        onRehydrateStorage: () => (state, error) => {
          if (!error) state?.finishHydration();
        },
        partialize: ({
          balance,
          savings,
          subscriptions,
          inventory,
          nextInstanceId,
          auctionHolds,
        }) => ({
          auctionHolds,
          balance,
          savings,
          subscriptions,
          inventory,
          nextInstanceId,
        }),
      },
    ),
  );
};

export const memberStore = createMemberStore();
let hydration: Promise<void> | undefined;
export function hydrateMemberStore() {
  // The mock auction store is in-memory and resets on every full page load, so coins held
  // for its Public bids are returned once per load. Never applies to the real API mode.
  return (hydration ??= Promise.resolve(memberStore.persist.rehydrate()).then(() => {
    for (const id of Object.keys(memberStore.getState().auctionHolds))
      memberStore.getState().releaseAuctionHold(id);
  }));
}

export async function resetMemberStore() {
  await hydrateMemberStore();
  memberStore.setState({ ...memberStore.getInitialState(), hydrated: true });
}

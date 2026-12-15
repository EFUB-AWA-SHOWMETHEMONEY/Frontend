import { requireMoney } from '../api/finance';
export interface PrivateCommit {
  amount: number;
  salt: string;
  hash: string;
  state: 'pending' | 'confirmed' | 'revealing' | 'revealed' | 'rejected';
  bidId?: number;
}
export interface CommitVault {
  commitDeadline?: string;
  revealDeadline?: string;
  active?: PrivateCommit;
  pending?: PrivateCommit;
}
export const commitKey = (memberId: number, auctionId: number) =>
  `moamoa:api:private:${memberId}:${auctionId}`;
export async function makePrivateCommit(amount: number): Promise<PrivateCommit> {
  requireMoney(amount);
  if (amount < 1) throw new Error('입찰 금액을 확인해 주세요.');
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('');
  return { amount, salt, hash: await hashPrivateBid(amount, salt), state: 'pending' };
}
export async function hashPrivateBid(amount: number, salt: string): Promise<string> {
  requireMoney(amount);
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${amount}:${salt}`),
  );
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}
export function readCommit(memberId: number, auctionId: number): CommitVault {
  const raw = localStorage.getItem(commitKey(memberId, auctionId));
  if (!raw) return {};
  const vault = JSON.parse(raw) as CommitVault;
  for (const entry of [vault.active, vault.pending])
    if (entry) {
      requireMoney(entry.amount);
      if (
        !/^[a-f0-9]{32}$/.test(entry.salt) ||
        !/^[a-f0-9]{64}$/.test(entry.hash) ||
        !['pending', 'confirmed', 'revealing', 'revealed', 'rejected'].includes(entry.state)
      )
        throw new Error('저장된 입찰 자료를 확인할 수 없어요.');
    }
  return vault;
}
export function saveCommit(memberId: number, auctionId: number, vault: CommitVault) {
  const key = commitKey(memberId, auctionId),
    json = JSON.stringify(vault);
  localStorage.setItem(key, json);
  if (localStorage.getItem(key) !== json)
    throw new Error('입찰 자료를 저장할 수 없어 제출을 중단했어요.');
}

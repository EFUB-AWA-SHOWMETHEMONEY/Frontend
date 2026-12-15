import { auctionApi } from './auction';
import { ApiError } from './client';
import { serverTime } from './finance';
import { hashPrivateBid, readCommit, saveCommit, makePrivateCommit } from '@/utils/privateBid';
/** The same cross-tab lock covers automatic and explicit reveal. Never retries an unknown outcome. */
export async function revealSavedCommit(memberId: number, id: number, automatic = false) {
  const task = async () => {
    const vault = readCommit(memberId, id),
      active = vault.active;
    if (!active || vault.pending) {
      if (automatic) return null;
      throw new Error('공개할 입찰을 확정할 수 없어요. 저장 자료를 보존하고 서버 확인이 필요해요.');
    }
    if (active.state === 'revealed') return null;
    if (active.state === 'revealing') {
      if (automatic) return null;
      throw new Error('이미 전송한 공개 요청의 응답이 불확실해요. 자동 재전송하지 않습니다.');
    }
    if (
      automatic &&
      (active.state !== 'confirmed' ||
        !vault.commitDeadline ||
        !vault.revealDeadline ||
        Date.now() < serverTime(vault.commitDeadline) ||
        Date.now() >= serverTime(vault.revealDeadline))
    )
      return null;
    if ((await hashPrivateBid(active.amount, active.salt)) !== active.hash)
      throw new Error('입찰 자료가 일치하지 않아 공개를 중단했어요.');
    saveCommit(memberId, id, { ...vault, active: { ...active, state: 'revealing' } });
    try {
      const result = await auctionApi.reveal(id, active.amount, active.salt);
      saveCommit(memberId, id, { ...vault, active: { ...active, state: 'revealed' } });
      return result;
    } catch (cause) {
      if (
        cause instanceof ApiError &&
        cause.status >= 400 &&
        cause.status < 500 &&
        cause.status !== 409
      )
        saveCommit(memberId, id, { ...vault, active: { ...active, state: 'rejected' } });
      throw cause;
    }
  };
  return typeof navigator !== 'undefined' && navigator.locks
    ? navigator.locks.request(`private-bid:${memberId}:${id}`, task)
    : task();
}

export async function submitPrivateCommit(
  memberId: number,
  id: number,
  amount: number,
  deadlines: { commitDeadline?: string; revealDeadline?: string },
) {
  const task = async () => {
    const previous = readCommit(memberId, id);
    if (previous.pending)
      throw new Error('이전 입찰 응답이 불확실해요. 저장 자료를 보존하고 서버 확인이 필요해요.');
    const pending = await makePrivateCommit(amount);
    saveCommit(memberId, id, { ...previous, pending });
    try {
      const accepted = await auctionApi.commit(id, pending.hash);
      saveCommit(memberId, id, {
        ...deadlines,
        active: { ...pending, state: 'confirmed', bidId: accepted.bidId },
      });
      return accepted;
    } catch (cause) {
      if (cause instanceof ApiError && cause.status >= 400 && cause.status < 500)
        saveCommit(memberId, id, previous);
      throw cause;
    }
  };
  return typeof navigator !== 'undefined' && navigator.locks
    ? navigator.locks.request(`private-bid:${memberId}:${id}`, task)
    : task();
}

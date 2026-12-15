import assert from 'node:assert/strict';
import test from 'node:test';
import { accounts, memberIds, TEST_MEMBER } from '../mock-server/store';
import { DEV_MOCK_LOGIN } from '../src/constants/member';

test('dev mock auto-login account is seeded in the mock server', () => {
  assert.ok(DEV_MOCK_LOGIN);
  assert.equal(DEV_MOCK_LOGIN.loginId, TEST_MEMBER.loginId);
  assert.equal(DEV_MOCK_LOGIN.password, TEST_MEMBER.password);
  const account = accounts.get(DEV_MOCK_LOGIN.loginId);
  assert.equal(account?.password, DEV_MOCK_LOGIN.password);
  assert.equal(memberIds.get(TEST_MEMBER.nickname), account?.memberId);
});

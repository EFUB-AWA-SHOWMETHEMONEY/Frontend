# 경매·은행·상점 API 연동 기록

## 실행 방법과 데이터 분리

- 기본값과 production은 실제 API 모드다. `NEXT_PUBLIC_API_URL`과 `NEXT_PUBLIC_SOCKET_URL`을 설정하고 기존 로그인 흐름을 이용한다.
- 개발 환경의 `NEXT_PUBLIC_FINANCE_MODE=mock`은 기존 로컬 경매·은행·상점 화면과 저장소를 사용한다. API 실패 시 자동 Mock 전환은 없다. 실제 서버 데이터는 로컬 Mock 저장소에 쓰지 않는다. Mock 모드의 해당 화면 상단 잔액은 Mock 잔액이다.
- 저장소의 기존 `npm run mock` 서버/개발 로그인과 위 로컬 UI Mock 모드는 별개다. 기존 서버에는 이 세 도메인의 API가 구현되어 있지 않다.
- 현재 로컬에는 `.env.example`만 있고 실제 백엔드 URL·인증 계정이 없어 실제 서버 요청/실시간 계약은 검증하지 못했다. 토큰·실제 환경 파일은 커밋하지 않았다.
- 기존 Axios 인증/단일 토큰 갱신을 재사용한다. 새 도메인 요청은 15초 제한이 있고 금액 변경 요청에 네트워크 자동 재시도는 없다. 성공/실패 후 회원·잔액·인벤토리·계좌·경매 캐시를 재조회한다.
- 신규 내 계좌 화면은 기존 Modal/Button을 사용한 최소 목록·상세 UI이며, 별도 디자인 시안 검증은 하지 않았다.

## API 연결

| 기능   | 연결                                                                                                                       |
| ------ | -------------------------------------------------------------------------------------------------------------------------- |
| 경매   | 목록, 생성, 입장/퇴장, 참가자, Public 최고 입찰/입찰, Private commit/reveal                                                |
| 실시간 | 기존 공용 STOMP 연결 재사용, 방 구독, 본인 입장 이벤트 후 스냅샷, 이벤트 버퍼, 재접속 초기화, 서버 종료 이벤트만 결과 표시 |
| 은행   | 상품 목록/상세, 가입, 내 계좌 목록/상세                                                                                    |
| 상점   | 판매 목록, 아이템 상세, 구매; 구매 후 회원·인벤토리 재조회                                                                 |

## 경매 계약과 확인 필요 사항

1. REST는 상세 문서의 `/api/auctions` 복수 경로를 따른다. Private reveal은 메타데이터 `/api/auctions/{id}/private/bids/reveal`을 채택했다. 본문의 `/api/auctions/{id}/reveal`과 충돌하므로 백엔드 확인 필요.
2. WebSocket 전체 계약이 제공되지 않았다. `src/api/auctionSocket.ts`, `src/utils/auctionEvents.ts`, `AuctionApiRoom.tsx`의 이벤트 처리부에 경계를 모았다. **채팅 SEND는 기존 광장 규칙을 참고한 가정** `/app/auctions/{id}/chat`, 본문 `{text}`다. `NEXT_PUBLIC_AUCTION_CHAT_DESTINATION`의 `{auctionId}` 템플릿으로 경로를 변경할 수 있다. 수신은 `auction_chat`의 text/content, memberId, nickname, ts를 처리한다. 실제 채팅 송수신 확인 필수.
3. 이벤트 공통 type/ts를 요구하고, auctionId가 있으면 방 ID와 일치해야 한다. auctionId가 생략된 이벤트는 구독 토픽의 방 ID로 한정한다. 본인 user_joined의 memberId를 입장 확인에 사용한다. 이벤트 이름/필드가 다르면 별도 어댑터 수정이 필요하다.
4. bid_accepted는 price/currentPrice, bidderId, nickname, newDeadline(epoch ms)을 처리한다. auction_opened 시 입장 응답으로 최신 마감 시각을 재조회한다. auction_closed는 SUCCESS/CLOSED + winnerId/finalPrice 또는 FAILED + winnerId=null만 정산 결과로 인정한다. 시각 경과로 낙찰·유찰을 만들지 않는다.
5. 종료 결과 REST 조회가 없어 종료 이벤트 유실 후 결과 복구를 보장할 수 없다. 활성 commit 조회 API도 없어 응답이 유실된 commit은 확정할 수 없다. 확인 필요 상태를 보존하고 재입찰을 차단한다.
6. 목록에는 인원수가 없어 `—`로 표시한다. 참가자 외형·좌석은 새로 배정하지 않았다. 참여자 목록은 스냅샷을 조회하며 기존 방 UI를 유지한다.
7. 2026-11-23 확정 사항에 따라 Private 정산은 서버 종료 시 차감/잔액 부족 시 다음 후보 처리다. 구 문서의 선점·환불 내용과 충돌하며 reveal 시 잔액 검사 여부도 백엔드 확인 필요. 클라이언트는 서버 결과를 따른다.
8. 공개 경매는 현재 최고 입찰자 재입찰을 막는다. 연장 문구는 남은 시간 10초 리셋이 아니라 기존 마감 +10초로 수정했다. 실제 연장·30초 조기 종료·최대 13분 제한은 서버가 결정한다.

## Private 입찰 자료

- SHA-256(UTF-8 `정수금액:salt`), 소문자 64자리 해시. salt는 crypto.getRandomValues 16바이트, 32자리 hex다.
- localStorage 키는 `moamoa:api:private:{회원ID}:{경매ID}`이며 요청 전에 저장·확인한다. 이전 확정 자료와 pending 자료를 분리한다. 명확한 4xx 거절은 이전 자료를 복원하고, 네트워크/5xx/잘못된 성공 응답은 pending을 남긴다.
- 커밋 응답이 확인된 자료만 자동 reveal 대상이다. 마감 시각을 함께 저장하므로 방을 나간 뒤에도 같은 브라우저에서 로그인한 앱을 열어두면 공개를 시도한다. 앱/브라우저가 닫혀 있거나 로그아웃 상태면 자동 실행할 수 없다.
- 자동·수동 공개는 같은 Web Lock과 상태를 사용한다. 전송 직전 revealing을 저장하고 성공 시 revealed로 바꾼다. 응답 유실은 재전송하지 않는다. 명확한 4xx(409 제외)는 rejected로 남겨 사용자가 직접 재시도할 수 있다. 자료는 임의 삭제하지 않는다.
- 여러 탭의 commit·공개는 동일 Web Lock을 사용해 직렬화한다. Web Locks 미지원 브라우저에서는 같은 회원의 여러 탭 동시 입찰을 피해야 한다. 클라이언트 시계와 서버 시계 차이로 공개가 너무 이르게 거절되면 방의 공개 버튼으로 다시 제출한다.

## 은행·상점 정책

- 은행 최신 상세는 예금만 지원한다. 적금·중도해지·추가 납입 API는 없으므로 실제 모드에서 제공하지 않는다.
- 예금 이율은 연이율이 아닌 **상품 전체 기간 %**, 기간은 일이다. 예상 이자는 정수 원금 × 이율 / 100을 소수점 이하 버림하며 부동소수 오차를 피한다. 가입 요청은 deposit만 보낸다. 최소·최대·잔액을 검증한다.
- 저축액은 서버 ACTIVE 계좌의 원금 합계다. 날짜가 지나도 서버 COMPLETED 응답 전에는 상태를 변경하지 않는다. 같은 상품 반복 가입은 허용하되 요청 중 중복 클릭을 차단한다.
- 상점은 동일 아이템 재구매를 허용한다. 구매 후 자동 장착하지 않는다. 실제 판매 API가 없어 판매 탭은 미지원 안내를 표시하며 Mock 판매는 보존했다.
- 상점 구매 명세에는 수량 증가가 있지만 인벤토리 응답에는 수량 필드가 없다. 수량 표시 및 경매 등록 가능 수량/장착 아이템 등록 정책은 확인 필요하다. 현재 경매 등록 선택에서는 장착된 행을 제외한다.
- 아이템 상세 예시의 price는 문자열, 표는 Long이다. 안전한 정수 숫자 문자열만 정규화한다. 서버 금액이 JS 안전 정수 범위를 넘으면 거래를 차단한다.
- LocalDateTime은 KST로 해석하며 사용자 OS 타임존에 의존하지 않는다.

## Git 보존 및 검증

- 기존 광장 팝업: `backup/plaza-popups-local` / e26c2de. 최신 develop의 팀 작업은 보존하며 별도 팝업 추가 구현은 하지 않았다.
- 기존 경매 UI: `feat/MOAMOA-87-auction-ui-polish` / 80b44c6.
- 통합: `integration/auction-bank-shop-api`. 공통·경매·은행·상점 기능별 브랜치를 테스트 후 순차 fast-forward 병합했다. 원격 push 없음.
- 브라우저/Computer Use/Playwright/스크린샷 검증은 수행하지 않았다. 타입 검사, Node 테스트, 전체 ESLint, production build로 검증한다.
- 실제 화면 확인: 경매 생성/입퇴장/Public 입찰/Private 마감 공개/재접속/결과, 은행 가입·내 계좌, 상점 상세·구매·잔액 갱신. 실서버에서 다중 사용자 경매와 WebSocket 계약 확인이 필요하다.

## 공통 Header·프로필·알림

- Header는 `MainShell`이 모든 화면에 공통으로 렌더링하며 광장과 의존 관계가 없다. 프로필(`ProfilePanel`)과 알림(`NotificationPanel`) 팝업은 develop에서 팀원 작업(MOAMOA-93, MOAMOA-103)으로 이미 구현·연동되어 있어 재구현하지 않았다.
  - 프로필: `GET /api/members/me`, 정보 수정(닉네임 중복 확인 포함), 로그아웃, 탈퇴.
  - 알림: `GET /api/notifications`(unreadCount 배지), 읽음, 삭제, 알림 표시 ON/OFF. 화면 이동 시 목록을 다시 조회한다.
- `backup/plaza-popups-local`은 Mock 데이터 기반의 광장 전용 구 구현이라 병합하지 않았다. 브랜치는 보존한다.
- 잔액: Header는 `['members','me','money']`를 사용한다. `refreshFinance`의 `['members','me']` 무효화가 이 키를 포함하므로 경매·은행·상점 거래 후 함께 갱신된다. 경매 정산과 예금에서 서버가 생성하는 AUCTION/DEPOSIT 알림 배지도 갱신되도록 `refreshFinance`가 `['notifications']`를 무효화한다.
- Mock 모드(`NEXT_PUBLIC_FINANCE_MODE=mock`)에서는 모든 화면(퀴즈 제외)의 Header 잔액이 경매·은행·상점과 같은 Mock 원장 잔액이다. 프로필·알림은 `NEXT_PUBLIC_API_URL`로 요청하며, 개발 환경 기본값은 로컬 목업 서버(`localhost:4000`)다.

### 백엔드 확인 필요

1. 알림 응답에 `tradeId` 등 대상 식별자가 없어 알림 카드에서 거래 수락·거절(`PATCH /api/trades/{tradeId}`)을 연결할 수 없다. 현재 알림 카드에는 수락·거절 버튼을 두지 않는다(미지원). 백업 브랜치의 수락·거절 UI는 Mock 전용이었다.
2. 알림 삭제가 개요 문서에는 `DELETE /notifications/{id}`로 되어 있지만, 상세 명세와 현재 구현은 `PATCH /api/notifications/{id}/delete`다. 상세 명세를 따른다.
3. 알림 실시간 푸시 채널이 명세에 없다. 화면 이동과 거래 후 재조회로 갱신한다.

## 개발 전용 Mock 환경 (백엔드·실제 로그인 없이 화면 확인)

- 구성: 기존 팀 목업 서버(`npm run mock`, 인증·회원·알림·인벤토리·출석·광장 STOMP) + 기존 경매·은행·상점 로컬 Mock(`NEXT_PUBLIC_FINANCE_MODE=mock`).
- 목업 서버는 시작할 때마다 테스트 회원을 만든다: 아이디 `test` / 비밀번호 `test1234`, 닉네임 `모아테스터`, 이름 `김모아`, 만 12세.
- 자동 로그인: `NODE_ENV !== 'production'`이면서 `NEXT_PUBLIC_FINANCE_MODE=mock`이고, API 주소가 `http://localhost` 또는 `127.0.0.1`일 때만 `AuthGuard`가 로그인 화면으로 보내는 대신 목업 서버에 테스트 회원으로 로그인한다. 실패하면 기존처럼 `/login`으로 이동한다. production 번들에서는 이 분기와 계정 상수가 제거된다(`DEV_MOCK_LOGIN = null`). 가짜 JWT를 만들지 않고, 토큰은 목업 서버가 발급한다.
- 로그아웃하면 바로 다시 자동 로그인된다. 로그인 화면을 확인하려면 Mock 모드를 끈다. 탈퇴는 목업 서버 메모리에서만 삭제되며, 목업 서버를 재시작하면 테스트 회원이 복구된다.
- 개발 전용 값: `NEXT_PUBLIC_MOCK_BALANCE`(Mock 원장 초기 잔액, 기본 1000), `NEXT_PUBLIC_MOCK_AUCTION_SECONDS`(데모 경매 진행 시간, 기본 300초). 방 안의 '시작 후 5분' 안내 문구는 고정 문구다.
- 한계: Mock 원장(경매·은행·상점)과 목업 서버(마이홈 인벤토리·출석 보상)는 서로 다른 저장소다. 상점 구매 아이템은 마이홈에 나타나지 않는다. 경매 Mock은 낙찰 후 정산·아이템 이전을 하지 않는다(기존 설계).
- 초기화: Mock 원장은 브라우저 localStorage의 `moamoa-member-mock-v1`을 삭제한 뒤 새로고침한다. 경매 Mock은 새로고침하면 초기화된다. 목업 서버(회원·알림)는 재시작하면 초기화된다.

## 경매 코인 정산·전체 잔액 동기화·참가자 좌석

### 코인 정산 (경매 변경·확정 사항 2026-11-23 기준)

- Public: 입찰 시 즉시 차감, 더 높은 입찰에 밀리면 즉시 반환, 낙찰 시 추가 차감 없음.
- Private: 커밋·리빌 때 차감 없음. 마감 때 낙찰자에게서 한 번만 차감하며, 잔액이 부족하면 다음 후보가 낙찰된다.
- 실제 API 모드: 프론트는 잔액을 계산하지 않는다. 내 입찰 성공 후, 모든 `bid_accepted`(밀림 반환 포함), `auction_closed` 이벤트 때 `refreshFinance`로 서버 잔액을 다시 조회한다(기존 구현 유지).
- Mock 모드: 공용 Mock 원장(`memberStore`)의 `auctionHolds`가 Public 입찰 보유금을 추적한다. 경매 Mock은 메모리 저장이라 새로고침하면 초기화되므로, 페이지를 새로 불러올 때 남은 보유금을 반환한다. 개발 환경의 진행 중 Public 방에는 밀림·반환을 확인하는 `테스트용 · 다른 참가자 +100 입찰` 버튼이 있다(production 미노출).

### 잔액 동기화

- Header는 모든 화면에서 한 가지 출처만 사용한다. Mock 모드는 공용 Mock 원장, 실제 모드는 `GET /api/members/me` 잔액이다. 퀴즈 화면의 별도 `1000 + 보상` 계산을 제거했다.
- Mock 모드의 퀴즈 보상은 새로 저장된 답안에 한해 공용 Mock 원장에 한 번 입금된다.
- 퀴즈: 실제 모드는 `GET /api/quiz/today`, `POST /api/quiz/today/{quizId}`(body `{answer: boolean}`, O=true)를 쓴다(`QuizApiMain`). 첫 번째 미풀이 퀴즈를 보여주고, 409(이미 제출)는 목록을 다시 조회한다. 응답에 보상 금액이 없어 정답 보상 500(오답 0)은 `dailyQuiz`의 고정값이며, 정답일 때만 잔액을 다시 조회한다. 목업 서버에는 퀴즈 API가 없으며, Mock 모드(`NEXT_PUBLIC_FINANCE_MODE=mock`)는 기존 로컬 데모(`QuizDemo`)를 쓴다.

### 참가자 좌석 (프론트 가정)

- 좌석 20개(7/7/6)는 `room-scene.png`의 의자 위치에서 측정했다(`src/utils/auctionSeats.ts`).
- 좌석은 미리 정한 분산 우선순위(`SEAT_PRIORITY`: 세 줄에 걸쳐 엇갈린 체크무늬 다음 빈자리, 아이템 패널 아래 앞줄은 마지막)에 따라 빈 좌석에 배정한다. 기존 참가자는 자리를 유지하고, 퇴장하면 자리를 비우며, 같은 memberId가 중복되면 한 번만 표시한다. 20명을 넘는 참가자는 표시하지 않는다.
- 참가자 API에 종족·좌석 정보가 없다. 종족은 기존 공용 규칙 `getSpecies(memberId)`를 사용한다. 장착 아이템은 응답에 itemCode가 없어 본인만 표시한다(`useMyCharacter`). 캐릭터는 무대를 바라보는 뒷모습(`up`)이며, 앉은 자세를 위해 다리·발(프레임 아래 3줄)을 `clip-path`로 가리고 상체를 방석 위쪽에 얹는다. 모자는 프레임 위로 넘쳐도 표시된다.
- 실제 모드는 참가자 스냅샷과 `user_joined`/`user_left` 이후의 재조회 결과를 사용한다. Mock 모드는 방의 참가 인원 수만큼 본인과 샘플 참가자를 표시한다.

## 경매 WebSocket 계약 (가정 포함)

모든 경로와 이벤트 이름은 `src/api/auctionSocket.ts` 한 곳에서 관리한다. payload 해석은 `src/utils/auctionEvents.ts`와 `AuctionApiRoom.tsx`의 이벤트 처리부에 모았다.

| 구분             | 값                                                                      | 근거                                                                           |
| ---------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 구독             | `/topic/auctions/{auctionId}`                                           | 2026-11-23 확정                                                                |
| 채팅 송신        | `/app/auctions/{auctionId}/chat`, body `{text}`                         | **가정**(광장 규칙 참고). `NEXT_PUBLIC_AUCTION_CHAT_DESTINATION`으로 변경 가능 |
| `user_joined`    | memberId, nickname, equippedItem, (participantCount), ts                | 확정 문서의 필드 언급. participantCount는 가정                                 |
| `user_left`      | memberId, ts                                                            | 이름만 확정, 필드는 가정                                                       |
| `auction_opened` | auctionType, commitDeadline, revealDeadline(epoch ms), ts               | 확정(필드명 📝 미확정). 수신하면 입장 API를 다시 조회해 상태·마감을 반영       |
| `bid_accepted`   | bidderId, nickname, price(또는 currentPrice), newDeadline(epoch ms), ts | newDeadline 확정, 나머지는 가정                                                |
| `auction_closed` | status SUCCESS/CLOSED/FAILED, winnerId, finalPrice, ts                  | 이름·status 확정, 필드는 가정                                                  |
| `auction_chat`   | memberId, nickname, text(또는 content), ts                              | **가정**                                                                       |

- 입장 순서(재연결 포함): 입장 API → 구독 → 본인 `user_joined` → 스냅샷(+ Public 최고 입찰) → 버퍼 적용(스냅샷 이후 이벤트만). 연결이 끊기면 구독을 해제하고 화면을 대기 상태로 두며, 재연결되면 같은 순서로 다시 동기화한다. 공용 `StompProvider`의 재연결(3초)과 토큰 재발급을 사용한다.
- 참가자: 이벤트 payload로 명단을 즉시 갱신한다(memberId 기준 멱등). payload가 부족하면 스냅샷을 다시 조회하며, `snapshotAt`이 더 오래된 응답은 버린다. 좌석은 이 명단을 따른다.
- 채팅은 `ts:memberId:text`로 중복 표시를 막는다. 전송 실패나 연결 끊김은 입력창 비활성과 오류 문구로 처리한다. 종료 후 입찰·채팅은 막는다.
- 결과·잔액은 서버 이벤트만 따른다. `auction_closed` 계약이 맞지 않으면 결과를 확정하지 않는다.
- 백엔드 확인 필요: 위 '가정' 항목들, 구독 거부 시 STOMP ERROR 프레임이 광장 구독까지 끊는지 여부, Private 리빌 단계 전환 이벤트 유무(현재는 입장 응답의 revealDeadline만 사용), 채팅 길이 제한.

### 로컬 WebSocket 검증

- 실제 WebSocket 테스트(`tests/auction-socket.test.tsx`): 목업 서버를 임의 포트로 띄우고 STOMP 클라이언트 두 개(서로 다른 회원)로 ws:// 프레임을 실제로 주고받는다. 입장·퇴장과 좌석, 중복 구독, 시작, 입찰과 밀림 반환, 채팅, 끊김과 재접속, 종료와 정산, 종료 후 채팅 차단, Private 커밋 비노출·리빌·마감 차감을 확인한다.
- 상태 테스트(`auction-coins`, `auction-seats`, `auction-events`): 스토어와 순수 함수만 검증하며 네트워크를 쓰지 않는다.
- 목업 서버 경매(`mock-server/auction.ts`, 명세 기반 최소 구현): 경매 1 = PUBLIC, 2 = PRIVATE(READY, 시작가 1000). 명세에 없는 개발용 제어 `POST /api/dev/auctions/{id}/open?seconds=60`, `/close`, `POST /api/dev/auctions/reset`을 둔다. 마감이 지나면 자동 종료하며, Public 30초 무입찰 조기 종료는 생략했다.
- 브라우저에서 실시간 경매 확인(실제 API 모드 + 목업 서버): `.env.local`에서 `NEXT_PUBLIC_FINANCE_MODE`를 지우고 `npm run mock`과 `npm run dev`를 실행한다. 창 두 개(일반 창 + 시크릿 창)에서 `/login`으로 각각 `test`/`test1234`와 새로 가입한 계정으로 로그인한 뒤 `/auction/1`(Public) 또는 `/auction/2`(Private)에 입장한다. 시작과 종료는 curl로 dev 엔드포인트를 호출한다(Authorization: `Bearer` + URL 인코딩한 닉네임).

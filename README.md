# 🪙 MoaMoa

> 놀면서 배우는 가상 경제 교육 서비스
> EFUB AWA SHOWMETHEMONEY 팀 프로젝트

<p>
  <img src="https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white"/>
  <img src="https://img.shields.io/badge/React-20232A?style=flat-square&logo=react"/>
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white"/>
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white"/>
</p>

| 항목 | 링크 |
|:---|:---|
| 🖥️ **Frontend Repository** | [EFUB-AWA-SHOWMETHEMONEY/Frontend](https://github.com/EFUB-AWA-SHOWMETHEMONEY/Frontend) |
| 📄 **Notion** | [EFUB AWA MONEY NOTION](https://app.notion.com/p/EFUB-AWA-MONEY-3d9ec0eff8fa80538b86e4e056b7dbbc) |

**개발 기간** : 2026.09.11 ~ 2026.12.15

<br/>

## 💰 서비스 소개

**MoaMoa**는 캐릭터와 함께 가상 화폐를 모으고, 쓰고, 불리면서 **경제 개념을 자연스럽게 익히는 가상 경제 교육 서비스**입니다.

퀴즈를 풀어 코인을 벌고, 상점에서 아이템을 사고, 은행 상품에 가입해 돈을 불리고, 다른 사용자와 경매·거래로 아이템을 사고팝니다. 광장에서는 다른 사용자의 캐릭터를 실시간으로 만나 채팅할 수 있습니다. 교과서 속 경제 용어를 직접 겪어보는 경험으로 바꾸는 것이 목표입니다.

<br/>

## 💸 주요 기능

| 기능 | 설명 |
|:---|:---|
| **광장** | 캐릭터로 돌아다니며 다른 사용자와 실시간 채팅 (STOMP) |
| **마이홈** | 내 캐릭터 꾸미기, 인벤토리 아이템 장착/해제 |
| **퀴즈** | 경제 퀴즈를 풀고 보상 코인 획득 |
| **상점** | 아이템 조회·상세·구매 |
| **은행** | 예적금 상품 조회·가입, 내 계좌 조회 |
| **경매** | 공개 경매(실시간 입찰) · 비공개 경매(commit/reveal) |
| **거래** | 사용자 간 아이템 거래 요청 |
| **출석 · 알림** | 출석 보상, 거래·경매 알림 확인 및 설정 |

<br/>

## 👥 팀 구성

### Frontend

| 구분 | 🐥 박보현 | 🧸 오나연 |
| :--- | :--- | :--- |
| **Image** | <img width="300" alt="박보현" src="docs/readme/profile-gusqkr.png" /> | <img width="300" alt="오나연" src="docs/readme/profile-nayeon653.png" /> |
| **담당 영역** | 인증, 광장, 마이홈, 거래, 헤더 프로필·알림, 소켓 기반 | 디자인 시스템 · 공통 레이아웃, 경매, 은행, 상점, 퀴즈 |
| **GitHub** | [@gusqkr](https://github.com/gusqkr) | [@nayeon653](https://github.com/nayeon653) |

<br/>

## 🖥️ 뷰 분배

### 🐥 박보현

| 뷰 | 설명 |
|:---|:---|
| 로딩 | 진입 로딩 화면, 진행바 |
| 로그인 | 자체 로그인, 카카오 소셜 로그인, `authStore` |
| 회원가입 | 자체 가입, 소셜 가입 추가정보, 닉네임 중복 확인 |
| 헤더 패널 | 프로필·알림 패널, 회원 탈퇴, 1920×1080 화면 틀 |
| 광장 (메인) | 캐릭터 이동, 실시간 채팅, `StompProvider` |
| 마이홈 | 캐릭터·인벤토리, 아이템 장착 |
| 거래 | 사용자 간 아이템 거래 |

### 🧸 오나연

| 뷰 | 설명 |
|:---|:---|
| 경매 목록 | 경매 목록 조회, 경매 생성 모달 |
| 경매방 | 좌석 배치, 실시간 입찰·채팅, 결과 모달 |
| 은행 | 상품 목록·상세, 가입, 내 계좌 |
| 상점 | 아이템 목록·상세, 구매 모달 |
| 퀴즈 | 퀴즈 진행, 정답 선택, 보상 |
| 디자인 시스템 | `globals.css` 디자인 토큰, `Button`·`Modal`·`Badge`·`EmptyState` 공통 컴포넌트 |
| 공통 레이아웃 | `MainShell`, `Header` |

> `Input`·`LoadingScreen`·`ProgressBar` 등 각자 화면에서 필요해 만든 공통 컴포넌트는 `components/common/`에 함께 둡니다.

<br/>

## 🏗️ 프로젝트 설계

### 화면 흐름도

```mermaid
flowchart TD
    A[로딩] --> B[로그인]
    B -->|자체 가입| C[회원가입]
    B -->|카카오| D[소셜 콜백]
    D -->|신규 사용자| E[소셜 추가정보]
    C --> F[광장 · 메인]
    E --> F
    D -->|기존 사용자| F
    B -->|기존 사용자| F

    F --> G[마이홈]
    F --> H[퀴즈]
    F --> I[상점]
    F --> J[은행]
    F --> K[경매 목록]
    F --> L[거래]
    F --> M[마이페이지]

    K --> N[경매방]
```

- 로그인 이후 **가입 이력에 따라 분기**합니다. 카카오 신규 사용자만 추가정보 입력 단계를 지납니다.
- **광장이 모든 흐름의 허브**입니다. 공통 헤더에서 잔액·프로필·알림을 확인하고 각 화면으로 이동합니다.
- 퀴즈로 번 코인은 상점·은행·경매에서 쓰이고, **모든 화면의 잔액은 한 곳(서버 회원 정보)에서 가져옵니다.**
- 없는 주소로 접근하면 홈으로 이동합니다.

### 아키텍처 원칙

- **페이지는 얇게, UI는 components로**
  `app/`은 라우팅 진입점 역할만 하고, 실제 UI는 `components/` 하위 도메인 폴더에 둡니다.
- **API 호출은 `api/` + 커스텀 훅으로 캡슐화**
  컴포넌트가 axios를 직접 호출하지 않고, `api/`의 함수와 `hooks/`의 React Query 훅을 통해서만 서버와 통신합니다.
- **응답은 믿지 않고 검증**
  잘못된 응답 형식은 차단하고, 금액이 바뀌는 요청은 자동 재시도하지 않습니다. 거래 후에는 회원·잔액·인벤토리 캐시를 다시 조회합니다.
- **실시간 연결은 하나로**
  STOMP 연결은 `StompProvider` 하나를 공유하고, 광장·경매는 구독만 나눠 씁니다.
- **실제 API / Mock 모드 분리**
  `NEXT_PUBLIC_FINANCE_MODE=mock`이면 로컬 Mock 데이터로 동작합니다. API 실패 시 Mock으로 자동 전환하지 않습니다.

### 데이터 흐름

```
app/ (page)
 └─ components/<domain>   (UI 렌더링)
      └─ hooks/           (React Query - 서버 상태)
           └─ api/<domain>.ts
                └─ api/client.ts   (axios · 토큰 갱신 · 요청 시간 제한)

components/StompProvider  (STOMP - 광장 · 경매 실시간 이벤트)
stores/                   (zustand - 인증, 경매, 광장 등 클라이언트 상태)
```

<br/>

## 🔀 Git Flow

### 브랜치 전략

```
main        배포 가능한 안정 버전
 └─ develop      개발 통합 브랜치
      └─ feat/MOAMOA-80-auction-ui    기능 단위 작업 브랜치
      └─ fix/MOAMOA-78-pr8-review
```

- 브랜치 이름: `종류/MOAMOA-이슈번호-작업요약` (예: `feat/MOAMOA-63-shop-ui`)
- 브랜치 이름은 **소문자**로 작성합니다.
- 작업은 항상 `develop`에서 분기하고, PR도 `develop`으로 보냅니다.

### 작업 순서

1. Jira 이슈 생성 → 이슈 번호 확인
2. `develop`에서 작업 브랜치 분기
3. 작업 & 커밋 (저장하는 느낌으로 **자주**)
4. `develop`으로 PR 생성 → 팀원 리뷰
5. Approve 후 merge → 브랜치 삭제

```bash
git checkout develop
git pull origin develop
git checkout -b feat/MOAMOA-63-shop-ui

# 작업 후
git add .
git commit -m "feat(MOAMOA-63): 상점 아이템 목록 UI 구현"
git push -u origin feat/MOAMOA-63-shop-ui
```

<br/>

## 🛠️ 기술 스택

| 구분 | 스택 |
|:---|:---|
| **Framework** | Next.js 16 (App Router) |
| **Language** | TypeScript |
| **UI** | React 19 (React Compiler) |
| **HTTP** | axios (인스턴스 + 인터셉터) |
| **Server State** | TanStack React Query |
| **Client State** | Zustand |
| **Realtime** | STOMP (`@stomp/stompjs`) |
| **Styling** | Tailwind CSS v4 |
| **Convention** | ESLint, Prettier, CodeRabbit |

### 선택 이유

- **Next.js App Router** — 라우트 그룹(`(auth)`, `(main)`)으로 인증 전/후 레이아웃을 깔끔하게 분리
- **React Query** — 거래 후 잔액·인벤토리처럼 여러 화면이 공유하는 서버 상태를 캐시 무효화 한 번으로 갱신
- **Zustand** — 보일러플레이트가 적어 경매방·광장처럼 자주 바뀌는 클라이언트 상태 관리에 적합
- **STOMP** — 광장 채팅과 경매 입찰을 하나의 웹소켓 연결 위에서 토픽 구독으로 나눠 처리
- **Tailwind CSS** — 디자인 토큰을 `globals.css`에 모으고, 픽셀 단위 시안을 빠르게 옮기기 좋음

<br/>

## 📁 폴더 구조

```
src/
├─ app/                      # 라우트 (얇게 유지)
│  ├─ (auth)/                # 로그인, 회원가입, 소셜 콜백
│  ├─ (main)/                # 광장, 마이홈, 퀴즈, 상점, 은행, 경매, 거래, 마이페이지
│  ├─ layout.tsx
│  ├─ providers.tsx          # React Query, STOMP Provider
│  └─ not-found.tsx
├─ api/
│  ├─ client.ts              # baseURL, 토큰 인터셉터, 요청 시간 제한
│  ├─ auctionSocket.ts       # 경매 소켓 이벤트 경계
│  └─ auth.ts, bank.ts, shop.ts, auction.ts ...
├─ components/
│  ├─ common/                # 진짜 공통 UI (Button, Modal, Input, Toast ...)
│  ├─ layout/                # MainShell, Header, 프로필·알림 패널
│  ├─ StompProvider.tsx      # ★ 공용 STOMP 연결
│  ├─ plaza/  my-home/  quiz/  trade/
│  └─ auction/  bank/  shop/
├─ hooks/                    # React Query 훅, 소켓 구독 훅 (useMyMoney, useSubscribe ...)
├─ stores/                   # zustand (authStore, auctionStore, plazaStore ...)
├─ types/                    # API·소켓 타입
├─ constants/                # 상품·퀴즈·캐릭터 등 상수
├─ utils/                    # 입찰 검증, 좌석 배정 등 순수 함수
└─ styles/
   └─ globals.css            # ★ 색·폰트 디자인 토큰

mock-server/                 # 로컬 REST + STOMP 목업 서버
tests/                       # node:test 기반 테스트
docs/                        # API 연동·경매 계약 정리 문서
```

<br/>

## 📌 컨벤션

### ⚡️ Issue

Jira에서 관리합니다. 이슈 키는 `MOAMOA-번호` 형식입니다.

### ⑆ Branch

**이름** : `종류/MOAMOA-이슈번호-작업요약` — 예) `feat/MOAMOA-64-bank-ui`
브랜치 이름은 소문자로 작성합니다.

### 🔁 Pull Request

**제목** : `[종류] 작업 내용 (MOAMOA-이슈번호)` — 예) `[Feat] 은행 예·적금 상품 조회 및 가입 UI 구현 (MOAMOA-64)`

- 종류는 첫 글자만 대문자로 씁니다: `[Feat]`, `[Fix]`, `[Refactor]`
- develop → main 배포 PR은 `[Merge] develop -> main (N차)` 로 작성합니다.

```markdown
## 📌 Jira 이슈
- MOAMOA-

## ✨ 작업 내용
-

## 📸 스크린샷
<!-- UI 변경이 있다면 첨부해주세요 -->

## ✅ 체크리스트
- [ ] 로컬에서 동작 확인
- [ ] 컨벤션 준수

## 💬 확인 사항
<!-- 리뷰어가 확인해야 할 부분 -->
```

### 💭 Commit

**메시지** : `종류(MOAMOA-이슈번호): 작업 이름` — 예) `feat(MOAMOA-103): 알림 읽음·삭제 API 연동`

| Type | 설명 |
|:---|:---|
| `feat` | 새로운 기능 구현 ⭐️ |
| `fix` | 버그, 오류 해결 |
| `refactor` | 동작 변화 없는 코드 구조 개선 |
| `chore` | 설정, 내부 파일 수정, 잡일 ⭐️ |
| `docs` | README나 문서 개정 |
| `merge` | 작업 브랜치를 develop 브랜치에 merge 할 때 ⭐️ — 예) `merge(MOAMOA-87): #12 -> develop` |

**규칙**
1. type은 소문자로 작성합니다.
2. `type(MOAMOA-이슈번호): ` 형태로 고정합니다.
3. 이후 내용은 한글로 작성하되, 최대한 누가 봐도 이해할 수 있도록 작성합니다.
4. 커밋은 자주 하도록 합니다.

### 👀 Code Review

1. `develop`으로 PR을 올리면 **코드래빗(CodeRabbit)이 한국어로 자동 리뷰**합니다.
2. **코드래빗 리뷰를 먼저 반영한 뒤** 팀원에게 리뷰를 요청합니다.
3. 팀원은 PR에 리뷰를 남기고, 리뷰 반영 커밋은 `fix(MOAMOA-번호): 셀프 코드 리뷰 반영`처럼 남깁니다.
4. 리뷰 반영이 끝나면 `develop`으로 merge합니다.

### 💻 Code

**포맷** : Prettier (`singleQuote`, `semi`, `printWidth: 100`, Tailwind 클래스 자동 정렬)

**네이밍**

| 대상 | 규칙 | 예시 |
|:---|:---|:---|
| 변수 / 함수 | 카멜케이스 | `myMoney`, `fetchAuctions()` |
| 컴포넌트 / 파일명 | 파스칼케이스 | `AuctionCard.tsx`, `MainShell.tsx` |
| 커스텀 훅 | `use` 접두사 + 카멜케이스 | `useMyMoney`, `useSubscribe` |
| Boolean | `is` / `has` / `should` 로 시작 | `isLoading`, `hasError` |
| 상수 | 대문자 스네이크케이스 | `MAX_COUNT`, `QUIZ_LIST` |

<br/>

## 📚 문서

| 문서 | 내용 |
|:---|:---|
| [API 연동 기록](docs/api-integration-notes.md) | 경매·은행·상점 연동 방식, 미확정 계약 |
| [경매 데이터](docs/auction-data.md) | 경매 코인 정책, 좌석 규칙, 로컬 검증 |
| [경매 채팅](docs/auction-chat.md) | 경매방 채팅 소켓 계약 |
| [경매 결과](docs/auction-results.md) | 낙찰·유찰 처리 |

<br/>

## 🔧 트러블슈팅

<!-- 작업하며 겪은 이슈를 기록하고 링크를 첨부해 주세요 -->

| 이슈 | 담당자 | 링크 |
|:---|:---:|:---:|
| | | |
| | | |

<br/>

## 🚀 실행 방법

```bash
# 의존성 설치
npm install

# 개발 서버 실행
npm run dev

# 목업 서버 실행 (REST + STOMP, 별도 터미널)
npm run mock

# 프로덕션 빌드
npm run build

# 테스트
node --test tests/*.test.mjs
node --import tsx --test tests/*.test.tsx
```

`.env.example`을 복사해 `.env.local`을 만들어 주세요.

| 변수 | 설명 |
|:---|:---|
| `NEXT_PUBLIC_API_URL` | 백엔드 API 주소 |
| `NEXT_PUBLIC_SOCKET_URL` | 웹소켓 서버 주소 (기본 `ws://localhost:4000/ws`) |
| `NEXT_PUBLIC_FINANCE_MODE` | `mock`이면 로컬 Mock 모드 (개발 전용, production에서는 무시) |
| `NEXT_PUBLIC_MOCK_BALANCE` | Mock 모드 초기 잔액 |
| `NEXT_PUBLIC_MOCK_AUCTION_SECONDS` | Mock 경매 진행 시간(초) |

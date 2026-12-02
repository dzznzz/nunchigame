# 눈치게임

2시간마다 1~50 중 숫자 하나를 고르고, **혼자 고른 숫자 중 가장 작은 숫자**를 노리는 앱인토스 미니게임.

- 프론트: Vite + TypeScript (프레임워크 없음), `@apps-in-toss/web-framework` 3.12.1
- 백엔드: Supabase (Postgres 함수 + pg_cron). 별도 서버 없음.

## 구조

```
apps-in-toss.config.ts   앱인토스 설정 (appName 바꾸기)
index.html               진입 HTML
src/main.ts              화면 4개 (결과 / 숫자 고르기 / 내 기록 / 게임 방법)
src/api.ts               Supabase RPC 호출
src/toss.ts              앱인토스 SDK (사용자 키, 보상형 광고, 토스포인트 지급)
src/styles.css           스타일
src/sprites.ts           병아리 마스코트, 컬러 아이콘 SVG
supabase/migrations/     DB 스키마(nunchi) + 게임 로직 + 예약 작업 (SQL 한 파일)
```

## 게임 규칙 (서버가 판정)

| 항목 | 값 |
|---|---|
| 한 판 | KST 0·2·4…22시 정각 마감, 하루 12판 |
| 방 | 마감 때 참여자를 50명 안팎씩 무작위 배정 |
| 결과 | 겹치면 탈락 / 혼자면 생존 / 혼자 고른 숫자 중 가장 작으면 1등 |
| 코인 | 참여 1, 생존 5, 1등 10, 1등 한 번 더(광고) 10, 7일 연속 50 |
| 코인 상자 | 판마다 1번(광고): 1코인 60% · 2코인 30% · 3코인 10% |
| 작은 방 | 방 인원 10명 미만이면 참여 보상만 (혼자 있는 방 = 무조건 1등 방지) |
| 전환 | 100코인 = 토스포인트 100원 |

규칙 값은 `supabase/migrations/…_nunchi.sql`과 `src/main.ts`의 `R` 상수 두 곳에 있으니 함께 바꾸세요.

## 로그인과 돈이 오가는 흐름

1. `User.getAnonymousKey()`로 토스 사용자 고유 키(hash)를 받음 (동의 화면 없음)
2. Supabase 익명 로그인 → `link_account(hash)`로 계정 연결
3. 토스포인트 전환: 서버가 코인을 먼저 차감(`begin_conversion`) → 앱에서 `Promotion.grantReward` → 결과 기록(`finish_conversion`). 실패하면 코인 환불(하루 3번까지)

**알아둘 보안 한계 (MVP 수준)**
- hash를 클라이언트가 보내므로, 마음먹은 사람은 가짜 hash로 계정을 여러 개 만들 수 있습니다. 출시 전에 앱인토스 콘솔에서 **프로모션 1인 하루 최대 지급액**을 꼭 설정하세요.
- 광고 시청 여부는 앱이 판단합니다(서버 검증 없음). 대신 상자는 판마다 1번, 1등 한 번 더는 1등일 때 1번으로 서버가 막습니다.
- 규모가 커지면 `User.createAnonymousKeyAuthCode()` + 서버 교환(토스 API, mTLS 인증서 필요)으로 hash를 서버에서 확인하도록 바꾸는 걸 권장합니다.

## Supabase 설정

모든 테이블과 함수는 전용 스키마 **`nunchi`** 에 들어갑니다. 다른 앱이 쓰는 프로젝트에 넣어도 `public` 스키마의 테이블·함수·권한은 건드리지 않습니다.

1. SQL Editor 에 `supabase/migrations/20261202000000_nunchi.sql` 을 통째로 붙여넣고 Run (여러 번 실행해도 안전)
2. **Project Settings → Data API → Exposed schemas** 에 `nunchi` 추가 (앱이 이 스키마의 함수를 부를 수 있게)
3. **Authentication → Sign In / Providers → Allow anonymous sign-ins** 켜기
4. Project Settings → API 의 URL, anon key 를 `.env` 에

### 다른 앱과 같은 프로젝트를 쓸 때 꼭 확인할 것

익명 로그인은 **프로젝트 전체 설정**이고, 게임 사용자는 `auth.users` 에 들어가 `authenticated` 역할을 받습니다. 그래서:

- 기존 앱의 RLS 정책 중 `to authenticated using (true)` 처럼 **로그인만 하면 허용**하는 정책이 있으면, 게임의 익명 사용자도 그 데이터를 읽거나 쓸 수 있습니다. 그런 테이블에는 아래 제한 정책을 추가하세요.

  ```sql
  create policy "익명 사용자 차단" on public.테이블이름
    as restrictive to authenticated
    using ((select (auth.jwt()->>'is_anonymous')::boolean) is not true);
  ```
- 기존 앱 회원 목록·통계에 익명 사용자가 섞입니다 (`auth.users.is_anonymous = true` 로 구분).
- 무료 플랜 한도(DB 500MB, 월 활성 사용자 5만 명 등)를 두 앱이 나눠 씁니다.

이 점들이 부담되면 **게임 전용 Supabase 프로젝트를 따로 만드는 것**이 가장 안전합니다 (무료 플랜도 프로젝트 2개까지 가능). 그 경우에도 SQL 과 앱 코드는 그대로 쓰면 됩니다.

## 로컬 개발

```bash
npm install
cp .env.example .env   # Supabase URL, anon key 채우기
npm run dev
```

브라우저에서는 토스 SDK가 없으므로 기기별 가짜 사용자 키, 3초짜리 가짜 광고, 항상 성공하는 가짜 포인트 지급으로 동작합니다.

## 배포

```bash
npm run ait:build      # dist/ 빌드 후 .ait 번들 생성
npx ait token add      # 콘솔에서 발급한 배포 토큰 등록 (처음 한 번)
npm run ait:deploy     # 콘솔에 업로드
```

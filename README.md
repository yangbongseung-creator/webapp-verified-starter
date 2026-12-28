# WebApp Verified Starter

모든 새 웹 앱에 **자동 검증 가드레일(클라우드 CI + 브라우저 E2E + 스키마/승인 큐)**을 기본 탑재하기 위한 재사용 GitHub 템플릿 리포지토리입니다.

## 기본 탑재된 검증 장치 4가지

1. **런타임 스키마 검증 (`src/lib/guardrails.ts` + Zod)**
   - 잘못된 금액·날짜·필수값 누락을 UI 및 파서 단계에서 즉시 차단합니다.
2. **3단계 승인 큐 (`active` / `pending_review` / `excluded`)**
   - 이메일·영수증·외부 API 추출 시 취소/재가입 혼재, 영수증 공백, 금액 변동처럼 애매한 항목은 자동 확정하거나 임의 삭제하지 않고 `pending_review` 큐로 분리해 근거와 함께 사용자 승인을 받습니다.
3. **실제 브라우저 E2E 검증 (`tests/e2e/app.spec.ts` + Playwright)**
   - 데스크톱 + 모바일(`375x812`) 뷰포트에서 탭 전환(이전 패널 실제 숨김 여부), 승인 큐 동작, 잘못된 입력 차단, 가로 스크롤 넘침 없음, **콘솔 에러 0건**을 자동 검증합니다.
4. **클라우드 CI 게이트 (`.github/workflows/verify.yml`)**
   - `main` 푸시 또는 PR마다 `typecheck → Vitest 유닛 테스트 → Vite 프로덕션 빌드 → Playwright E2E`를 자동 실행하며, 하나라도 실패하면 배포/머지를 차단합니다.
   - Cloud Run 배포용 `Dockerfile` + `/healthz` 헬스체크 엔드포인트도 포함되어 있습니다.

## 새 앱 시작하는 방법

1. GitHub 상단의 **Use this template** 버튼으로 새 리포지토리를 만들거나,
2. 원격 에이전트 채팅에서 **"내 `webapp-verified-starter` 템플릿 기반으로 ○○○ 웹 앱 만들어 줘"**라고 요청하세요.

## 로컬 검증 명령어

```bash
npm install
npx playwright install chromium
npm run verify
```

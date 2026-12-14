# EVERPATH 고정 분기 3막 · 유물 · 체크포인트 구현 계획

**Goal:** 고정 다이아몬드 3막 분기 월드맵(6:30 2막, 7:00 3막), 현장 갈림길 문 선택/귀환 정산, 막 시작 유물 성소(유일한 회복/보충 수단), 2·3막 소형 축복, 체크포인트 이어하기 및 탐험 지도 UI를 구현하고 `https://everpath-balance-test.vercel.app/`에 배포한다.

**Architecture:** 순수 전투/노드/유물 로직은 `src/game/` (`world-map.ts`, `relics.ts`, `simulation.ts`, `progression.ts`, `save.ts`)에 Phaser/DOM 없이 작성하고, 바이옴 텍스처·신규 보스 시트(`grorm-boar`, `briar-dragon`, `warden-necromancer`)·갈림길 전장 연출은 `art.ts`와 `scene.ts`, 유물 모달·체크포인트 버튼·탐험 지도 UI는 `src/ui/app.ts`와 `src/style.css`에 배치한다.

---

### Task 1: 순수 데이터·규칙 계층 (`types.ts`, `world-map.ts`, `relics.ts`) + TDD

- **Files:**
  - Modify: `src/game/types.ts`
  - Create: `src/game/world-map.ts`, `src/game/relics.ts`
  - Create: `tests/world-map.test.ts`
- **Tests First (RED):**
  - `WORLD_NODES` 그래프 연결성(7노드, 다이아몬드 합류 `citadel_3`, 각 1·2막 2분기) 검증.
  - `actEnemyScale(act, actElapsed)`: `act === 1`은 전 구간 `1.0`, `act === 2`는 `0~120s` 완만 연결 후 `120~390s` 급상승, `act === 3`는 상위 구간 스케일 검증.
  - `rollRelics`: 3개 중복 없는 유물 반환 및 최소 1개 이상 회복/보충 유물 보장 검증.
- **Implement (GREEN):** 타입 확장 (`BiomeTheme`, `BossStyle`, `RelicId`, `BlessingId`, `RunCheckpoint`, `RunState` 막/유물/갈림길/축복 필드, `SaveData` 선택 필드) 및 순수 함수 구현.

### Task 2: 전투 시뮬레이션 · 성장 · 체크포인트 정산 (`progression.ts`, `simulation.ts`, `save.ts`, `backup.ts`) + TDD

- **Files:**
  - Modify: `src/game/progression.ts`, `src/game/simulation.ts`, `src/game/save.ts`, `src/game/types.ts`, `tests/helpers/playtest.ts`, `tests/campaign.test.ts`, `tests/combat-sound.test.ts`, `tests/run-results.test.ts`
  - Create: `tests/multi-act-simulation.test.ts`
- **Tests First (RED):**
  - 1막 보스(`모르바`) 격파 시 `singleAct: false`(기본/앱)에서 `status === 'crossroad'` 진입, `1.2s` 잠금 이후 `귀환 정산` 0.5s 체류 시 `status === 'victory'`, `swamp_2`/`canyon_2` 문 0.5s 체류 시 `status === 'relic'` 전환 확인.
  - 막 전환 시 HP/timeStopCharges/rerolls가 회복 없이 유지되고(`actElapsed = 0`), 유물 선택(`chooseRelic`)으로만 회복·보충됨을 확인.
  - 2·3막 슬롯 상한 이후 레벨업에서 소형 축복(`blessing:*`) 등장 및 피해/가속/보스피해/피격감소 반영 확인.
  - `save.ts` 체크포인트 저장·복원, 1회 정산 보장(`settledRuns`), `exploredNodes`/`exploredEdges`/`clearedRoutes` 누적 및 기존 구형 백업(`backup.ts`) 호환성 검증.
- **Implement (GREEN):** 시뮬레이션, 축복 풀, 체크포인트 헬퍼 구현 후 Vitest 전부 녹색 확인.

### Task 3: 바이옴 타일, 보스 스프라이트 3종, 갈림길 씬 (`art.ts`, `scene.ts`, `mini-enemies.ts`, `audio.ts`)

- **Files:**
  - Modify: `src/game/art.ts`, `src/game/scene.ts`, `src/game/mini-enemies.ts`
- **Implementation:**
  - `terrain-{forest,swamp,canyon,ruins,citadel,caldera}` 픽셀 타일 및 바이옴 장식 틴트 생성.
  - `grorm-boar.png`, `briar-dragon.png`, `warden-necromancer.png` 프리로드 및 `enemy.bossStyle` 기반 시트·프레임 매핑.
  - `scene.ts`에서 `state.actNode` 변경 시 배경 텍스처/소품 전환 및 `status === 'crossroad'` 시 좌·우 문, 하단 귀환 발판, 체류 게이지 링 렌더링.

### Task 4: UI · 유물 성소 · 체크포인트 이어하기 · 탐험 지도 · 모바일 검증 (`ui/app.ts`, `style.css`, `e2e/`)

- **Files:**
  - Modify: `src/ui/app.ts`, `src/style.css`, `e2e/results.spec.ts`
  - Create: `e2e/world-map.spec.ts`
- **Implementation:**
  - 유물 선택 화면(`.upgrade-overlay` 재사용 / `.relic-card` 스타일), 갈림길 HUD 표시, 타이틀 `[N막 이어하기]` 버튼, 탐험 지도 SVG/노드 모달(`.map-modal`), 결과 화면 루트/유물 배지.
  - `320×568` 모바일 뷰포트 Playwright E2E 검증 및 스크린샷 `read_file` 육안 검수.

### Task 5: 문서 동기화 및 `everpath-balance-test.vercel.app` 배포 검증

- **Files:**
  - Modify: `PROGRESS.md`, `README.md`
- **Verification & Deploy:**
  - `npm run balance:check`, `npm run build`, Vitest, Playwright Chrome 검증.
  - `scripts/balance-playtest.mjs`의 `changePlaytest({})`로 `https://everpath-balance-test.vercel.app/` 배포 및 라이브 `/version.json`·실화면 스모크 확인 (`origin/main` 및 운영 주소 비변경).

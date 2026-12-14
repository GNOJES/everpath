# EVERPATH 고정 분기 3막 탐험 · 유물 · 체크포인트 설계

작성일: 2026-12-10

배포 대상: 테스트 주소 전용 (`https://everpath-balance-test.vercel.app/`) — 운영 주소(`everpath-roan.vercel.app`) 및 `origin/main` 비변경

## 1. 목표 및 제약

1. **1막(푸른 숲 · 10:00 모르바) 전투 밸런스 보존**: 0~10분 적 스폰·스탯·유틸 슬롯(공격 4 + 유틸 1)·레벨업 구조는 기존 1막과 동일하게 유지한다.
2. **1막/2막 보스 격파 후 현장 갈림길(Crossroads)**:
   - 보스 격파 후 짧은 처치 연출 뒤 전장이 **갈림길**로 전환된다.
   - 전장 하단 중앙에는 **귀환 정산** 발판, 상단 좌·우에는 다음 막으로 이어지는 **두 갈래 문**이 배치된다.
   - 실수 진입을 막기 위해 `1.2s` 입력 잠금 후 발판/문 위에 `0.5s` 머무르면 게이지가 차며 선택된다.
3. **자유 유지 + 막 진입 유물 전용 회복/보충**:
   - 현재 HP, 최대 HP, 시간 정지 횟수(`timeStopCharges`), 새로고침(`rerolls`), 레벨, 무기 진화, 습득 스킬/패시브, 골드는 그대로 다음 막에 이어진다. (별도 전체 회복 없음)
   - 다음 막에 진입하면 즉시 **유물 성소(3선택 1)**가 열리며, 회복·시간 정지·새로고침 보충 및 2·3막 전투 강화는 오직 여기서 얻는 유물로만 수행한다.
4. **화면 어지러움 없는 2·3막 성장 (소형 축복)**:
   - 공격 4슬롯·유틸 1슬롯·패시브가 채워진 2·3막 레벨업에서는 탄막/장판을 늘리지 않는 **소형 축복(`blessing:*`)**을 선택해 공격력·가속·보스 피해·방어·최대 체력을 점진적으로 보강한다.
5. **압축된 2·3막 템포 & 단계적 난이도**:
   - 2막(각 `6:30` = `390s`): 첫 2분(`0~120s`)은 1막 후반대(`500~600s`)와 유사한 체감으로 자연스럽게 이어지고, `2:00` 이후 체력·피해·속도·정예 비율이 단계적으로 가파르게 상승한다.
   - 3막(각 `7:00` = `420s`): 2막 후반대에서 이어져 최종 보스전까지 더 높은 화력/패턴 압박을 제공한다.
6. **체크포인트 저장 & 탐험 지도**:
   - 2·3막 진입(유물 선택 확정 시점 포함) 시 `SaveData.checkpoint`에 막 시작 상태와 유물·경로를 저장해 타이틀의 `[N막 이어하기]` 버튼으로 복귀할 수 있다.
   - 정산은 `settledRuns` 1회 보장을 유지하며, 기존 `backup.ts` 구버전 백업 및 신규 백업 모두 엄격한 정규화 라운드트립을 통과한다.
   - `exploredNodes`, `exploredEdges`, `clearedRoutes`를 저장하고 캐릭터 선택·결과 화면에서 `320×568` 반응형 **탐험 지도** 모달을 제공한다.

## 2. 고정 분기 월드맵 노선도 (`src/game/world-map.ts`)

```text
                [N1] 1막 · 푸른 숲 (forest_1 · 10:00 · 모르바)
                   /                                    \
      [N2L] 2막 · 안개 늪지 (swamp_2 · 6:30)      [N2R] 2막 · 가시 협곡 (canyon_2 · 6:30)
           |      \                                /      |
           |       +-------------\  /-------------+       |
           v                      vv                      v
[N3L] 3막 · 달빛 유적      [N3C] 3막 · 심연 뿌리 성채   [N3R] 3막 · 잿빛 화염 제단
    (ruins_3 · 7:00)          (citadel_3 · 7:00)          (caldera_3 · 7:00)
```

- **노드별 특성 및 기존 프리뷰 에셋 활용**:
  - `forest_1`: 기존 `terrain` + `boss`/`briar`/`warden` (`mini-warden-hydra`)
  - `swamp_2`: `terrain-swamp` (이끼·안개 늪), 중보 `boar`/`ent`, 보스 **역병 군주 말라크** (`mini-warden-necromancer`)
  - `canyon_2`: `terrain-canyon` (황토·균열 협곡), 중보 `boar`/`dragon`, 보스 **바위 비룡 크라그** (`mini-briar-dragon`)
  - `ruins_3`: `terrain-ruins` (남빛 달빛 석재), 보스 **월식 군주 니크스** (`mini-warden-necromancer`)
  - `citadel_3` (합류 노드): `terrain-citadel` (심연 자주빛 석실), 보스 **태초의 심장 모르바** (`mini-warden-hydra`)
  - `caldera_3`: `terrain-caldera` (검붉은 현무암), 보스 **잿빛 용제 이그니스** (`mini-briar-dragon`)

## 3. 모듈 경계 및 호환성 전략

- `src/game/world-map.ts`: 노드/간선 그래프, 경로 조회, 막별 적 스케일링·보스 타임라인·바이옴 테마 순수 함수.
- `src/game/relics.ts`: 유물 9종(`recovery`/`supply`/`combat` 분류 보장 3선1) 및 2·3막 소형 축복 5종 정의/효과 적용.
- `src/game/simulation.ts`:
  - `options?: { singleAct?: boolean; startNodeId?: string; checkpoint?: RunCheckpoint }` 지원.
  - 기존 1막 단일전 단위/밸런스 테스트(`tests/helpers/playtest.ts`, `tests/campaign.test.ts` 등)는 `singleAct: true`로 기존 10분 즉시 승리 계약을 유지하며, 실제 앱(`App`) 및 기본 3막 테스트는 1·2막 보스 격파 시 `status: 'crossroad'` 진입 → 문 진입 시 `status: 'relic'` → 유물 선택 후 다음 막 `'running'` 진행.
- `src/game/save.ts` & `src/game/backup.ts`:
  - `SaveData`의 신규 필드(`checkpoint`, `exploredNodes`, `exploredEdges`, `clearedRoutes`)는 **선택적 속성(optional)** 으로 두고, 값이 없던 구형 세이브를 `parseSave`할 때 불필요한 기본 키를 덧붙이지 않아 기존 백업의 `canonicalText` 검증을 100% 보존한다.
- `src/game/scene.ts` & `src/game/art.ts`:
  - `terrain-{theme}` 텍스처 및 바이옴 장식 소품 틴트/렌더링.
  - `grorm-boar.png`, `briar-dragon.png`, `warden-necromancer.png` 시트 로드 및 `enemy.bossStyle` 기반 시트 선택.
  - `'crossroad'` 상태에서 갈림길 도로, 문 2개, 하단 귀환 발판, 체류 진행 원형 링을 캔버스 깊이에 맞게 렌더링.
- `src/ui/app.ts` & `src/style.css`:
  - 유물 선택 오버레이(`.relic-modal`), 갈림길 상태 안내(`#campaign-goal` 갱신), 타이틀 `[이어하기]` 버튼, 탐험 지도 모달(`.map-modal`), 결과 화면 루트/유물 배지 표시.

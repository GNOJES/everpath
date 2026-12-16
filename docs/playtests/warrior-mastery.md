# 전사 4단계 비교 · 2026-12-16

[94차 실험](skill-roles.md)과 동일하게 2·3막 5지역 × 12시드, 조건별 60회 평균. 42초간 영웅과 단독 보스의 체력을 높여 전투 시간을 맞췄다. 무리전은 90마리를 투입했다. 진화 무기와 표시된 기술만 사용하며 영구 능력 20, 공격·가속·체력 패시브 3단계다. DPS는 기본무기를 포함한 단독 보스전 전체 실측치다. 보스 전용 배율은 추가하지 않았다.

| 기술 | 무리전 처치 | 받은 피해 | 단독 보스전 DPS |
|---|---:|---:|---:|
| 진화 무기만 | 77.03 | 227.47 | 162.90 |
| 휩쓸기 변경 전 | 82.38 | 85.74 | 229.15 |
| 휩쓸기 3연속 | 83.60 | 51.54 | 256.33 |
| 지면 강타 변경 전 | 84.75 | 31.75 | 226.60 |
| 지면 강타 기절 후 감속 | 84.10 | 21.08 | 203.51 |

검기 발사·갑주 가르기·새벽 찌르기·수호의 방패도 함께 마스터하면 두 조합 모두 90마리를 처치했다. 단독 보스전 DPS는 휩쓸기 770.31, 강타 717.50으로 격차가 줄었다. 시전 직후 피해만 집계하는 instantDamage는 후속 베기를 제외하므로 비교에 사용하지 않았다.

## 첫 슬라임부터 3막까지

실제 카드로 두 기술 중 하나를 우선 선택했다. 영구 능력 20, 회중시계 3, 같은 경로와 시드를 사용했다. 기술이 원하는 시점에 뜨지 않거나 4단계 전에 사망하는 경우도 포함했다.

| 우선 기술 | 기본무기 | 4단계 도달 | 3막 승리 |
|---|---|---:|---:|
| 휩쓸기 | 1단계 고정 | 10/12 | 9/12 |
| 지면 강타 | 1단계 고정 | 11/12 | 10/12 |
| 휩쓸기 | 무기 우선 | 10/12 | 8/12 |
| 지면 강타 | 무기 우선 | 12/12 | 12/12 |

표본이 작고 실제 카드·유물은 달라질 수 있다. 강타의 생존 이점이 실기기에서도 유지되는지 확인할 필요가 있다.

## 재현

```sh
node_modules/.bin/esbuild tests/skill-roles.ts --bundle --platform=node --outfile=/tmp/roles.cjs
node /tmp/roles.cjs warrior > /tmp/roles.jsonl
node_modules/.bin/esbuild tests/skill-routes.ts --bundle --platform=node --outfile=/tmp/routes.cjs
node /tmp/routes.cjs warrior whirl > /tmp/whirl.jsonl
node /tmp/routes.cjs warrior quake > /tmp/quake.jsonl
```

roles의 scene과 companions 유무, skill로 나눠 kills·received·dps 평균을 비교한다. 960건은 빈 슬롯과 방패 밀치기 대조군을 포함한다. routes는 weaponFirst별로 마지막 막의 skills와 status를 확인한다.

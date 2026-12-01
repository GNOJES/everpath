# 그롬 전장 비교

Vite에서 `/dev/mini-enemies.html?case=boss`를 연다. 같은 전투에서 기존·새 시안을 전환하고 장면을 멈출 수 있다. 방향키 또는 드래그로 돌진 방향을 유도한다.

## 다른 무료 팩의 그롬 후보

- **회색곰** — tapatilorenzo의 [LPC 동물 팩](https://opengameart.org/content/lpc-bears-deer-lions-and-more) v1.1에 있는 그림자 없는 `bear, grizzly.png`를 [원본](grizzly-source.png)으로 보존했다. 배포 페이지의 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 조건으로 표기한다. 이동과 앞발을 드는 공격 프레임을 골라 축소했다.
- **미노타우로스** — Clint Bellanger의 [Minotaur](https://opengameart.org/content/minotaur), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). [원본](minotaur-source.png)의 돌진·도끼 동작을 축소하고, 원화의 바닥 그림자를 제외하고 어두운 색을 밝게 조정했다.
- [프레임 구성](forest-chargers.ts). 두 외형은 개발용 비교 전장에서만 불러온다. 현재 멧돼지와 같은 배율·전투 상태에서 버튼을 눌러 비교한다.

돌진 후보는 **매머드**, **멧돼지**(확정), **뿔양**이다. 세 원본은 Mini World Sprites의 [Mammoth.png](Mammoth.png), [Boar.png](Boar.png), [HornedSheep.png](HornedSheep.png)다. 팩 내부 위치는 각각 `Characters/Monsters/Frostborn/`, `Animals/`, `Animals/`이다. [후보 프레임 조립](herd.ts)은 원본 팔레트로 16픽셀 프레임의 모서리를 정리하고, 발을 기준으로 이동 및 돌진 자세를 배치한다. 뿔양은 이동 원화로 예고·돌진 자세를 구성했다. [정면·측면 비교 GIF](../../docs/art/opening-polish/reference/grorm-herd-comparison.gif).

바르크 시안으로 연결한 **붉은 용**은 숲 배경과 같은 Mini World Sprites 팩의 `Characters/Monsters/Dragons/RedDragon.png` 원본을 사용한다. Kurt Gabriel Sotelo와 octoshrimpy의 [원본 팩](https://merchant-shade.itch.io/16x16-mini-world-sprites)이며 라이선스는 CC0 1.0이다. [원본 시트](RedDragon.png)의 팔레트를 유지하고 [프레임 조립 코드](dragon.ts)에서 이동 네 장과 공격 자세를 선택해 발 기준·몸의 높이를 돌진 단계에 맞춘다.

**도끼 전사**에 사용한 [Wartotaur (4 directions)](https://opengameart.org/content/wartotaur-4-directions)의 콘셉트와 원화는 Stephen Challener (Redshrike), 방향별 애니메이션은 Evert가 제작했다. OpenGameArt.org에서 제공한 [원본 PNG](https://opengameart.org/sites/default/files/taur_walk_1.png)를 [taur_walk_1.png](taur_walk_1.png)에 보존했다. 시안에는 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)을 적용한다.

[atlas.ts](atlas.ts)는 원본의 색상과 크기를 조정하고 발 기준으로 측면·정면·후면의 보행 4장, 웅크리며 도끼를 드는 예고 1장, 돌진 2장을 구성한다. 왼쪽은 측면을 반전한다. 게임 원정과 비교 페이지가 같은 프레임 선택과 전투 판정을 사용한다.

## 후속 보스

기본 미니 월드 원정의 그롬은 [확정 멧돼지 시트](../../src/game/assets/preview-packs/mini/grorm-boar.png)를 사용한다. 원본 Boar.png로 만든 56×56 셀 7열·3행 시안의 프레임을 그대로 보존했다.

바르크는 `/dev/mini-enemies.html?case=briar`에서 붉은 용과 기존 로브 외형을 전환한다. 10분 모르바는 `?case=warden`에서 **해골 소환사**, **보라 악마**, 기존 외형을 비교한다. [Necromancer.png](Necromancer.png)와 [PurpleDemon.png](PurpleDemon.png)는 같은 Mini World Sprites CC0 팩의 Undead·Demons 폴더에서 가져왔다. [시안 조립](final-boss.ts)은 방향별 보행과 공격을 연결하고, 소환사의 시전 프레임에는 원화의 뿔 가면을 양옆에 표시한다. 기본 원정은 붉은 용 바르크와 해골 소환사 모르바를 사용한다.

# 외부 에셋 보스 시안 12종

[2분 19–22](2min.png) · [6분 23–26](6min.png) · [10분 27–30](10min.png)

밝은 숲길 위에 현재 전사를 2배로 표시해 비교했다. 각 에셋에서 한 프레임을 골라 투명 여백을 제거하고, 원래 색으로 보스 시간대에 어울리는 크기를 맞췄다. 시간대와 이름은 비교용이다.

| 번호 | 시안 | 보존한 원본과 프레임 | 출처·이용 조건 |
| --- | --- | --- | --- |
| 19 | 발톱 두더지 | [mole-idle-front.png](source/mole.png), 단일 프레임 | Luis Zuno(ansimuz), CC0. [Tiny RPG – Forest](https://opengameart.org/node/81239) |
| 20 | 잿빛 늑대 | [Canine_Brown_Idle.png](source/admurin-canine.png), 첫 48×32 셀 | Admurin, CC BY 4.0. 원본은 좌우 모션. [Enemy Galore I](https://opengameart.org/content/enemy-galore-i) |
| 21 | 황금 큐브 | [training_dummy_b.png](source/training_dummy_b.png), 단일 프레임 | DENZI, CC0. [DENZI's public domain art](https://opengameart.org/content/denzis-public-domain-art) |
| 22 | 결정 갑주 골렘 | [golem-walk.png](source/golem-walk.png), 첫 64×64 셀 | Stephen “Redshrike” Challener와 William.Thompsonj, CC BY 4.0. [LPC Golem](https://lpc.opengameart.org/node/24436) |
| 23 | 불씨 나무 정령 | [treant-idle-front.png](source/ansimuz-tree.png), 단일 프레임 | Luis Zuno(ansimuz), CC0. [Tiny RPG – Forest](https://opengameart.org/node/81239) |
| 24 | 붉은눈 거미 | [spider.png](source/spider_4.png), 32×32 셀 1행 2열 | Tuomo Untinen(Reemax), CC BY 3.0. [Giant Spider 32x32](https://opengameart.org/content/giant-spider-32x32) |
| 25 | 꽃덩굴 정령 | [$Plant Ent.png](source/plant-ent.png), 112×112 셀 1행 2열 | Matthew Ashworth 제작, macmanmatty 게시, CC BY 4.0. [Ents](https://opengameart.org/content/ents) |
| 26 | 푸른 날개 괴수 | [quasit.png](source/quasit.png), 단일 프레임 | DENZI, CC0. [DENZI's public domain art](https://opengameart.org/content/denzis-public-domain-art) |
| 27 | 늪지 히드라 | [monsters_hydra_swamp_15.png](source/monsters_hydra_swamp_15.png), 단일 프레임 | DENZI, CC0. [DENZI's public domain art](https://opengameart.org/content/denzis-public-domain-art) |
| 28 | 언데드 왕 | [undeadking.png](source/undeadking.png), 32×64 셀 1행 2열 | Reemax와 artisticdude, CC0. [Undead King](https://opengameart.org/content/undead-king) |
| 29 | 심홍 비룡 | [Dragon.png](source/Dragon_0.png), 단일 프레임 | brandav, CC0. [Red dragon top-down style](https://opengameart.org/content/red-dragon-top-down-style) |
| 30 | 날개 방패 기사 | [seraph.png](source/seraph.png), 단일 프레임 | DENZI, CC0. [DENZI's public domain art](https://opengameart.org/content/denzis-public-domain-art) |

## 선택한 외형 적용

[로컬 원정 2·4·10분 화면](selected-in-game.png)

- **2분 20번** 그롬을 잿빛 늑대로 표시한다. 원본 [달리기](source/wolf-run.png)와 [공격](source/wolf-attack.png)에서 자세를 선택하고, 측면 원화를 좌우 반전한다.
- **4분 25번** 같은 파동의 두 개체를 꽃덩굴 정령으로 표시한다. 기존 방향별 보행 시트와 [팔을 뻗는 자세](source/ent-attack.png)를 사용한다.
- **10분 27번** 모르바에 늪지 히드라를 적용한다. 단일 원화의 폭과 높이를 자세에 따라 조금씩 바꾸고, 처치 후 쓰러지는 장면에도 같은 원화를 사용한다.

Pillow 환경에서 저장소 루트의 `python3 dev/grorm/build-selected-bosses.py`를 실행하면 56px 셀 시트 3개가 만들어진다. [시트 만드는 코드](../../../../dev/grorm/build-selected-bosses.py) · [배포용 저작자 표기](../../../../public/asset-credits.txt)

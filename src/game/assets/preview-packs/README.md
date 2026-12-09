# 무료 에셋 전장 비교

미니 월드(`mini/`)는 기본 화면에 적용된다. 개발 서버에서는 `/?art=puny`, `/?art=ninja`, `/?art=mini`, `/?art=original`로 비교할 수 있다. 전장은 원본 타일·나무·소품을 세로로 반복할 수 있게 조합했다. 기본 자세, 초상화, 슬라임은 원본 스프라이트 시트에서 고른 한 프레임을 사용한다.

| 폴더 | 제작자와 원본 | 사용 파일 | 라이선스 |
| --- | --- | --- | --- |
| `puny/` | Shade의 [Puny World](https://merchant-shade.itch.io/16x16-puny-world)와 [Puny Characters](https://merchant-shade.itch.io/16x16-puny-characters) | `punyworld-overworld-tileset.png`, `Warrior-Red.png`, `Archer-Green.png`, `Mage-Cyan.png`, `Slime.png` | CC0 1.0 |
| `ninja/` | Pixel-Boy와 AAA의 [Ninja Adventure](https://pixel-boy.itch.io/ninja-adventure-asset-pack) | `TilesetFloor.png`, `TilesetVillageAbandoned.png`, Knight·Hunter·SorcererOrange 유휴 프레임, Sword·Bow·MagicWand 소품, `Slime.png` | CC0 1.0 |
| `mini/` | Kurt Gabriel Sotelo와 octoshrimpy의 [Mini World Sprites](https://merchant-shade.itch.io/16x16-mini-world-sprites) | `Grass.png`, `TexturedGrass.png`, `Trees.png`, `PineTrees.png`, `Rocks.png`, `SwordsmanRed.png`, `Slime.png` | CC0 1.0 |

`mini/`의 전사는 Ninja Adventure의 `Knight-SpriteSheet.png`와 `Sword.png`를 청은 기사 팔레트로 재채색해 유휴(`20×18`, 불투명 높이 18px)와 이동·공격 시트로 구성했다. 궁수는 Puny Characters의 `Archer-Green.png` 오른쪽 측면에 Ninja Adventure의 활을 조합했다. 시위가 궁수 쪽에 오도록 배치했다. 궁수와 해골 궁수는 원본 활의 크기와 위치·테두리를 유지하고, 시위와 활대 사이의 안쪽만 비웠다. 마법사는 Puny Characters의 `Mage-Cyan.png` 모자와 로브 네 가지 색을 보라색으로 치환하고 Ninja Adventure의 지팡이를 조합했다.

`mini/*-motion.png`는 위 영웅 원본 시트에서 이동 네 프레임과 기본공격 세 프레임을 뽑아 40×40 셀에 발을 기준으로 배치했다. 위에서부터 측면·정면·후면 순서이며 좌측 측면은 Phaser에서 반전한다. 궁수와 마법사의 이동 프레임에는 같은 활과 지팡이를 합성했다. 마법사의 공격 자세에도 보라색 복장과 푸른 지팡이 보석을 적용했다.

적 시안 `mini/enemy-motion.png`는 24×24 셀을 사용한다. 미니 월드의 `Slime`, `ClubGoblin`, `Skeleton-Soldier`, `ArmouredRedDemon`, `OrcShaman`, `Minotaur`, `OrcMage`, `Wendigo`와 Ninja Adventure의 `BlueBat`, `Bow`를 조합했다. 바르크는 청록 로브와 지팡이, 모르바는 나무색 몸체와 보라색 뿔로 다듬었다. 게임 기본 화면에 적용된다. 개발 서버의 `/dev/mini-enemies.html`에서 보스를 골라 볼 수 있고, `/?polish=classic`에서 이전 미니 월드와 비교할 수 있다.

[CC0 1.0 원문](https://creativecommons.org/publicdomain/zero/1.0/)

미니 월드 기본 원정에서 2·4분 보스는 [잿빛 늑대](mini/grorm-wolf.png), 6분 보스는 [꽃덩굴 정령](mini/flower-ent.png), 10분 모르바는 [늪지 히드라](mini/warden-hydra.png)다. 히드라는 처치 연출에도 같은 시트를 사용한다. [선택한 시안과 저작자 표기](../../../../docs/art/boss-selection/round-2/README.md#선택한-외형-적용).

8분에는 늑대와 정령이 두 마리씩 등장한다. 멧돼지와 붉은 용 시트는 이전 시안이다. 이전 10분 [해골 소환사 시트](mini/warden-necromancer.png)는 비교를 위해 보존한다. 56px 시트의 7열은 이동과 공격, 3행은 측면·정면·후면 슬롯이다. [이전 시안 제작 기록](../../../../dev/grorm/README.md).

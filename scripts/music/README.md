# EVERPATH 전투곡

이 곡은 EVERPATH용으로 편곡한 48마디 원곡입니다. 154 BPM으로 연주합니다. 호른과 트럼펫이 주선율을 맡고, 구간마다 비올라의 화음과 클라리넷의 응답, 바순의 낮은 리듬, 첼레스타의 분산화음이 들어옵니다. 현악과 피치카토, 오보에와 플루트, 하프, 합창, 글로켄슈필, 브라스, 팀파니와 드럼도 스테레오로 섞습니다. 악기 음원은 S. Christian Collins의 [GeneralUser GS](https://www.schristiancollins.com/generaluser.php)를 사용합니다. 게임에는 렌더링한 곡을 포함합니다.

macOS에서 저장소 루트 기준으로 재생성할 수 있습니다. SoundFont 파일 경로는 내려받은 파일에 맞추세요.

```sh
python3 scripts/music/compose.py /tmp/everpath-score.json
swift scripts/music/render.swift /tmp/everpath-score.json /tmp/GeneralUser-GS.sf2 /tmp/everpath-battle.wav
afconvert -f m4af -d 'aac ' -b 144000 -q 127 /tmp/everpath-battle.wav public/audio/everpath-battle.m4a
```

모르바 전투의 전용곡은 166 BPM, 약 46초입니다. 낮은 바순 리듬과 후반의 클라리넷 응답, 중간 구간의 비올라·첼레스타를 추가했습니다. 같은 명령에서 작곡 단계의 마지막 인자로 `warden`을 주고 최종 파일명을 `public/audio/everpath-warden.m4a`로 지정하면 됩니다.

## 미니 월드 로컬 시안

`compose-mini.py`는 144 BPM의 숲 탐험곡과 6박 단위의 모르바전 음악을 만듭니다. 기존과 같은 GeneralUser GS 샘플러를 사용합니다. 제작자 사이트와 라이선스는 위 링크에서 확인할 수 있습니다.

```sh
python3 scripts/music/compose-mini.py /tmp/everpath-mini-score.json battle
swift scripts/music/render.swift /tmp/everpath-mini-score.json /tmp/GeneralUser-GS.sf2 /tmp/everpath-mini.wav
afconvert -f m4af -d 'aac ' -b 144000 -q 127 /tmp/everpath-mini.wav public/audio/everpath-mini-battle.m4a
```

모르바 곡은 작곡 인자를 `warden`으로, 파일명을 `everpath-mini-warden.m4a`로 바꿉니다. 개발 서버 `/dev/mini-sound.html`에서 기존 곡과 시안을 비교합니다.

## 초록빛 질주 · BGM 2

4/4박자 40마디, 150 BPM의 탐험곡입니다. 클라리넷의 첫 주제가 호른의 긴 선율로 넘어가고, 플루트와 현악을 거쳐 오보에로 돌아옵니다. 원정 시작 시 BGM 1(미니 월드), 2(초록빛 질주), 3(예전 원곡) 중 한 곡을 무작위로 재생합니다. 모르바전에는 전용곡이 이어집니다.

```sh
python3 scripts/music/compose-ridge.py /tmp/ridge.json
swift scripts/music/render.swift /tmp/ridge.json /System/Library/Components/CoreAudio.component/Contents/Resources/gs_instruments.dls /tmp/ridge.wav
afconvert -f m4af -d 'aac ' -b 144000 -q 127 /tmp/ridge.wav public/audio/everpath-mini-ridge.m4a
```

이전 80초 후렴 편곡은 `compose-mini.py`에 `reprise`를 넘겨 재생성할 수 있습니다.

## 2막 탐험곡

안개 늪지의 〈물안개 속 등불〉은 6/8박자 목관과 하프, 가시 협곡의 〈붉은 바람길〉은 4/4박자 현악과 북을 중심으로 쓴 48마디 루프입니다. 막 보스 등장 시 공통 보스곡으로 넘어갑니다.

```sh
for region in swamp canyon; do
  python3 scripts/music/compose-regions.py "$region" "/tmp/$region.json"
  swift scripts/music/render.swift "/tmp/$region.json" /System/Library/Components/CoreAudio.component/Contents/Resources/gs_instruments.dls "/tmp/$region.wav"
  afconvert -f m4af -d 'aac ' -b 144000 -q 127 "/tmp/$region.wav" "public/audio/everpath-mini-$region.m4a"
done
```

## 3막 탐험곡

달빛 유적 〈달의 회랑〉은 5/4박자 하프·플루트, 심연 뿌리 성채 〈심연의 맥박〉은 4/4박자 합창·첼로, 잿빛 화염 제단 〈재를 가르는 나팔〉은 6/8박자 금관·탐탐 중심입니다. 각 곡은 지역 진입 시 로드하며 지역 전환 시 이전 지역의 디코딩 버퍼를 해제합니다.

```sh
for region in ruins citadel caldera; do
  python3 scripts/music/compose-act3.py "$region" "/tmp/$region.json"
  swift scripts/music/render.swift "/tmp/$region.json" /System/Library/Components/CoreAudio.component/Contents/Resources/gs_instruments.dls "/tmp/$region.wav"
  afconvert -f m4af -d 'aac ' -b 144000 -q 127 "/tmp/$region.wav" "public/audio/everpath-mini-$region.m4a"
done
```

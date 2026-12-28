# EVERPATH 전투곡

## 현재 게임 음원 · 2026-12-24

게임에는 9곡을 포함한다. 1막은 미니 월드와 예전 원곡을 각각 50% 확률로 재생한다. 수동 선택은 제거했다. 초록빛 질주(구 BGM 2)의 녹음은 보관본과 작업용 사본까지 삭제했다. 악보와 과거 검증 기록은 남겨 둔다.

[멜로디 권리 검토](../../docs/music-rights.md)에 10곡의 제작 이력과 출시 전 확인 사항을 정리했다. 아래 검증 파일의 `similarity`는 같은 곡의 악기 교체 전후를 비교한 값이다. 다른 곡과의 유사성은 측정하지 않았다.

악기를 교체한 10곡은 기존 프로젝트 악보를 유지하고 [Versilian Studios Chamber Orchestra 2 Community Edition](https://versilian-studios.com/vsco-community/)의 원본 악기 녹음으로 교체한 버전이다. [고정 리비전의 CC0 1.0 라이선스](https://github.com/sgossner/VSCO-2-CE/blob/440300901dfe9275fd84e0b7763af1f8443ae62e/LICENSE)는 악기 샘플에 적용된다. 게임의 악보나 완성 음원 전체를 CC0로 배포하는 의미는 아니다. 상업판 VSCO나 데모곡은 사용하지 않았다.

- [원본 목록](sample-sources.json)에 실제 사용한 230개 WAV의 원본 경로·Git blob ID, 라이선스 파일 ID와 리비전을 기록했다. 원본 WAV는 게임에 포함하지 않는다.
- [검증 기록](music-checks.json)은 구·신 AAC 및 악보 JSON의 SHA-256, 이벤트 수, 프레임 수, 통합 음량과 루프 경계 측정값을 담는다. 기존 10곡의 시간·음높이·길이·강약 이벤트 11,692개를 그대로 사용했다. 4곡은 원본 커밋의 악보 출력과도 일치했다. 음색에 따라 여음과 어택은 달라진다.
- 현악과 관악의 짧은 음과 긴 음을 나눠 배정하고 반복음은 다른 테이크를 번갈아 썼다. 합창 성부는 현악, 첼레스타 성부는 마림바·하프로 대체했다. 같은 연주에서 얻은 공간 반사음과 끝부분의 여음을 루프에 반영했다. 기존 곡별 통합 음량을 맞춘 뒤 44.1 kHz 스테레오 AAC 192 kbps로 인코딩했다.
- 프로젝트의 로컬 작업 폴더 `artifacts/music-review/`에 현재 9곡의 기존/새 마스터, 고정 악보 JSON, 원본 WAV, 교체 작업용 스크립트와 측정 도구를 보관했다. 이 폴더는 Git·배포 제외 대상이다. 다른 체크아웃에는 최종 음원과 검증 자료가 남고 임시 작업 파일은 자동 복제되지 않는다.

### 전후 비교

루트에서 `node scripts/music/compare.mjs`를 실행하고 출력된 `artifacts/music-review/compare.html`을 Chrome에서 연다. 기존판은 로컬 Git의 `69058df`, 새 버전은 현재 `public/audio/`에서 가져오며 같은 9곡만 비교한다. 이전 커밋이 있는 체크아웃이 필요하다. 독립 HTML에는 구 음원도 들어가므로 내부 청취용으로만 사용한다. 원본과 새 버전은 같은 재생 위치에서 전환되며 구간 이동과 반복 재생을 지원한다.

## 이전 음원 제작 기록

아래 명령은 이전 음원 제작 당시 기록이다. 그대로 실행하면 현재 출시용 파일을 과거 악기 버전으로 덮어쓸 수 있다. 기존 악보 확인 시에는 JSON만 별도 작업 폴더에 출력한다.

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

## 초록빛 질주 · 구 BGM 2 제작 당시 기록 (음원 삭제)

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

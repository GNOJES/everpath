# EVERPATH 배경음악 권리 검토

2026-12-24 · 한국에서 광고 수익이 있는 Android 게임으로 출시하는 경우를 검토했다. 기준은 `main 69058df`의 악보와 로컬에서 악기를 교체한 10곡이다. 현행 웹과 구 APK에는 별도 버전이 남아 있다.

**권고는 기존 멜로디 유지다.** 조사한 자료에서 외부 노래를 가져오거나 비상업용 음악을 삽입했다는 증거는 발견되지 않았다. 출시 전에는 제작 계정과 출시 주체 사이의 권한, 외부 입력 유무를 확인한다. 독점권 보증이나 외부 곡과의 일치 여부에 관한 감정은 이 검토 범위에 포함되지 않는다.

**검토 후 반영** · 로컬 빌드 20261224-113부터 1막은 미니 월드와 예전 탐험곡 두 곡만 사용한다. 초록빛 질주의 비교용 보관본과 작업용 녹음도 삭제했다. 아래 표는 교체 당시 10곡의 근거를 보존하며 현재 게임에 포함되는 파일은 9개다.

## 곡별 제작 근거

[재생 코드](../src/game/audio.ts)의 파일 선택과 [음원별 검증 기록](../scripts/music/music-checks.json)을 기준으로 정리했다. 파일 열에는 `public/audio/everpath-`와 `.m4a` 사이의 이름을 적었다. 커밋은 현재 곡의 제작·변경 근거이며 로컬 악기 교체 작업은 포함하지 않는다.

| 사용처 | 파일 | 악보 | 선율·편곡 이력 |
| --- | --- | --- | --- |
| 1막 BGM 1 | mini-battle | [미니 월드](../scripts/music/compose-mini.py) | `4b96603` 숲 탐험곡 |
| 1막 BGM 2 초록빛 질주 | mini-ridge | [초록빛 질주](../scripts/music/compose-ridge.py) | `bfd0398` 64초 버전. `995757b`의 같은 파일명은 이전 곡 |
| 1막 BGM 3 예전 탐험곡 | battle | [전투곡](../scripts/music/compose.py) | `f39bf60` 도입, `ccac028` 확장, `f49b40e` 편곡, `5ff05f1` 선택지 복귀 |
| 미니 월드 막 보스전 | mini-warden | [미니 월드](../scripts/music/compose-mini.py) | `4b96603` 보스 분기 |
| 구 화면 보스전 | warden | [전투곡](../scripts/music/compose.py) | `ccac028` 도입, `f49b40e` 편곡. 현재 배포 폴더에도 포함 |
| 안개 늪지 · 물안개 속 등불 | mini-swamp | [2막](../scripts/music/compose-regions.py) | `cea7887` 늪지 |
| 가시 협곡 · 붉은 바람길 | mini-canyon | [2막](../scripts/music/compose-regions.py) | `cea7887` 협곡 |
| 달빛 유적 · 달의 회랑 | mini-ruins | [3막](../scripts/music/compose-act3.py) | `cea7887` 유적 |
| 심연 뿌리 성채 · 심연의 맥박 | mini-citadel | [3막](../scripts/music/compose-act3.py) | `cea7887` 성채 |
| 잿빛 화염 제단 · 재를 가르는 나팔 | mini-caldera | [3막](../scripts/music/compose-act3.py) | `cea7887` 제단 |

### 확인한 사실과 한계

- 기존 Codex 작업 대화에서 11월 19~20일 전투곡·보스곡 제작, 23일 편곡, 26일 미니 월드와 기존 주제 재사용, 12월 10일 BGM 2 교체, 14일 2·3막 제작 기록을 확인했다. 날짜는 한국 시간이며 통합 커밋 날짜와 다를 수 있다. 특정 사람의 작곡을 입증하거나 모든 작업을 한 도구만 수행했다고 단정할 수 없다.
- `b9b6956`에서 프로젝트의 기존 주제를 [공통 파일](../scripts/music/classic_theme.py)로 분리했다. 이를 쓰던 후렴 편곡 `mini-reprise`는 `995757b`에서 제거됐다. BGM 2는 [작업 현황](../PROGRESS.md)의 12월 10일 기록에도 Suno 무료 생성물을 포함하지 않았다고 적혀 있다. `c8d59e8`과 `bfd0398` 사이에 음악 소스와 음원 차이가 없다.
- 현재 악보 소스 6개는 Git 기준과 같고 선율·리듬을 코드 안에 보관한다. 외부 음악 API나 MIDI를 읽는 경로를 찾지 못했다. 추적 이력에서 별도 MIDI·MusicXML 입력도 확인되지 않았다. 사람이 외부 멜로디를 듣고 옮겼는지, 프로젝트 밖에서 무엇을 참조했는지까지 증명할 수는 없다.
- 로컬 고정 악보 JSON 10개(이벤트 11,692개), 기존 커밋 음원 10개, 교체 음원 10개의 SHA-256을 기존 기록과 대조했다. `dist/audio`도 교체본과 바이트가 같았다. **`similarity`는 같은 곡의 교체 전후 값**이다. 타사 음원 DB 검색·업로드나 전문 감정은 실시하지 않았다. 해시는 파일 동일성을 확인하는 용도다.

## 상업 출시 판단

1. **제작 도구의 이용 조건**. 개인용 OpenAI 약관은 법이 허용하는 범위에서 결과물에 대한 OpenAI의 권리를 사용자에게 이전한다. 결과물의 고유성은 보장하지 않으며 Codex 코드에는 제3자 라이선스가 적용될 수 있다. 이번에 확인한 방식은 코드에 저장한 악보를 악기 샘플로 연주한 것이다. ChatGPT 음성 대화 녹음을 사용한 흔적은 없다. AI 산출물을 전부 사람이 창작했다고 표시하지 않는다. [OpenAI 이용약관](https://openai.com/policies/terms-of-use/) · [서비스별 약관](https://openai.com/policies/service-terms/)
2. **출시 주체**. 조직용 OpenAI 계약의 결과물 귀속 주체는 계약 고객이다. Antigravity가 음악 작업에도 쓰였다면 Google의 일반 생성 콘텐츠 조항과 업무용 계약 적용 여부도 대조한다. 회사 기기 사용만으로 권리자를 확정할 수 없다. 업무상 기획·직무 범위·공표 명의·근로계약과 사규를 함께 확인한다. [OpenAI 조직용 계약 제4조](https://openai.com/policies/services-agreement/) · [Google 약관](https://policies.google.com/terms?hl=en-US) · [Antigravity 약관](https://antigravity.google/terms/) · [저작권법 제9조](https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1024713185)
3. **멜로디의 저작권**. 한국에서 보호를 주장할 때는 사람이 구체적으로 창작한 표현이 중요하다. 분위기 요청, 결과 선택, 수정 지시만으로 전체 멜로디에 대한 독점권을 인정받는다고 전제하지 않는다. 사람이 직접 고친 선율·구성·편곡은 변경 전후와 작성자를 보존한다. 악보·코드·최종 녹음의 권리를 구분한다. [저작권법 제2조](https://www.law.go.kr/lsInfoP.do?lsId=000798) · [한국저작권위원회 등록 안내서](https://library.copyright.or.kr/library/10220/contents/7522251)
4. **다른 곡과의 유사성**. 특정 곡과 닮았다는 지적이 있으면 해당 부분에 창작성이 있는지, 기존 곡에 의거했는지와 실질적 유사성을 검토한다. 가락을 중심으로 리듬·화성까지 비교한다. 악기만 바꾸거나 특정 마디 수 이내로 줄이는 방식으로 해결됐다고 판단하지 않는다. [대법원 2013다14828](https://law.go.kr/LSW/precInfoP.do?precSeq=179090) · [음악저작물 유사성 판례](https://www.law.go.kr/LSW/precInfoP.do?precSeq=70591)
5. **악기와 유통**. [VSCO 2 CE](https://versilian-studios.com/vsco-community/)의 CC0는 [선택한 악기 샘플](../scripts/music/sample-sources.json)에 적용된다. 기존의 다른 악기 버전이나 비교용 HTML은 출시 패키지에서 제외한다. 게임과 홍보 영상 모두 사용 근거를 보관한다. 배타적 권리를 증명하기 전에는 Content ID 등록과 퍼블리셔에 대한 독점권 보증을 보류한다. [Google Play 지식재산권 정책](https://support.google.com/googleplay/android-developer/answer/9888072?hl=ko) · [YouTube Content ID 요건](https://support.google.com/youtube/answer/1311402?hl=ko)

## 출시 직전 확인 기록

| 확인할 내용 | 현재 상태와 조치 |
| --- | --- |
| 계정·계약과 출시자 일치 | 미확인. 실제 제작 시점에 적용된 약관·계정 유형을 보관하고 회사·외주·공동 작업이 있으면 출시자에게 게임 삽입, 수정, 배포 및 홍보 권한이 있는지 서면 확인 |
| 외부 원곡·악보·무료 생성곡 입력 | 저장소 내 사용 근거 없음. 제작자 확인을 추가하고 예외가 있으면 곡별 허락 범위 확인 전 해당 곡 보류 |
| 제3자 유사성 | 특정 대조곡 미지정. 출시 전 주제부를 독립 청취하고 구체적인 의심곡이 나오면 양쪽 구간과 제작 이력을 전문가에게 검토 의뢰 |
| 출시본과 증빙 일치 | 로컬 웹 빌드 확인. 최종 AAB의 9곡과 삭제한 곡의 제외 여부를 검증 기록과 대조하고, 악보·버전 이력·계약 증빙을 비공개로 보관. 계약서·계정 식별자·대화 원문은 공개 저장소에서 제외 |

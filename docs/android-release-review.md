# EVERPATH Android 상업 출시 검토

2026-12-23 · `main 69058df` · 한국에서 Google Play로 무료 배포하고 선택형 보상 광고를 넣는 경우를 가정했다. 아래는 저장소와 공개 정책을 대조한 출시 전 점검표다. 상표 사용 가능성이나 개별 사업자의 의무를 확정한 법률 의견은 아니다.

### 후속 작업 · 로컬

아래 자산 표는 12월 23일 검토 당시 기록이다. 현재 진행 상태는 이 표를 기준으로 확인한다.

| 항목 | 2026-12-24 상태 | 남은 확인 |
| --- | --- | --- |
| 그래픽·라이선스 | 로컬 완료. [설정 화면](../src/ui/credits.ts)에서 보스 출처·변경 내역, 직접 의존성 8개와 Android 외부 라이브러리 51개의 고지 제공 | 출시 후보 AAB의 실제 포함 파일 및 설치 후 오프라인 열람 확인. 광고 SDK 도입 시 재점검 |
| 배경음악 악기 | 로컬 완료. [VSCO 2 CE](https://versilian-studios.com/vsco-community/)의 CC0 악기로 교체 후 구 BGM 2 녹음 삭제. 게임·내부 비교 모두 9곡. [출처 목록](../scripts/music/sample-sources.json)과 [과거 10곡 검증 기록](../scripts/music/music-checks.json) 보존 | 실제 폰 청취와 최종 패키지의 음원·고지 대조 |
| 기존 멜로디 | [10곡 제작 이력과 권리 근거](music-rights.md) 정리 완료. 기존 멜로디 유지 권고 | 제작 계정·출시 주체의 권한 및 외부 입력 유무 확인. 외부 곡 유사성 감정 미실시. 독점권 보증 보류 |
| 앱 이름 | 사용자 결정 대기 | 출시국 상표 및 패키지명 확정 |
| Android 출시 빌드·저장 이전 | 미완료 | 새 서명·이관 경로·오프라인·기기 검증 |
| 국내 등급·연령 | [설문·테스트 기준 검토](#한국-출시와-테스트) 완료. 공식 등급 미정 | 웹 제공 범위 확인, 실제 타깃 확정, 등급 설문과 표시 점검 |
| 제작·배급 및 사업자 | [등록 절차와 문의안](#개인-개발자의-국내-등록) 정리 | 사업장 관할 지자체·세무서 회신, 필요 등록 및 증빙 확보 |
| 개인 개발자 계정 | [Play 등록 요건](#google-play-계정과-보상형-광고) 정리 | 실제 계정 유형·생성일·인증 및 테스트 요건 확인 |
| 개인정보처리방침 | [광고 없는 Android 앱 초안](privacy-policy.ko.md) 작성. 미게시 | 운영자·문의처·보존 및 파기·수탁·이전·시행일 확정, 실제 통신과 백업 확인, 공개 URL과 앱 내 접근 경로 제공 |
| 광고 개인정보 | [항목별 수집·공유 검토 및 검증 절차](rewarded-ads-privacy.md) 작성. SDK 미도입 | 실제 버전·권한, 아동 보호, 동의·철회, 국외이전 근거, 광고 ID·데이터 보안·광고 포함 신고 재검토 |
| 보상 광고·스토어 | 미구현 | 보상안 결정, 테스트 광고·동의·중복 지급 검증, Play 테스트 |

구 음악은 현재 로컬 빌드에서 제외했다. 이전에 배포한 웹과 기존 APK에는 소급 적용되지 않는다. CC0는 선택한 악기 샘플의 사용 근거이며 모든 곡의 법적 독점권이나 유사성 판단을 보장하지 않는다. 향후 보스를 교체하더라도 비교용 파일이 앱에 계속 포함되면 기존 고지를 유지한다.

## 한국 출시와 테스트

2026-12-24 기준으로 한국에서 1인이 직접 제작한 게임을 무료 배포하고, 향후 결과 화면에 선택형 광고를 넣는 경우를 검토했다. 아래 등급과 연령은 제작 판단용 제안이다. 계정·사업장 정보와 관할 기관의 개별 답변은 확인하지 않았다.

### 배포 경로별 우선 조치

| 경로 | 판단과 선행 조치 |
| --- | --- |
| 현재 웹 운영·테스트 URL | 먼저 실제 공개 범위, 제공 시작일, 모집 인원, 회원 제한, 수익 목적, 등급 또는 시험 확인 내역을 확인한다. 주소만으로 외부 이용이 가능하면 참가자 확대 전에 게임물관리위원회에 절차를 문의한다. 확인 전에는 공개 모집과 실광고 도입을 보류하고 제한된 검증 환경을 권장한다. |
| 무광고 무료 공개 | 개인·동호회 등이 국내에서 비영리로 단순 공개할 목적으로 창작한 게임에는 등급분류 예외가 있을 수 있다. 상업 출시를 준비하는 현재 빌드가 해당하는지는 확인이 필요하다. Play 설문과 영업 등록 판단은 별개다. |
| 무료 다운로드와 보상형 광고 | 광고 수익을 목적으로 하므로 비영리 예외에 의존하지 않는다. 영업 등록을 먼저 점검하고 한국 유통용 등급, 광고·개인정보 신고를 갖춘다. 광고를 나중에 추가할 때도 변경 전 재검토한다. |

[게임산업법 제21조](https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1025570237)는 유통·제공 목적의 제작·배급 전 등급분류 원칙과 예외를 규정한다. 비영리 단순 공개 범위는 [시행령 제11조의3](https://www.law.go.kr/LSW/lsInfoP.do?lsiSeq=284663)에서 확인한다. **현재 웹판에 대한 법적 판단이나 접속 설정 변경은 하지 않았다.**

**시험용 게임물 예외를 쓰는 경우**에는 [시행령 제11조의4](https://law.go.kr/LSW/lumLsLinkPop.do?chrClsCd=010202&lspttninfSeq=56583)와 [별표 1](https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110201&flSeq=157632229&gubun=)에 따라 확인 신청·확인증, 시험용 표시와 이용방법·주의사항 안내를 확인한다. 온라인·모바일은 기본 60일 이내, 2만 명 이내, 무상, 신청등급에 맞는 내용·참가자 요건이 있다. 연장은 별도 절차다.

- [ ] **해당 예외 적용 시 시험 중 얻은 점수·아이템 등은 등급분류 후 유통본에서 사용할 수 없게 한다.** 테스트판 10만G, 획득 골드·강화·아이템, 백업 파일과 자동 복원 경로를 확인한다. 같은 앱을 업데이트하는 Play 테스트는 기존 저장이 남을 수 있으므로 특히 주의한다.
- [ ] 정식 등급을 이미 받은 게임의 업데이트 테스트와 등급분류 전 시험 예외를 구분한다. 모든 테스트 저장을 일괄 초기화하지 않는다. 적용 근거를 확정한 후 이관 가능 항목·차단 기준·사전 공지를 결정한다. 아래 저장 이전 절차도 이관이 허용된 데이터에 한한다.

### 국내 이용등급과 Play 대상 연령

- **국내 이용등급**. 전체이용가와 12세이용가 가능성을 함께 검토하고 내부 검수는 12세이용가 가능성을 감안해 진행한다. 귀여운 픽셀 판타지 표현이지만 [검격·투사체·반복 처치](../src/game/simulation.ts), [영웅 사망·적 소멸](../src/game/scene.ts), 해골·히드라·보스 공격이 있다. 코드 검토에서 사실적인 유혈·절단 연출은 찾지 못했다. 스토어 영상과 실기기에서 강한 장면까지 확인한다. [시행규칙 제8조](https://www.law.go.kr/LSW/lsInfoP.do?ancYnChk=0&chrClsCd=010202&efYd=20251009&lsiSeq=279203)
- **대상 연령 제안**. 직업별 빌드 선택, 회피와 반복 도전을 즐기는 청소년·성인을 실제 대상으로 기획한다면 Play의 만 13~15세, 16~17세, 18세 이상을 우선 검토한다. 13~15세 구간에는 만 13세가 포함된다. 한국의 만 14세 미만 동의 요건과 국가별 아동 기준을 함께 검토한다. 10대 후반부터를 실제 대상으로 정한다면 16~17세·18세 이상을 선택할 수 있다. 연령 등급과 이용자 타깃은 별도다. [Play 대상 연령 지침](https://support.google.com/googleplay/android-developer/answer/9867159?hl=ko)
- [ ] **설문**. Play Console의 앱 콘텐츠에서 게임으로 IARC 설문을 작성한다. 판타지 전투 빈도, 인간형 대상·무기, 공포, 피격과 사망 묘사를 그대로 답한다. 현재 채팅·사용자 생성 콘텐츠·현금 결제·환전·베팅 경로는 확인되지 않았다. [게임 내 골드 강화](../src/game/save.ts), 무작위 레벨업 카드·다시 뽑기와 상자 보상을 실제 방식대로 구분한다. 유상 재화나 무작위 광고 보상을 도입하면 [제2조 제11호](https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1028311545)와 [제33조](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1025570491)의 적용을 재검토한다.
- [ ] **결과와 표시**. [한국 게임 등급](https://support.google.com/googleplay/answer/6209544?hl=ko) 결과·설문·증빙을 보관한다. 지정 사업자의 자체등급분류는 [제21조의4](https://www.law.go.kr/lsInfoP.do?lsId=010196)에 따른 효력이 있으므로 국내 별도 심사를 일률적으로 중복 신청하지 않는다. 한국 등급 미발급·추가 심사 안내·다른 스토어·웹 버전 차이는 별도 확인한다.
- [ ] 현재 화면에서 국내 등급·등록번호 표시를 확인하지 못했다. 제명·상호·등록번호 등과 이용등급·내용정보를 나눠 확인한다. [시행령 제19조 제2항](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lspttninfSeq=186075)은 해당 자체등급분류 게임의 등급·내용정보 표시방법에 예외를 둔다. [별표 3](https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110201&flSeq=156672039)의 초기 3초 표시를 모든 경로에 일괄 적용하지 않는다. 실제 등급과 채널별 표시 지침을 받은 후 반영한다.

## 개인 개발자의 국내 등록

| 구분 | 준비할 내용 |
| --- | --- |
| 게임제작업 | [게임산업법 제2조](https://www.law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1028311545)상 제작 영업에 해당하면 [제25조](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1032690261)에 따라 관할 시·군·구 등에 등록한다. 일반 개인·1인·소액 광고 수익은 열거된 예외에 없다. 광고 수익을 계속 얻는 경우 등록을 기본 계획으로 잡고 영업 개시 전 관할 부서에 확인한다. 법인 설립을 전제로 하지 않는다. |
| 게임배급업 | 저작권을 소유·관리하며 게임제공업자 등에게 게임을 공급하는 영업인지가 판단 요소다. 본인 게임만 Play에 올리는 계약 구조, 웹 직접 제공, 타사 게임 공급 여부를 밝히고 추가 등록 여부를 서면으로 확인한다. |
| 영업소·서류 | [시행규칙 제15조](https://law.go.kr/lsLinkCommonInfo.do?chrClsCd=010202&lspttninfSeq=56594) 기준 제작업 별지 4호와 제작시설·장비 명세서, 배급업 별지 5호와 사업계획서, 임차 시 임대차계약서 사본을 준비한다. 자택·공유오피스 사용 가능 여부, 건축물 용도·사용 권원, 비용과 처리 기간은 계약 전 관할청에 확인한다. |
| 세무서 사업자등록 | 지자체 영업 등록과 별개다. 사업자에 해당하면 사업 개시 전 또는 개시일부터 20일 이내 신청한다. 최초 광고 입금일을 개시일로 단정하지 않는다. 홈택스나 세무서에 업종·과세 유형, 해외 광고 대금의 부가세 및 영세율 요건, 종합소득세 신고를 확인하고 계약·정산·입금 자료를 보관한다. [국세청 등록 안내](https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7776&mi=2444) · [종합소득세 안내](https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=238978) |
| 통신판매업 | 이용자 주문·결제가 없는 광고 전용 모델과 유료 앱·인앱결제를 나눠 검토한다. [전자상거래법 제12조](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1029561435)의 신고 대상과 예외를 관할청에 확인한다. Google이 요구하는 입력란만으로 신고 여부를 확정하지 않는다. |

**관할 시·군·구 게임산업 담당 부서에 보낼 문의안**

> 개인이 직접 만든 1인용 모바일 게임을 본인 명의로 Google Play에 무료 출시할 예정입니다. 타사 게임 유통, 유료 판매, 인앱 구매, 현금 환전과 이용자 간 거래는 없습니다. 결과 화면에서 이용자가 선택한 광고를 완료하면 본인만 쓸 수 있는 정액 게임 골드를 제공하고 개발자가 광고 수익을 받는 방안을 검토 중입니다. 별도 웹 플레이 환경도 있습니다. 무광고와 광고 도입 시 각각 제작업·배급업 등록 범위와 시점, 자택 등 영업소 요건, 제출 서류와 수수료를 안내해 주시겠습니까?

게임물관리위원회에는 운영·테스트 URL별 접근 제한, 제공 기간·인원, 게임 버전과 광고 유무, 진행 기록 유지 방식을 첨부해 기존 웹 공개와 향후 Play 테스트의 등급 절차·이관 제한을 별도로 문의한다. 아직 문의를 발송하지 않았다.

## Google Play 계정과 보상형 광고

- [ ] **계정 선택**. [개인 계정도 수익화 가능](https://support.google.com/googleplay/android-developer/answer/13634885?hl=ko)하다. 개인 취미용인지 사업체를 위한 활동인지 실제 주체로 선택한다. 사업체로 운영하면 조직 계정과 D-U-N-S 등 조직 증빙을 확인한다. 국내 개인사업자와 Play 개인 계정은 다른 분류다.
- [ ] **본인 확인**. [만 18세 이상, 등록비 미화 25달러 1회](https://support.google.com/googleplay/android-developer/answer/6112435?hl=ko), 결제 프로필·신분증·전화·이메일 인증을 준비한다. 신규 개인 계정은 [Play Console 앱과 루팅하지 않은 Android 10 이상 실기기](https://support.google.com/googleplay/android-developer/answer/14316361?hl=ko)를 준비한다.
- [ ] **공개 연락처**. [프로필 공개 기준](https://support.google.com/googleplay/android-developer/answer/13628312?hl=ko)에서 개인은 법적 이름·국가·개발자 이메일, Play 수익화 시 전체 주소 공개 조건을 확인한다. AdMob 단독 수익화에 대한 실제 표시도 제출 전 확인한다. [대한민국 추가 연락처](https://support.google.com/googleplay/android-developer/answer/3255733?hl=ko)는 개인의 문의 전화, 업체의 주소·전화와 유료 앱 또는 인앱 구매 제공 국내 업체의 사업자등록번호·통신판매 신고번호·신고기관을 구분한다.
- [ ] **출시 심사**. 2023-11-13 이후 만든 개인 계정은 [비공개 테스트](https://support.google.com/googleplay/android-developer/answer/14151465?hl=ko)에서 신청 시점까지 최소 12명이 연속 14일 이상 참여 상태를 유지해야 한다. 실제 플레이 피드백·수정 내역을 남겨 프로덕션 액세스를 신청한다. 기존 웹 테스트나 내부 테스트만으로 충족되지 않으며 자동 승인이 아니다.
- [ ] **광고 추가 전**. [AdMob 앱 인증](https://support.google.com/admob/answer/14538460?hl=ko), 개발자 사이트와 app-ads.txt, 수취인·지급 정보, 광고 포함 선언, [개인정보·광고 ID 검토](rewarded-ads-privacy.md)를 완료한다. [광고 소재와 홍보 대상](https://support.google.com/googleplay/android-developer/answer/9859655?hl=ko)도 실제 등급에 맞게 필터링한다.
- [ ] **아동·청소년**. 귀여운 픽셀 캐릭터와 스토어 문구가 실제 타깃과 맞는지 검토한다. [가족 정책](https://support.google.com/googleplay/android-developer/answer/9893335?hl=ko)이 적용되는 혼합 타깃이면 중립적인 연령 확인을 설계하고 아동·연령 미확인 이용자에게는 적합한 인증 SDK·광고·식별자 제한을 검증하기 전까지 광고를 보류한다. [한국 만 14세 미만 동의 요건](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1033215047)도 확인한다. 타깃 연령 선언만으로 해결되지 않는다.
- [ ] **보상 설계**. [보상형 광고 정책](https://support.google.com/admob/answer/7313578?hl=ko)에 따라 원정 기본 정산 후 사전 고지한 정액 골드를 선택적으로 추가 지급하는 안을 권한다. 거절·중단해도 기본 보상과 진행을 유지한다. 현금화·양도·광고 클릭 강제·무작위 상자는 제외한다. 광고 시청 동의와 개인정보 동의는 구분한다. 현재 광고는 미구현이다.

## 개인정보 공개 전 확인

- [x] 현재 앱의 기기 저장, 개발 도구, 웹 호스팅과 향후 광고 처리를 구분했다. 로컬 웹 빌드의 주요 화면에서 외부 요청을 관찰하지 못했다.
- [ ] 출시명과 운영 주체, 대상 연령·국가를 결정한다. 고객 문의용 메일·방침 사이트의 처리 업체와 지역·기간을 확인해 초안의 미확정 항목을 채운다.
- [ ] 광고 없는 Android 출시 후보에서 실제 네트워크·자동 백업·삭제·기기 이전을 검증한다. 공개 방침과 앱 내 표시, Play 데이터 보안 응답을 같은 버전으로 맞춘다.
- [ ] 광고를 도입할 때 첫 동의 요청과 광고 초기화 시점부터 전송 정보를 다시 확인한다. 광고 미선택·거부·철회·통신 실패 시에도 기본 보상을 보장하고 공개 문서를 갱신한 뒤 심사한다.

## Android 라이브러리 고지

2026-12-24 기준으로 Gradle `:app:releaseRuntimeClasspath`에서 선택한 외부 AAR 39개와 JAR 12개를 [버전 목록](../src/ui/notices/android.json)과 대조했다. 같은 좌표를 한 번만 세고, 로컬 프로젝트와 바이너리가 없는 버전 관리용 메타데이터는 제외했다. Maven POM과 상위 POM, 아카이브 내 중첩 JAR, 해당 버전의 소스 및 설치된 Capacitor 플러그인 헤더를 함께 확인했다.

- **Apache 2.0 적용 50개**. AndroidX 43개와 Kotlin·코루틴, JetBrains annotations, JSpecify, Guava listenablefuture, Cordova를 묶어 [허가문](../src/ui/notices/Apache-2.0.txt)을 제공한다. [Apache 2.0 제4조](https://www.apache.org/licenses/LICENSE-2.0#redistribution)에 따라 Cordova Android 14.0.1의 [LICENSE](https://github.com/apache/cordova-android/blob/14.0.1/LICENSE)와 [NOTICE](https://github.com/apache/cordova-android/blob/14.0.1/NOTICE)를 보존했다. Capacitor의 WebViewLocalServer.java와 UriMatcher.java에 있는 Google 및 Android Open Source Project 표기도 목록에 포함했다.
- **MIT 적용 1개와 소스 내 별도 고지**. [Ionic ionfilesystem-android 1.1.1](https://github.com/ionic-team/ion-android-filesystem/blob/ad4c23981b63fdf60627e23a94187076997fc82b/LICENSE)의 허가문과 Capacitor Android의 `FileUtils.java`에 있는 Ivan Pusic의 MIT 허가문을 각각 수록했다.
- **Chromium BSD**. Capacitor Android의 `AndroidProtocolHandler.java`와 AndroidX WebKit 1.14.0에 포함된 `org.chromium.support_lib_boundary`의 연도별 저작권 표기를 보존했다. [Google Inc. 표기](https://github.com/chromium/chromium/blob/25.0.1364.172/LICENSE)와 [Google LLC 표기](https://github.com/chromium/chromium/blob/135.0.7049.84/LICENSE) 두 시기의 조건·면책문을 함께 수록했다. 링크의 태그는 문구 확인용이다.

### 의존성을 변경할 때

1. [README의 대조 명령](../README.md)으로 외부 좌표의 누락·잔존·중복을 확인한다. [검사 스크립트](../scripts/android-notices.gradle)는 이름과 버전만 비교한다. 로컬 플러그인·복사된 코드·폰트·광고 SDK의 약관과 추가 NOTICE는 별도 검토한다.
2. 새 버전의 원문과 출처를 확인해 [고지 파일](../src/ui/notices/)과 설정 화면을 함께 갱신한다. `npm run build` 후 `e2e/mobile-back.spec.ts`로 오프라인 열람을 확인한다.
3. 출시 빌드 시 최종 AAB의 포함 자산·외부 라이브러리·보존된 고지를 대조한다. 설치한 앱에서 비행기 모드로 **설정 → 제작진·라이선스 → Android 앱 고지**를 열어 본문 끝까지 읽히는지 확인한다.

## 출시명과 유사성 검토

**출시명과 사업 주체**. 2019년부터 Pixel Games Studio가 동명의 픽셀 로그라이트 [Everpath](https://store.steampowered.com/app/1004560/Everpath/)를 판매한다. 동명 사실만으로 침해 여부를 정할 수 없지만 검색·출처 혼동 위험이 크다. 프로젝트 내부명은 유지하되 스토어명은 차별화하는 쪽을 권한다. [KIPRIS](https://www.kipris.or.kr/khome/main.do)에서 EVERPATH·EVER PATH·에버패스와 유사 명칭, 게임 소프트웨어·게임 제공 서비스의 출원·등록 상태를 확인하고 해외 출시국도 별도 조회한다. [Play 지식재산 정책](https://support.google.com/googleplay/android-developer/answer/9888072?hl=en)

자동 공격·강화 선택과 같은 공통 규칙만으로 다른 게임과의 유사성을 판정하지 않는다. [대법원 2017다212095](https://www.scourt.go.kr/sjudge/1561944813226_103333.pdf)는 게임 요소의 선택·배열·조합도 고려한다. 확인한 에셋 목록에서 뱀파이어 서바이버 원본을 식별하지 못했다. 출시 전 타이틀·카드·아이콘·효과음·스토어 홍보물까지 함께 비교하고 세로 전진, 막별 갈림길과 지역전 등 자체 특징을 보여준다.

## 실제 포함 자산과 조치

| 대상 | 확인 근거와 출시 전 조치 |
| --- | --- |
| 숲·일반 적·영웅 | [조합 기록](../src/game/assets/preview-packs/README.md)과 원 배포처를 대조했다. [Mini World](https://merchant-shade.itch.io/16x16-mini-world-sprites)는 상업 게임 사용과 수정 허용, 크레딧 선택으로 안내한다. 전사와 무기 소재인 [Ninja Adventure](https://pixel-boy.itch.io/ninja-adventure-asset-pack), 궁수·법사 소재인 [Puny Characters](https://merchant-shade.itch.io/16x16-puny-characters), [Puny World](https://merchant-shade.itch.io/16x16-puny-world)는 CC0 표기다. 현재 조합을 유지할 수 있는 근거가 있다. |
| 잿빛 늑대·꽃덩굴 정령 | Admurin의 [Enemy Galore I](https://opengameart.org/content/enemy-galore-i), Matthew Ashworth의 [Ents](https://opengameart.org/content/ents)는 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). 상업 이용과 수정이 가능하며 저작자·라이선스·원출처·변경 내역을 보존한다. [기존 크레딧](../public/asset-credits.txt)에 주요 내용이 있으나 게임 내 연결이 없다. 설정에 오프라인에서도 읽히는 ‘제작진·라이선스’를 추가한다. 앱 이용약관에서 해당 원화의 재사용 권리를 일괄 금지하지 않는다. |
| 히드라·지역 보스 | [DENZI](https://opengameart.org/content/denzis-public-domain-art) 및 Dungeon Crawl [기본](https://opengameart.org/content/dungeon-crawl-32x32-tiles)·[추가](https://opengameart.org/content/dungeon-crawl-32x32-tiles-supplemental) 타일 배포본은 [CC0](https://creativecommons.org/publicdomain/zero/1.0/). [지역 보스 15종](../src/game/regional-bosses.ts)은 이 아카이브 기준이다. 게임 전체나 다른 버전의 라이선스로 확대하지 않는다. [지역 일반 적](../src/game/regional-art.ts)은 코드 내 픽셀 도안이다. |
| 비교용 소재·효과음 | [Kenney Tiny Town](https://kenney.nl/assets/tiny-town)과 [Interface Sounds](https://kenney.nl/assets/interface-sounds)는 CC0. [클릭음은 제3자 변환본](../src/game/assets/kenney/README.md)이다. 멧돼지·붉은 용·해골 소환사 등 [옛 시안](../dev/grorm/README.md)과 비교 팩도 번들에 나온다. 출시 빌드에서 미사용 파일은 제외하고 사용분은 원본 ZIP·약관·취득일·변환 기록을 보관한다. 전투 효과음은 [Web Audio 합성 코드](../src/game/audio.ts)를 확인했다. |
| 음악 10곡 | [제작 명령](../scripts/music/README.md) 기준 일반·미니 전투/보스 4곡은 [GeneralUser GS](https://github.com/mrbumpy409/GeneralUser-GS/blob/main/documentation/LICENSE.txt). 상업 사용 허용과 일부 샘플 출처 불확실성 고지가 함께 있다. 사용 버전별 원문을 남긴다. **BGM 2와 2·3막 지역곡 5곡**은 macOS `gs_instruments.dls`를 쓴 기록이다. [macOS 약관](https://www.apple.com/legal/sla/docs/macOSTahoe.pdf)에서 해당 뱅크로 만든 상업 게임 녹음에 관한 명시적 허용을 찾지 못했다. [GarageBand 루프 허용](https://support.apple.com/en-eg/102034)을 이 뱅크에 그대로 적용하지 않는다. 권리 확인이 어렵다면 악보를 살리고 상업용 게임 녹음·배포가 명시된 악기로 6곡을 다시 렌더링한다. 금지라고 확정한 것은 아니다. |
| 라이브러리·폰트 | 설치된 Phaser와 Capacitor 계열 직접 런타임 의존성 8개는 MIT 표기다. 메모리 빌드 JS에서 MIT 허가문 전체를 확인하지 못했다. 배포되는 각 패키지 버전의 저작권·허가문을 별도 동봉하고 AndroidX 등 전이 의존성의 LICENSE·NOTICE도 수집한다. CSS는 시스템 글꼴을 지정하며 추적 파일에서 별도 폰트 파일은 찾지 못했다. |

## Play 제출 순서

- **계정과 패키지**. 개발자 계정의 본인·조직 인증, 개발자 연락처 및 [영구 패키지명](https://support.google.com/googleplay/android-developer/answer/9859152?hl=en)을 확정한다. 현 설정은 `com.everpath.game`, Android 0.4.3(7), 최소 API 24, 대상·컴파일 API 36이다. [현재 휴대폰 신규 제출 기준](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en)에 맞으며 제출일에 다시 확인한다.
- **새 릴리스 빌드**. [현재 스크립트](../scripts/android.mjs)는 assembleDebug를 실행한다. 운영 수치로 웹 빌드·Capacitor 동기화 후 versionCode를 올려 [서명](https://developer.android.com/studio/publish/app-signing)한 [Android App Bundle](https://developer.android.com/guide/app-bundle)을 만든다. Play App Signing을 설정하고 업로드 키를 별도 백업한다. 앱 버전과 웹 누적 번호는 독립적이다. 최종 manifest의 권한·SDK, [16 KB 페이지 호환성](https://developer.android.com/guide/practices/page-sizes), 10만G·막 선택·개발자 도구 미노출을 확인한다.
- **저장 이전**. 디버그 APK와 Play 설치본의 서명이 다르면 같은 패키지라도 덮어쓰기를 기대할 수 없다. 삭제 전에 기존 설치본에서 내보낼 경로부터 확보한다. [앱 초기화](../src/main.ts)는 앱 WebView의 기존 저장만 [Preferences](../src/platform/native-save.ts)로 이전한다. Vercel 브라우저 저장은 자동으로 넘어오지 않는다. [백업 UI](../src/ui/app.ts)는 개발용으로 제한돼 있다. 테스터 저장은 [시험용 게임물의 이관 제한](#한국-출시와-테스트) 적용 여부부터 확인한 뒤 허용 범위에서만 이관 절차를 검증한다. [manifest](../android/app/src/main/AndroidManifest.xml)의 allowBackup이 켜져 있으므로 [OS 백업](https://developer.android.com/identity/data/autobackup) 범위와 복원 동작도 확인한다.
- **정책·스토어**. 공개 개인정보처리방침 URL과 앱 안의 접근 경로를 제공한다. [사용자 데이터 정책](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en&rd=1)과 [데이터 보안 양식](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en)은 광고가 없어도 확인한다. 지원 연락처, 아이콘·스크린샷·소개, 등급, [광고 포함 여부](https://support.google.com/googleplay/android-developer/answer/9859455?hl=en)를 실제 출시본과 일치시킨다.
- **검증**. 내부 테스트에서 신규 설치 → 플레이·강화·막 저장 → 다음 서명 빌드 업데이트 → 골드·강화·기록·이어하기를 비교한다. 저사양 폰의 3막 장시간 전투, 오프라인 시작, 홈·잠금·뒤로가기, 노치·태블릿, 발열·무응답도 확인한다. [2023년 11월 13일 이후 생성한 개인 계정](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)은 최소 12명이 연속 14일간 참여 상태를 유지하는 비공개 테스트 후 프로덕션 액세스를 신청한다. 기존 웹 테스트와 별개다.

## 첫 보상형 광고 제안

**원정 결과에서 한 번만 선택**. 기본 골드는 먼저 전액 지급한다. 예를 들어 400G를 벌었다면 ‘광고 보고 80G 더 받기’와 ‘그냥 마치기’를 함께 둔다. 원정 골드 20% 내림·최대 100G는 시험값이며 0G·연습 원정에는 숨긴다. 강화 속도와 초반 반복 포기 유인을 측정한 뒤 확정한다. 부활·추가 뽑기는 보스 난이도와 기존 상점 가치를 바꾸므로 보류한다.

1. **연동**. AdMob 앱과 보상형 광고 단위를 만들고 Play에 등록할 개발자 사이트 루트에 [app-ads.txt](https://support.google.com/admob/answer/9363762?hl=en)를 게시해 [앱 인증과 준비 상태](https://support.google.com/admob/answer/14538460?hl=en)를 확인한다. Android에 [Google Mobile Ads SDK](https://developers.google.com/admob/android/next-gen/quick-start)를 넣고 Capacitor 플러그인으로 준비·표시·결과만 연결한다. SDK 최소 API 24·컴파일 35 이상은 현 설정과 맞는다. 웹에는 실광고를 띄우지 않는다.
2. **개인정보**. 광고를 미리 불러오는 단계부터 데이터가 전송될 수 있다. [UMP](https://developers.google.com/admob/android/privacy)로 실행마다 상태를 갱신하고 필요한 동의·설정 변경 경로를 제공한다. 요청 가능 여부 확인 후 광고를 요청한다. [SDK 공개 항목](https://developers.google.com/admob/android/next-gen/privacy/play-data-disclosure)과 실제 설정을 대조해 IP 기반 대략적 위치·상호작용·진단·기기 식별자 및 [광고 ID](https://support.google.com/googleplay/android-developer/answer/6048248/advertising-id?hl=en-GB)를 검토한다. 한국 [개인정보보호법 제28조의8](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1034516307)상 국외이전 해당 여부·근거와 [유럽권 동의 정책](https://support.google.com/admob/answer/13554116?hl=en-GB)을 대상국별로 확인한다.
3. **지급**. [보상 정책](https://support.google.com/admob/answer/7313578?hl=en)에 맞춰 조건과 보상을 먼저 표시하고 본인만 쓰는 양도·환금 불가 골드로 한정한다. [결과 화면](../src/ui/app.ts)에서 [기본 정산](../src/game/save.ts)을 재호출하지 않는다. 광고를 닫거나 앱으로 복귀했다는 이벤트로 지급하지 않고 [보상 획득 이벤트](https://developers.google.com/admob/android/next-gen/rewarded)를 사용한다. 원정 ID와 보상 종류로 중복을 막고 보너스·수령 기록을 같은 저장에 반영한다. [비동기 저장](../src/platform/native-save.ts) 성공 전 종료, 늦게 도착한 콜백에 대비해 미처리 보상 복구를 설계한다.
4. **실패와 검증**. 네트워크 단절·광고 없음·동의 거부 시에도 기본 게임과 결과 종료는 가능해야 한다. 테스트 광고로 정상 완료·중도 닫기·연타·중복 콜백·홈/복귀·강제 종료·저장 실패를 시험한다. [앱 수명 주기](../src/platform/native.ts)와 광고 닫힘 순서가 달라도 BGM이 겹치거나 원정 기록이 늘지 않아야 한다. 로컬만으로는 저장 변조나 재설치 후 중복 지급을 완전히 막기 어렵다. 경제적 가치가 커지면 [서버 검증](https://developers.google.com/admob/android/ssv)과 거래 ID별 지급 기록을 도입한다.

## 최초 검토 범위 · 2026-12-23

Vite의 `build.write=false`로 현재 소스를 메모리 빌드했다. 별도 출력 PNG 28개·MP3 1개와 public 파일을 로컬 dist와 바이트 비교했고 dist JS에 지역 보스 PNG 15개가 내장된 것을 확인했다. 보관된 2026-11-18 debug APK의 ZIP 목록에는 현재 BGM 폴더와 크레딧이 없다. 최신 AAB 생성·실기기 테스트, 원 배포 ZIP과 각 파생 이미지의 전수 대조, 음원 샘플별 권리 확인, 상표 등록원부 조회, 사업자·콘솔 심사 및 실광고 연동은 하지 않았다.

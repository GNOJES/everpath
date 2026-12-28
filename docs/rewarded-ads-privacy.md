# 보상형 광고 도입 전 개인정보 점검

2026-12-24 · 한국 Android 출시 준비용 내부 문서. 현재 광고·동의 SDK는 없다. 향후 Google AdMob의 Android GMA Next-Gen SDK와 UMP를 직접 연결하는 경우를 가정했다. 미디에이션, 외부 분석, 광고 보상 서버는 범위에서 제외했다. [광고 없는 앱의 방침 초안](privacy-policy.ko.md)과 구분한다.

## 현재 확인한 범위

| 경로 | 처리 내용 | 확인할 사항 |
| --- | --- | --- |
| Android 앱 | [부팅](../src/main.ts) 시 기존 WebView 저장을 확인하고 [Preferences](../src/platform/native-save.ts)에 저장한다. [게임 저장](../src/game/save.ts)의 키는 `everpath.save.v1`이다. | [매니페스트](../android/app/src/main/AndroidManifest.xml)는 인터넷 권한과 자동 백업을 허용한다. [Android 자동 백업](https://developer.android.com/identity/data/autobackup)은 SharedPreferences를 포함할 수 있다. 기기 간 이전·클라우드 복원과 삭제 후 복원을 실기기로 확인한다. |
| 일반 배포판 | [게임 화면](../src/ui/app.ts)의 진단·백업 메뉴는 개발 환경의 `?devtools`에서 노출된다. [진단 도구](../src/diagnostics/monitor.ts)는 해당 기능이 비활성화된 경우 초기화를 건너뛴다. | 개발 도구를 다시 제공하면 기기·OS, 터치·성능, 오류, 메모와 파일 내보내기·공유 경로를 재검토한다. 과거에 사용자가 내보낸 파일은 삭제 대상에서 구분한다. |
| 웹 운영·테스트판 | 브라우저의 주소별 localStorage에 게임을 저장한다. 웹 파일을 제공하는 Vercel은 IP, 요청 경로·시각 등 접속 정보를 처리할 수 있다. | 사이트 데이터 삭제 방법을 알리고 [방화벽 로그](https://vercel.com/docs/vercel-firewall/firewall-observability)와 [런타임 로그](https://vercel.com/docs/logs/runtime)의 실제 설정·보존 기간, 수탁·국외이전을 확인한다. 공개 방침 페이지 호스팅도 확인한다. Android 방침을 웹 전체에 그대로 사용하지 않는다. |

로컬 웹 빌드 20261224-113에서 320×568 Chrome으로 타이틀·설정·크레딧·원정 시작·일시정지를 확인했다. 관찰한 요청 23건은 모두 동일 출처 GET이고 저장 키는 게임 저장 1개였다. 이 범위의 결과로 실제 호스팅 로그나 Android 네이티브 통신을 확정할 수 없다.

## SDK 도입 시 달라지는 정보

다음은 [Google 공식 공개표](https://developers.google.com/admob/android/next-gen/privacy/play-data-disclosure)의 검토 시점 버전 25.6.0 기준이다. Google은 광고, 분석, 부정행위 방지를 목적으로 다음 범주의 자동 수집·공유와 전송 중 TLS 사용을 설명한다. 실제 채택 버전의 문서·권한·설정·통신을 기준으로 Play 답변을 결정한다.

| 데이터와 발생 조건 | Play 데이터 보안 검토 후보 | 권장 방침 |
| --- | --- | --- |
| IP 주소로 추정한 대략적 위치. 위치 권한이 있으면 Android의 대략적 위치 정보도 대상이 될 수 있다. | 위치 → 대략적인 위치 | 위치 권한을 추가하지 않고 [SDK 위치 수집 설정](https://developers.google.com/admob/android/next-gen/targeting)도 끈다. IP 기반 추정은 별도로 남는다. |
| 앱 실행, 탭, 동영상 시청 등 상호작용 | 앱 활동 → 앱 상호작용 등 | 광고와 무관한 플레이 이벤트, 영웅·스킬·진행도·보유 골드 등을 개발자가 추가 전송하지 않는다. |
| 비정상 종료, 실행 시간, 멈춤, 전력 사용 등 | 앱 정보 및 성능 → 비정상 종료 로그, 진단 및 해당 성능 데이터 | 자체 로그·스크린샷·사용자 메모를 붙이지 않는다. 자체 진단 기능과 SDK의 자동 수집을 구분한다. |
| Android 광고 ID, 앱 세트 ID, 해당하면 기기 로그인 계정 관련 기타 식별자 | 기기 또는 기타 ID 및 실제 계정 관련 필드 | 광고 ID 없이 시작할 수 있는지 검토한다. [AD_ID 선언](https://support.google.com/googleplay/android-developer/answer/6048248?hl=en)과 최종 병합 권한을 대조한다. 광고 ID를 꺼도 다른 식별자가 남을 수 있다. |
| UMP가 동의 메시지 적용 여부를 확인하고 선택 상태를 저장·갱신하는 과정 | 동의 상태·지역 판정 요청·식별자별 실제 전송 여부 확인 | 첫 광고 전에도 통신 가능하다. UMP를 광고 SDK와 분리해 요청 시점과 로컬 저장값을 확인하고 원문 동의 문자열을 자체 로그로 남기지 않는다. |
| 향후 보상 지급 | 기기 안에서만 처리하면 외부 전송 항목에서 구분 | 우선 게임 내부 원정 ID와 지급 여부만 로컬 관리한다. 서버 검증 도입 시 거래 ID·시각·보상·사용자 식별값·서버 로그·보유기간을 별도로 설계한다. |

기기 내부에서만 처리되는 정보는 [Play 데이터 보안 안내](https://support.google.com/googleplay/android-developer/answer/10787469?hl=ko)의 수집 신고 범위에서 구분한다. SDK 공개표를 그대로 체크하지 않는다. 항목별로 기기 밖 전송, 제3자 공유 및 예외, 목적, 필수·선택, 일시 처리, 암호화, 삭제 방법을 확인한다. 광고 시청을 선택할 수 있어도 실행 시 자동 수집되는 항목이 모두 선택 사항이 되는 것은 아니다.

## 권장 설계와 검증 순서

1. **기본 원정과 광고 분리**. 원정 보상을 먼저 확정하고 결과 화면에서 추가 보상 내용·조건을 알린다. 광고 거부·오류·오프라인에서도 기본 보상, 다음 원정, 설정을 그대로 이용할 수 있게 한다. 광고 보기 버튼은 개인정보 동의를 대신할 수 없다.
2. **시점 관리**. 첫 실행부터 광고를 미리 불러오지 않는 방향을 권장한다. 연령·지역과 필요한 법적 근거를 먼저 검토한다. [UMP](https://developers.google.com/admob/android/next-gen/privacy)의 동의 정보는 실행마다 갱신하고 필요한 양식과 설정 재진입 경로를 제공한다. 한국의 동의·국외이전 요건도 별도로 확인한다. [광고 SDK 초기화](https://developers.google.com/admob/android/next-gen/quick-start)만으로도 미리 로드될 수 있어 필수 동의·제한 설정과 요청 가능 상태를 먼저 확인한다. `canRequestAds()`는 맞춤 광고 동의 자체를 뜻하지 않는다. 상태가 불명확하면 광고 요청을 보류한다.
3. **최소 수집**. 초기에는 미디에이션과 개인별 타기팅을 제외하는 안을 권장한다. [비맞춤 광고](https://support.google.com/admob/answer/7676680?hl=en)도 빈도 제한과 집계 등에 식별자를 이용할 수 있다. EEA·영국·스위스에 배포하면 [인증 CMP 요건](https://support.google.com/admob/answer/13554116?hl=en)을 확인한다. 설정에서 동의를 다시 선택하거나 철회한 후 요청·캐시가 이전 상태로 동작하지 않는지 시험한다.
4. **연령과 지역**. 한국에서 만 14세 미만의 정보를 동의에 근거해 처리할 때 [법정대리인 동의 확인](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1033215047)이 필요하다. [Play 가족 정책](https://support.google.com/googleplay/android-developer/answer/9893335?hl=ko)은 별도로 적용한다. 아동을 포함하는 경우 연령 미확인 이용자까지 고려해 허용된 광고 SDK·버전, 식별자 제한, 광고 소재를 확인한다. 결정 전 해당 집단의 광고 제공을 보류한다.
5. **문서와 계약**. Google 등 수신자의 실제 법인과 연락처, 제공·위탁 구분, 처리 항목·목적·보유기간, 이전 국가·시점·방법, 이전 근거, 거부 절차·영향을 확정한다. 한국 [개인정보 보호법 제28조의8](https://www.law.go.kr/LSW/lsLinkCommonInfo.do?chrClsCd=010202&lsJoLnkSeq=1029334743)과 [제30조](https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=1027191265)에 비춰 실제 필요한 고지와 동의를 구분한다. 계약 미확인 상태에서 이전 국가나 보존일을 임의로 기입하지 않는다.
6. **출시 후보 검증**. 병합 매니페스트·릴리스 의존성·라이선스를 다시 확인한다. 테스트 광고만 사용해 신규 설치, 광고 미선택, 거부, 허용, 철회, 중도 종료, 완료·중복 콜백, 통신 실패를 검증한다. 단계별 수신 도메인·정보 범주·보상 횟수를 대조하고 개인 식별값은 증빙에서 제거한다.
7. **게시 전 일치 확인**. [Play 사용자 데이터 정책](https://support.google.com/googleplay/android-developer/answer/10144311?hl=ko)에 따라 광고 없는 버전도 개발자명·문의처·처리·파기·보호 방법을 확정한다. 로그인과 지역 제한이 없고 방문자가 편집할 수 없는 공개 HTML로 게시한다. PDF는 사용하지 않는다. Play Console 방침 URL과 앱 내 링크 또는 본문을 제공하고 광고 포함 여부·광고 ID·데이터 보안·대상 연령을 최종 동작과 맞춘다. 광고 버전 전환 전에 광고 없는 방침을 개정한다.

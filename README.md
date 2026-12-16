# Roomit 프론트엔드

룸잇 시안 9장을 React와 Vite로 구현했다. 기본 실행은 데모 모드이며, 홈에서 바로 스터디룸을 검색하고 1시간 단위로 예약할 수 있다. 예약 화면에서 시작 시각과 종료 시각을 차례로 누르면 사이의 시간도 자동으로 선택된다. 결제 버튼은 요구사항 정의서에 맞춰 토스페이 한 가지를 표시한다.

## 실행 방법

```bash
npm ci
npm run dev
```

터미널에 표시된 로컬 주소를 연다. 데모에서는 서버, 로그인, 결제 키 없이 전체 화면을 체험할 수 있다. 데모 결제와 취소는 브라우저의 로컬 데이터만 바꾸며, 쿠키나 결제 수단을 입력할 필요가 없다.

```bash
npm run lint
npm run build
```

## 화면과 주소

| 화면 | 주소 | 동작 |
| --- | --- | --- |
| 홈 | `/` | 검색창과 스터디룸 사진 카드 |
| 지도 검색 | `/search/map` | 지점 검색, 위치 마커 선택, 지도 확대·축소 |
| 목록 보기 | `/search/list` | 지역·인원·예약 가능 필터, 정렬·페이지 이동 |
| 공간 상세·예약 | `/branches/:id` | 갤러리, 공간·날짜·인원·시간 선택 |
| 결제하기 | `/payments/checkout?reservationId=…` | 예약 정보, 남은 시간, 토스페이 버튼 |
| 예약 완료 | `/payments/:id/complete` | 결제 결과와 예약 요약 |
| 예약 내역 | `/mypage/reservations` | 이용 예정 및 지난 예약 |
| 예약 상세 | `/mypage/reservations/:id` | 예약 정보와 관련 결제 링크 |
| 결제 상세 | `/mypage/payments/:id` | 주문번호, 금액, 데모 결제 취소 |

`/mypage/payments`에서 결제 목록을 볼 수 있다. 토스페이 인증 후에는 `/payments/success` 또는 `/payments/fail`을 거친다. `/signup`에는 이메일 인증과 회원가입 폼이 있고, API 모드의 `/login`에서는 이메일과 비밀번호로 로그인할 수 있다.

## 폴더 구조

```text
roomit-frontend/
├── public/
│   └── images/                홈 배너, 검색 카드, 상세 갤러리에 쓰는 시안 속 공간 사진
├── src/
│   ├── main.jsx               React가 시작되는 곳
│   ├── App.jsx                URL을 읽고 해당 페이지를 선택
│   ├── index.css              공통 색상, 레이아웃, 화면별 스타일, 모바일 규칙
│   ├── pages/
│   │   ├── HomePage.jsx        홈과 인기 지점
│   │   ├── SearchPage.jsx      검색 결과, 필터, 정렬, 지도·목록 전환
│   │   ├── BranchPage.jsx      지점 상세, 사진 갤러리, 예약 폼 배치
│   │   ├── PaymentPages.jsx    결제, 토스페이 복귀, 완료
│   │   ├── MyPage.jsx          예약·결제 목록과 상세, 데모 취소
│   │   └── AuthPage.jsx        이메일 인증, 회원가입, 로그인
│   ├── components/
│   │   ├── Layout.jsx          헤더, 메뉴, 푸터
│   │   ├── SearchHero.jsx      홈과 검색 화면에서 공유하는 검색창
│   │   ├── BranchCard.jsx      지점 사진과 기본 정보
│   │   ├── KakaoBranchMap.jsx  카카오맵과 선택한 시설 표시
│   │   ├── BookingPanel.jsx    시작·종료 시각과 1시간 단위 범위 선택, 예약 요청
│   │   ├── ReservationSummary.jsx  결제와 내역 화면에서 공유하는 예약 요약
│   │   └── ui.jsx              내부 링크, 아이콘, 상태 표시, 빈 화면
│   ├── data/
│   │   ├── catalog.js          데모 지점과 공간 정보, 지점 API의 응답 변환
│   │   ├── useBranches.js      페이지에 지점 목록 또는 상세를 제공하는 훅
│   │   └── useExternalPlaces.js 외부 시설을 검색하고 등록 지점과 병합
│   ├── api/
│   │   ├── roomit.js           서버 요청과 ApiResponse 처리
│   │   ├── paymentFlow.js      결제 준비, 승인·실패 기록, 중복 호출 방지
│   │   ├── toss.js             토스페이 SDK 로드와 결제창 호출
│   │   └── kakaoMaps.js        카카오맵 SDK와 장소 검색
│   └── lib/
│       ├── booking.js          1시간 단위 예약 가능 시간과 기존 예약의 겹침 검사
│       ├── navigation.js       브라우저 URL, 뒤로 가기, 페이지 이동
│       ├── sessionData.js      데모 예약 및 현재 탭의 API 결제 상태 저장
│       └── format.js           한국 시간대, 슬롯, 가격, 상태 문구
├── .env.example               실행 모드와 테스트 환경변수 예시
├── eslint.config.js           코드 검사 설정
├── index.html                 Vite가 전달하는 HTML 진입점
├── package.json               React와 Vite 의존성, 실행 명령
└── vite.config.js             개발 중 /api 요청을 Spring의 8080 포트로 전달
```

코드를 처음 읽을 때는 `main.jsx → App.jsx → pages → components` 순서로 보면 된다. 예약 버튼부터 보고 싶다면 `BookingPanel.jsx`에서 폼 이벤트를 찾고, `roomit.js`에서 요청 주소와 바디를 확인한다. 예약이 만들어지면 `PaymentPages.jsx`가 주문서를 그린다. `paymentFlow.js`는 결제 상태를 갱신하고, `toss.js`는 결제창을 연다.

## Spring 개발 서버 연동

1. Spring 서버를 `localhost:8080`에서 실행한다.
2. `.env.example`을 복사해 `.env.local`을 만들고 `VITE_ROOMIT_MODE=api`를 넣는다.
3. 지점 조회, 회원가입, 로그인을 테스트한다. 예약·결제도 검증하려면 사용할 테스트 지점·공간 ID와 API 개별 연동용 토스페이먼츠 테스트 클라이언트 키(`test_ck_…`)를 넣고 Vite를 재시작한다.

API 모드는 지점 목록·상세 조회, 회원가입용 이메일 발송·확인, 회원가입, 로그인, 예약 생성, 결제 준비·승인·실패 기록에 현재 컨트롤러 계약을 사용한다. Spring 예약 컨트롤러는 개발용 회원 ID 1을 사용하고, 개별 공간 조회 대신 설정한 테스트 공간 ID를 전달한다. 결제 금액은 서버가 돌려준 값을 표시한다.

관리자(`ADMIN`)로 로그인하면 상단 메뉴에 지점 등록이 표시된다. `/branches/new`에서 지점 이름, 주소, 위도, 경도를 입력해 등록할 수 있다. 지점 등록과 운영시간 변경은 Spring에서 현재 활성 상태인 관리자 계정만 허용한다.

현재 Spring 결제 승인은 결제 상태를 갱신한다. 예약 확정을 확인할 응답은 아직 없으므로 API 모드 완료 화면에는 결제 승인까지만 표시한다. 마이페이지는 현재 탭에서 진행한 예약과 결제 기록을 보여준다. 서버가 공간·슬롯 조회, 예약·결제 내역 및 취소 API를 제공하면 해당 화면에 연결할 수 있다.

카카오맵과 외부 시설 검색을 사용하려면 아래와 같이 설정한다.

1. 카카오디벨로퍼스에서 앱을 생성하고 앱 관리의 **카카오맵 → 사용 설정**에서 상태를 **ON**으로 설정한다. [카카오맵 사용 방법](https://developers.kakao.com/docs/ko/kakaomap/common)
2. **앱 → 플랫폼 키 → JavaScript 키**의 **JavaScript SDK 도메인**에 실제 접속 주소를 등록한다. 로컬 개발은 기본적으로 `http://localhost:5173`을 사용한다. 배포 시 배포 주소도 등록한다. [카카오 지도 Web API 가이드](https://apis.map.kakao.com/web/guide/)
3. `.env.local`에 `VITE_KAKAO_MAPS_KEY=발급받은_JavaScript_키`를 설정한 후 Vite 개발 서버를 재시작한다.

지도를 이동하거나 확대·축소하면 현재 보이는 영역을 기준으로 검색 결과가 갱신된다. 검색어가 비어 있으면 회의실 대여, 공유오피스, 컨퍼런스룸, 스터디룸, 세미나실 대관, 공간대여를 검색하고 중복 장소를 합친다. 검색어를 입력하면 해당 키워드를 검색한다. 지도와 카카오맵 장소 검색은 별도로 실행되며, Spring에 연결되면 실제 등록 지점이 추가로 표시된다. 데모 지점은 데모 목록 보기에서 확인할 수 있다.

토스페이 자체창은 SDK의 Redirect 방식으로 연결했다. [토스페이먼츠 자체창 연동 가이드](https://docs.tosspayments.com/guides/v2/payment-window/integration-direct)

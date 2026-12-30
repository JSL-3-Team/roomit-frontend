# Roomit 프론트엔드

룸잇의 React 프론트엔드다. 대여 공간을 검색하고, 등록 지점의 공간을 1시간 단위로 예약한 뒤 토스페이먼츠로 결제할 수 있다.

## 실행 방법

```bash
npm ci
npm run dev
```

터미널에 표시된 로컬 주소를 연다. 지점 조회, 로그인, 예약·결제에는 Spring 서버가 필요하다.

헤더에서 한국어, 일본어, 영어를 선택할 수 있다. 선택은 브라우저에 저장된다. 지점 이름과 주소, 카카오맵 지도 데이터는 원본으로 표시한다.

```bash
npm run lint
npm run build
```

## 화면과 주소

| 화면 | 주소 | 동작 |
| --- | --- | --- |
| 홈 | `/` | 검색창과 등록 지점 카드 |
| 공간 검색 | `/search/map` | 지도와 결과 목록, 키워드·지역 검색, 위치 마커 선택, 등록 지점·외부 시설 안내 |
| 공간 상세·예약 | `/branches/:id` | 갤러리, 공간·날짜·인원·시간 선택 |
| 결제하기 | `/payments/checkout?reservationId=…` | 예약 정보, 남은 시간, 결제수단 선택 |
| 예약 완료 | `/payments/:id/complete` | 결제 결과와 예약 요약 |
| 지점 관리 | `/admin/branches`, `/branches/new`, `/branches/:id/edit` | 지점 검색·상태 필터, 기본 정보, 예약·요청 사항, 사진, 공간·요금, 운영시간, 휴무일 |
| 마이페이지 | `/mypage/profile`, `/mypage/reservations`, `/mypage/payments`, `/mypage/reviews` | 회원 정보, 예약·결제 내역, 예약 취소와 환불, 내가 쓴 리뷰 수정·삭제 |

토스페이 인증 후에는 `/payments/success` 또는 `/payments/fail`을 거친다. `/signup`에서 이메일 인증과 회원가입을 진행하고, `/login`에서 로그인한다. 비밀번호를 잊으면 `/password-reset`에서 임시 비밀번호를 메일로 받는다.

## 폴더 구조

```text
roomit-frontend/
├── public/
│   └── images/                홈과 검색 배너 이미지
├── src/
│   ├── main.jsx               React가 시작되는 곳
│   ├── App.jsx                URL을 읽고 해당 페이지를 선택
│   ├── index.css              공통 색상, 레이아웃, 화면별 스타일, 모바일 규칙
│   ├── pages/
│   │   ├── HomePage.jsx        홈과 인기 지점
│   │   ├── SearchPage.jsx      지도와 검색 결과 목록
│   │   ├── BranchPage.jsx      지점 상세, 사진 갤러리, 예약 폼 배치
│   │   ├── PaymentPages.jsx    결제, 토스페이 복귀, 완료
│   │   ├── MyPage.jsx          내 정보, 예약 내역, 결제 내역, 내 리뷰 메뉴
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
│       ├── sessionData.js      토스페이 결제 복귀에 필요한 현재 탭의 서버 응답
│       └── format.js           한국 시간대, 슬롯, 가격, 상태 문구
├── .env.example               지도와 결제 연동용 환경변수 예시
├── eslint.config.js           코드 검사 설정
├── index.html                 Vite가 전달하는 HTML 진입점
├── package.json               React와 Vite 의존성, 실행 명령
└── vite.config.js             개발 중 /api 요청을 Spring의 8080 포트로 전달
```

코드를 처음 읽을 때는 `main.jsx → App.jsx → pages → components` 순서로 보면 된다. 예약 버튼부터 보고 싶다면 `BookingPanel.jsx`에서 폼 이벤트를 찾고, `roomit.js`에서 요청 주소와 바디를 확인한다. 예약이 만들어지면 `PaymentPages.jsx`가 주문서를 그린다. `paymentFlow.js`는 결제 상태를 갱신하고, `toss.js`는 결제창을 연다.

## Spring 개발 서버 연동

1. Spring 서버를 `localhost:8080`에서 실행한다.
2. `.env.example`을 참고해 지도와 결제에 필요한 키를 `.env.local`에 설정한다.
3. 지점 조회, 회원가입, 로그인을 테스트한다. 예약·결제를 검증하려면 관리자 계정으로 지점과 공간을 등록하고 API 개별 연동용 토스페이먼츠 테스트 클라이언트 키를 넣은 후 Vite를 재시작한다.

지점 상세 화면은 Spring에서 등록된 공간, 수용 인원, 요금을 조회한다. 사용자가 날짜를 선택하면 서버가 제공한 지점 운영시간과 이미 예약된 시간을 반영한다. 예약 요청에는 로그인한 회원의 토큰을 사용하며, 최종 금액과 예약 상태는 서버 응답을 따른다.

새 지점은 운영할 사람이 직접 등록하는 것이 기본이다. 마이페이지에서 지점 관리자를 신청하고 승인받은 뒤 다시 로그인해 지점 등록을 신청하면 본인이 담당자가 된다. 이 지점은 승인 대기(`PENDING`) 상태로 만들어져 손님에게 보이지 않고, 전체 관리자가 **관리자 → 지점 등록 신청**(`/manager?tab=branches`)이나 지점 관리 화면에서 **지점 승인**을 누르면 운영 중으로 바뀐다. 지점 관리자는 여러 지점을 맡을 수 있고, 등록한 뒤 이름과 주소는 전체 관리자만 바꿀 수 있다. 전체 관리자(`ADMIN`)는 담당자 없이도 지점을 등록할 수 있으며, 담당자는 지점 수정 화면에서 지정한다. 신청은 새 지점을 열 회원만 받으므로 신청할 때 기존 지점을 고르지 않는다.

관리자로 로그인하면 상단의 **지점 관리**(`/admin/branches`)에서 지점을 등록하거나 수정할 수 있다. **주소 찾기**는 카카오맵에서 도로명·지번 또는 건물·장소명으로 검색한다. React는 지점 등록(`POST /api/branches`)과 수정(`PUT /api/branches/{id}`)에 선택한 `address`, `latitude`, `longitude`와 입력한 `addressDetail`을 보낸다. 상세주소는 최대 100자이며, 비우면 `null`을 보낸다. Spring은 받은 주소와 좌표를 검증하고 저장하며, 상세주소를 저장·표시하려면 응답에 `addressDetail`을 포함해야 한다. [카카오맵 주소 검색](https://apis.map.kakao.com/web/documentation/#services_Geocoder_addressSearch)

지점 수정 화면에서 운영 상태, 요일별 운영시간, 예약 공간의 이름·최대 인원·시간당 요금·예약 상태를 관리한다. 공간을 예약 중단으로 바꾸면 새 예약을 받지 않는다. Spring은 활성 관리자 계정의 변경 요청만 허용한다.

토스페이 복귀 화면은 주문의 결제 상태와 서버의 예약 확정 상태를 확인한다. 마이페이지는 로그인한 회원의 내역을 Spring에서 조회한다. 예약과 결제를 함께 테스트하려면 `/api/user/reservations`와 `/api/user/payments`가 모두 제공되는 백엔드를 실행한다. 회원정보 수정과 탈퇴는 `/api/user/member/profile`을 사용하는 백엔드에서 표시된다.

카카오맵과 외부 시설 검색을 사용하려면 아래와 같이 설정한다.

1. 카카오디벨로퍼스에서 앱을 생성하고 앱 관리의 **카카오맵 → 사용 설정**에서 상태를 **ON**으로 설정한다. [카카오맵 사용 방법](https://developers.kakao.com/docs/ko/kakaomap/common)
2. **앱 → 플랫폼 키 → JavaScript 키**의 **JavaScript SDK 도메인**에 실제 접속 주소를 등록한다. 로컬 개발은 기본적으로 `http://localhost:5173`을 사용한다. 배포 시 배포 주소도 등록한다. [카카오 지도 Web API 가이드](https://apis.map.kakao.com/web/guide/)
3. `.env.local`에 `VITE_KAKAO_MAPS_KEY=발급받은_JavaScript_키`를 설정한 후 Vite 개발 서버를 재시작한다.

**지역 선택**에서 시·도와 시·군·구를 고르거나 **내 주변**으로 현재 위치 기준 결과를 볼 수 있다. 내 주변을 고르면 브라우저가 위치 권한을 요청한다. 지역을 고르지 않으면 위치 권한이 이미 있을 때만 현재 위치를 쓰고, 그 밖에는 서울을 기준으로 검색한다. `대전 유성구 회의실`처럼 지역과 공간 유형을 함께 입력해도 된다. 지도를 이동하거나 확대·축소한 뒤 **이 지역에서 다시 검색**을 누르면 현재 보이는 영역을 기준으로 결과가 갱신된다.

검색어가 비어 있으면 회의실 대여, 공유오피스, 컨퍼런스룸, 스터디룸, 세미나실 대관, 공간대여를 검색하고 중복 장소를 합친다. 검색어를 입력하면 해당 키워드를 검색한다. 등록 지점은 Spring에서, 외부 시설은 카카오맵에서 조회한다.

결제창은 토스페이먼츠 API 개별 연동 키와 SDK의 리다이렉트 방식을 사용한다. 국내 카드·간편결제 통합창, 토스페이 바로가기, 해외 카드(원화), 실시간 계좌이체, 휴대폰 소액결제, 문화·도서문화·게임문화상품권을 연결하며 가상계좌는 선택지에서 제외한다. 실제 이용 가능한 수단은 상점 계약과 사용 설정에 따른다. [토스페이먼츠 결제창 SDK](https://docs.tosspayments.com/sdk/v2/js/payment)

# 서울 크리스마스 혼잡도 지도

**[공개 지도 열기](https://haedoang.github.io/seoul-christmas-map/)**

이 지도는 **Astra 6.3**으로 만들었습니다.

광화문 / 덕수궁, 명동 관광특구, 홍대 관광특구, 강남역, 잠실 관광특구, 여의도, 성수카페거리, 이태원 관광특구, 용리단길 등 9개 지역에서 총 38개 관측 구역의 혼잡도와 추정 인구를 비교한다. 지도 핀이나 목록에서 장소를 선택하면 상세 지도가 열린다. 전체 보기로 돌아가면 마지막으로 선택한 장소의 카드가 유지된다. 핀은 구역의 대표 위치이며 행사장 출입구, 행사장 내부 인원이나 대기열을 나타내지 않는다.

## 로컬 실행

Node.js 22.14 이상과 npm을 사용한다. 아래 명령으로 빈 설정 파일을 준비하고 실행 전에 편집기에서 SEOUL_API_KEY에 키를 입력한다.

```sh
npm ci
cp -n .env.example .env
npm start
```

[38개 구역 지도](http://127.0.0.1:3000/christmas.html)를 연다. [기존 9곳 화면](http://127.0.0.1:3000/)도 사용할 수 있다. 설정을 바꾸면 서버를 재시작한다. 키가 없으면 조회 불가로 표시된다. 테스트 응답은 USE_FIXTURE=true로 명시적으로 켜며 핀과 카드에 샘플 데이터로 표시된다. 날짜가 고정되어 갱신 지연도 표시될 수 있다.

## 정적 사이트와 GitHub Actions

`npm run build:pages`로 38곳을 조회하고 dist/site에 지도와 crowd.json을 생성한다. `python3 -m http.server 8080 --bind 127.0.0.1 --directory dist/site`로 [정적 지도](http://127.0.0.1:8080/)를 확인한다. 공개 지도는 5분마다 배포된 JSON을 다시 읽고 선택한 구역과 지도 위치를 유지한다. 마지막 업데이트는 전체 화면에서는 가장 최근에 성공한 구역의 조회 시각, 상세 카드에서는 해당 구역의 마지막 성공 시각이다. 지도 배경은 인터넷 연결이 필요하다.

- 저장소 Actions Secret SEOUL_API_KEY에 정식 키를 설정한다. 선택 변수 STALE_MINUTES의 기본값은 45다.
- main 푸시 또는 Actions의 Seoul crowd map에서 Run workflow를 실행하면 테스트 후 빌드한다. 기본값에서는 seoul-map 아티팩트를 하루 보관한다. 다운로드해 압축을 푼 폴더에서 HTTP 서버를 실행하면 된다.
- 직전 성공 실행의 snapshot 아티팩트(7일 보관)에서 구역명으로 이전 관측값을 찾는다. 실패한 구역의 원래 관측 시각과 마지막 성공 시각을 유지한다. 이전 값이 없으면 조회 불가로 표시한다.
- 저장소 변수 ENABLE_SCHEDULE을 true로 두면 매시 3분부터 10분 간격으로 실행한다. 예약이 지연되거나 누락될 수 있다. 정기 실행만 하루 최대 144회, 38곳 기준 5,472건을 요청한다. 비공개 저장소에서는 Actions 사용량을 확인한다.
- 사이트를 공개할 때만 Settings → Pages에서 GitHub Actions를 선택하고 ENABLE_PAGES를 true로 설정한다. 개인 비공개 저장소에는 지원 플랜이 필요하며 사이트는 인터넷에 공개된다. 비공개 저장소 전환만으로 사이트 접근을 제한할 수 없다.

## 검증

- `npm test`로 TypeScript 컴파일 후 네트워크 없이 정상, 캐시, 지연 경계, 대체, 실패와 복구, 오류 응답을 검사한다.
- 서버 실행 중 별도 터미널에서 `npm run test:mobile`을 실행한다. Google Chrome과 외부 지도 연결이 필요하다. 390x844와 360x740에서 지도 로딩, 9개 핀의 겹침 여부, 핀과 목록 선택 시 상세 카드와 핀의 내용 일치를 확인한다. 스크린샷은 /private/tmp/seoul-crowd-390.png와 /private/tmp/seoul-crowd-360.png에 저장한다.
- 2026-12-15 이 Mac에서 공식 샘플 키로 실제 서울시 응답을 확인했다. 10시 20분 KST 관측값은 보통, 42,000~44,000명, 대체 여부 N이었다. 당시 서버 조회는 10시 50분 KST였다.

## 데이터와 시각

[서울시 실시간 인구데이터 OA-21778](https://data.seoul.go.kr/dataList/OA-21778/A/1/datasetView.do)의 citydata_ppltn 서비스를 JSON 형식, 시작 1, 종료 5, 공식 장소명으로 요청한다. SeoulRtd.citydata_ppltn 첫 행의 AREA_NM, AREA_CONGEST_LVL, AREA_PPLTN_MIN/MAX, PPLTN_TIME, REPLACE_YN을 사용한다. 지도는 [MapLibre GL JS](https://maplibre.org/)와 [OpenFreeMap Liberty](https://openfreemap.org/quick_start/)를 사용한다. 지도 데이터는 OpenMapTiles와 [OpenStreetMap 기여자](https://www.openstreetmap.org/copyright)가 제공한다.

GET /api/crowd는 기존 광화문 / 덕수궁 한 곳을, GET /api/crowd?all은 구역별 정규화 결과와 대표 좌표를 배열로 반환한다. 두 요청은 같은 구역의 캐시를 공유한다. observation.observedAt은 서울시 관측 시각, fetchedAt은 마지막 성공 시각, checkedAt은 마지막 조회 시도 완료 시각이다. 화면은 KST로 표시한다. 관측 후 STALE_MINUTES(기본 45분)를 초과하면 갱신 지연, REPLACE_YN이 Y이면 대체 추정치를 함께 표시한다.

서버 프로세스가 구역별로 성공과 실패를 5분간 공유하고 동시 요청을 합친다. 만료 후 첫 요청 때 다시 조회한다. 기존 9곳 화면의 다시 확인 버튼도 이 캐시를 사용한다. 10초 초과, 통신 오류, 필수값 오류 시 이전 값과 원래 관측 시각을 보존하고 조회 실패를 표시한다. 재시작하면 캐시가 사라진다. 이전 값이 없으면 observation은 null이다.

2026-12-15 정식 키로 아홉 구역 모두 11시 05분 KST 관측값을 확인했다. 한 번에 한 장소씩 조회하며 38곳 화면은 대표 9곳을 병렬 조회한 다음 나머지 29곳을 최대 5곳씩 조회한다. 로컬 GET /crowd.json과 GET /api/areas는 같은 캐시를 사용한다. 지도와 목록에서 장소를 바꿀 때는 받은 데이터를 사용한다.

## 다른 Mac에서 이어가기

1. 새 체크아웃에서 의존성을 설치하고 위 절차로 로컬 .env를 준비한다. 기존 키 파일은 복사하거나 커밋하지 않는다.
2. [서울시 공식 답변](https://data.seoul.go.kr/together/notice/inquireView.do?bbsCd=10003&ditcCd=QNA01&seq=1d2186fcde0d53cbbb2814bec743624a)에 따르면 HTTPS를 지원하지 않는다. HTTP 8088 요청 경로에 인증키가 평문으로 전송된다. 이 조건을 확인한 뒤 신뢰하는 환경에서만 정식 키를 사용한다. 키와 요청 URL은 로그나 Git에 남기지 않는다.
3. 서울 열린데이터광장에서 발급받은 키를 로컬 .env의 SEOUL_API_KEY에 입력하고 USE_FIXTURE를 비운 뒤 서버를 시작한다. /api/crowd?all에서 9곳의 fixture가 false이고 observation에 관측 시각이 있는지 확인한다. 두 테스트 명령을 실행한다.

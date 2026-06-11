# motivIST

DGIST, KAIST, GIST, UNIST 등 과학기술특성화대학 공식 홈페이지에서 대학/학과/연구실/교수진/논문 정보를 수집해 지원동기 작성용 지식베이스로 정리하기 위한 프로젝트다.

현재 구현된 1차 MVP는 `backend/`의 Nest.js 기반 크롤러이며, DGIST 인공지능전공 연구실 페이지를 seed로 사용한다. 크롤링 결과는 PostgreSQL에 저장된다.

## 현재 구현 범위

- Nest.js 기반 `CrawlModule`
- DGIST 연구실 정보 extractor
- 원문 HTML, 텍스트, checksum, fetch metadata 저장 구조
- 연구실 추출 타입과 논문/출판 추출 타입 초안
- PostgreSQL 저장소
- 크롤링 실행 단위와 실행 시각 저장
- 수동 실행 CLI
- Jest 테스트

아직 ORM/migration, 교수진 extractor, 논문/출판 extractor는 구현 전이다.

## 요구 환경

- Node.js 22 이상 권장
- npm
- PostgreSQL

기본 DB 접속값:

- host: `localhost`
- port: `5432`
- database: `motivIST`
- user: `postgres`
- password: `postgres`

환경변수 `DATABASE_URL` 또는 `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`로 덮어쓸 수 있다.

## 설치

```bash
cd backend
npm install
```

## DB 초기화

크롤링 전에 PostgreSQL schema를 적용한다. 이 명령은 `backend/database/schema.sql`을 실행하며, 여러 번 실행해도 되도록 구성되어 있다.

```bash
cd backend
npm run db:init
```

DB 연결과 저장 row 수를 확인한다.

```bash
cd backend
npm run db:check
```

## DGIST 크롤링 실행

기본 실행은 robots.txt를 확인하지 않고 DGIST seed 페이지를 수집한다.

```bash
cd backend
npm run crawl:dgist
```

범용 명령 형태:

```bash
cd backend
npm run crawl -- --university=DGIST
```

현재 DGIST seed는 `backend/src/crawl/seeds/crawl-sources.ts`에서 관리한다. URL은 extractor 내부에 하드코딩하지 않는다.

## robots.txt 확인 실행

robots.txt 정책 확인이 필요한 경우에만 다음 명령을 사용한다.

```bash
cd backend
npm run crawl:dgist:respect-robots
```

범용 명령 형태:

```bash
cd backend
npm run crawl -- --university=DGIST --respect-robots
```

현재 기본 정책은 사용자 결정에 따라 robots.txt를 무시한다. 단, `RobotsService`와 `--respect-robots` 옵션은 수동 검증과 향후 정책 전환을 위해 유지한다.

## 실행 결과

`npm run crawl:dgist`는 JSON 요약을 출력한다.

주요 필드:

- `universityCode`: 실행 대상 대학 코드
- `crawlRunId`: DB에 저장된 크롤링 실행 ID
- `respectRobotsTxt`: robots.txt 확인 여부
- `startedAt`: 크롤링 실행 시작 시각
- `completedAt`: 크롤링 실행 완료 시각
- `totalSources`: 실행 대상 seed 개수
- `totalFetchedPages`: fetch 성공 페이지 수
- `totalExtractedLabs`: 추출된 연구실 수
- `skippedSources`: 스킵된 URL과 이유
- `previewLabs`: 추출 결과 일부 미리보기

DGIST seed 페이지 기준으로 현재 연구실 19건 추출과 PostgreSQL 저장을 확인했다.

저장되는 주요 시간 데이터:

- `crawl_runs.started_at`: 크롤링 실행 시작 시각
- `crawl_runs.completed_at`: 크롤링 실행 완료 시각
- `crawled_pages.fetched_at`: 페이지 fetch 시각
- `crawled_pages.parsed_at`: 페이지 parsing 완료 시각
- `extracted_labs.extracted_at`: 연구실 정보 추출 시각

## 테스트와 빌드

```bash
cd backend
npm test
npm run build
```

테스트 범위:

- DGIST extractor fixture 테스트
- FetcherService HTML metadata 추출 및 retry 테스트
- CrawlService fetch to extract 흐름 테스트

## 주요 설계

- 공통 크롤러는 `src/crawl/` 아래에 둔다.
- 대학별 extractor는 `src/crawl/extractors/{university}/` 아래에 분리한다.
- extractor는 HTML 문자열과 source URL을 입력받아 구조화 결과를 반환하도록 순수 함수에 가깝게 작성한다.
- 원문 페이지와 추출 결과 저장은 `CrawlRecordRepository` 인터페이스 뒤에 둔다.
- 현재 Nest 런타임 저장소 구현은 PostgreSQL이며, schema는 `backend/database/schema.sql`에 있다.

## 논문/출판 수집 방향

논문과 출판은 연구실 목록과 별도 흐름으로 수집한다.

1. 교수, 연구진, 연구실, 연구소 페이지를 먼저 찾는다.
2. 각 페이지에서 `Publications`, `논문`, `성과`, `Research`, `Selected Papers` 링크를 확장한다.
3. 제목, 저자, 연도, 학술지/학회, DOI, publication URL을 우선 추출한다.
4. DOI가 있으면 Crossref/OpenAlex/Semantic Scholar 같은 외부 메타데이터는 보강용으로만 사용한다.
5. 중복 제거는 DOI 우선, DOI가 없으면 정규화된 `title + year + firstAuthor` 기준으로 처리한다.
6. 공식 홈페이지 source URL과 원문 HTML은 항상 provenance로 저장한다.

## 문서 갱신 원칙

실행 명령, 기본 실행 정책, 출력 형식, 테스트 방법, 주요 동작 설명이 바뀌면 같은 변경에서 이 README도 반드시 갱신한다.

작업 종료 전에는 `docs/HANDOFF.md`도 함께 갱신한다.

## 참고 문서

- `docs/ARCHITECTURE.md`: 구조와 데이터 모델
- `docs/DECISIONS.md`: 주요 설계 결정
- `docs/ROADMAP.md`: 다음 작업 계획
- `docs/HANDOFF.md`: 작업 인수인계

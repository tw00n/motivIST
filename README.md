# motivIST

## 2026-06-12 Frontend 검토/분석 작업대

대시보드 첫 화면의 `검토/분석 작업대`에서 사람이 확인해야 하는 항목과 LLM 분석이 필요한 항목을 직접 갱신할 수 있다.

사람 확인 큐에서 사용자가 해야 할 일:

- 공식 홈페이지, 교수/연구실/연구소 페이지인지 확인
- 대시보드가 지시한 항목만 확인
- 예: 출판 영역에서 자동 크롤링이 불완전하면 공식 페이지에서 제목, 저자, 연도, venue, DOI, publication URL을 확인
- 확인 결과를 `reviewNotes`에 작성하고 `작성 저장`, `완료 저장`, `확인 불가` 중 하나로 처리
- `sourceCategory`, `collectionAutomation`, `analysisRequirement` 같은 정책값은 사람이 선택하지 않고 읽기 전용 배지로만 본다.

LLM 분석 큐에서 사용자가 해야 할 일:

- 논문/출판이면 제목, 저자, 연도, venue, DOI, 관련 교수/연구실을 구조화
- 연구소/연구분야 설명이면 핵심 키워드, 연구 주체, 지원동기 근거를 추출
- 결과 JSON은 `analysisResult`, 판단 근거와 주의점은 `analysisNotes`에 기록
- 확인 완료 시 `완료 저장`, 실패 또는 원문 부족 시 `실패 저장`으로 처리
- “왜 LLM 분석이 필요한지”를 사용자가 쓰는 입력란은 없다. 작업 지시는 시스템이 생성한 `reason`을 읽기 전용으로 보여준다.

작업대 CRUD API:

```text
GET    /api/workbench/manual-reviews
POST   /api/workbench/manual-reviews
PATCH  /api/workbench/manual-reviews/{id}
DELETE /api/workbench/manual-reviews/{id}

GET    /api/workbench/analysis-jobs
POST   /api/workbench/analysis-jobs
PATCH  /api/workbench/analysis-jobs/{id}
DELETE /api/workbench/analysis-jobs/{id}
```

이번 schema 변경 뒤에는 한 번 실행한다.

```bash
cd backend
npm run db:init
```

Frontend 실행과 검증:

```bash
cd frontend
npm install
npm run dev
npm run typecheck
npm run build
```

DGIST, KAIST, GIST, UNIST 등 과학기술특성화대학 공식 홈페이지에서 대학/학과/연구실/교수진/논문 정보를 수집해 지원동기 작성용 지식베이스로 정리하기 위한 프로젝트다.

현재 구현된 1차 MVP는 `backend/`의 Nest.js 기반 크롤러이며, DGIST 인공지능전공 연구실 페이지와 DGIST 공식 교수 상세 publication 페이지를 seed로 사용한다. 크롤링 결과는 PostgreSQL에 저장된다.

## 현재 구현 범위

- Nest.js 기반 `CrawlModule`
- DGIST 연구실 정보 extractor
- DGIST 공식 교수 상세 페이지 기반 논문/출판 후보 extractor
- 원문 HTML, 텍스트, checksum, fetch metadata 저장 구조
- 연구실 추출 타입과 논문/출판 추출 타입
- PostgreSQL 저장소
- 크롤링 실행 단위와 실행 시각 저장
- 자동 수집/사람 확인/LLM 분석 필요 여부를 구분하는 crawl policy
- 자동 수집 불가 항목을 위한 manual review queue
- LLM 분석 필요 항목을 위한 analysis job queue
- 랩 데이터 중복 방지를 위한 identity key와 upsert 저장
- 논문/출판 데이터 중복 방지를 위한 identity key와 upsert 저장
- Next.js App Router 기반 `frontend/` 데이터 시각화 대시보드
- 수동 실행 CLI
- Jest 테스트

아직 ORM/migration, 전체 교수진 discovery, 실제 LLM 분석 실행기는 구현 전이다.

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
- `totalExtractedPublications`: 추출된 논문/출판 후보 수
- `totalManualReviewItems`: 사람이 확인해야 하는 항목 수
- `totalAnalysisJobs`: LLM 등 후속 분석이 필요한 job 수
- `skippedSources`: 스킵된 URL과 이유
- `previewLabs`: 추출 결과 일부 미리보기
- `previewPublications`: 추출된 논문/출판 후보 일부 미리보기

현재 DGIST seed 기준으로 연구실 19건, 논문/출판 후보 7건 추출과 PostgreSQL 저장을 확인했다. 논문/출판 seed는 공식 교수 상세 페이지의 `Research Publications` 블록을 사용한다.

저장되는 주요 시간 데이터:

- `crawl_runs.started_at`: 크롤링 실행 시작 시각
- `crawl_runs.completed_at`: 크롤링 실행 완료 시각
- `crawled_pages.fetched_at`: 페이지 fetch 시각
- `crawled_pages.parsed_at`: 페이지 parsing 완료 시각
- `extracted_labs.extracted_at`: 연구실 정보 추출 시각
- `extracted_publications.extracted_at`: 논문/출판 후보 추출 시각
- `extracted_publications.first_seen_at`: 해당 publication identity가 처음 저장된 시각
- `extracted_publications.last_seen_at`: 해당 publication identity가 마지막으로 확인된 시각

## 중복 데이터 방지 원칙

크롤링 결과를 저장할 때는 데이터 종류별 identity key를 먼저 정의하고, insert-only 저장이 아니라 upsert 또는 deduplication을 사용한다.

현재 랩 데이터는 같은 대학 안에서 `professorName + researchTopics`를 정규화해 `labIdentityKey`를 만들고, PostgreSQL unique index로 중복을 막는다. 연구 주제는 공백을 정규화하고 순서 차이를 흡수하기 위해 정렬한 뒤 key를 만든다.

논문/출판물도 같은 원칙을 따른다.

- 논문/출판물: DOI 우선, DOI가 없으면 정규화된 `title + year + firstAuthor`
- 연구 성과/프로젝트: 공식 source URL 또는 정규화된 `title + period + principalInvestigator`
- 교수/연구진: 대학 scope 안의 공식 profile URL 또는 `name + department + email`

identity key가 불명확한 데이터는 자동 병합하지 않고 `manual_review_items`에 넣어 사람이 확인한다.

## 핵심 크롤링 원칙

모든 source는 두 가지 축으로 분류한다.

첫 번째 축은 수집 자동화 가능성이다.

- `AUTO_CRAWL`: 자동 fetch와 rule-based parsing이 가능하다.
- `HYBRID_CRAWL`: 자동 fetch는 가능하지만 사람 확인 또는 LLM 후속 분석이 필요하다.
- `MANUAL_REVIEW`: 자동 fetch 전에 사람이 source를 확인해야 한다.
- `BLOCKED`: 자동 수집하지 않고 사람 판단이 필요하다.

두 번째 축은 분석 필요성이다.

- `NONE`: 추가 분석이 필요 없다.
- `STRUCTURED_PARSE`: HTML 구조 기반 파싱으로 충분하다.
- `LLM_REQUIRED`: 긴 자유 텍스트, 논문 목록, 연구 성과 설명처럼 LLM 분석이 필요하다.
- `HUMAN_REVIEW_REQUIRED`: 자동 판단보다 사람이 확인해야 한다.

이 기준은 `CrawlSource.crawlPolicy`에 기록하고, 저장된 페이지에는 `collectionAutomation`, `analysisRequirement`, `humanReviewStatus`, `policyReason`으로 남긴다.

자동 수집 불가 항목은 `manual_review_items`에 저장한다. LLM 분석이 필요한 항목은 `analysis_jobs`에 저장한다. 이 둘은 크롤링 성공/실패와 별개의 후속 처리 큐다.

## 테스트와 빌드

```bash
cd backend
npm test
npm run build
```

테스트 범위:

- DGIST extractor fixture 테스트
- DGIST publication extractor fixture 테스트
- FetcherService HTML metadata 추출 및 retry 테스트
- CrawlService fetch to extract 흐름 테스트

## Frontend 대시보드 실행

크롤링된 PostgreSQL 데이터를 데이터 타입별로 시각화하려면 `frontend/` 앱을 실행한다. 기본 DB 접속값은 backend와 동일하며, `frontend/.env.example`을 참고해 `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`로 덮어쓸 수 있다.

```bash
cd frontend
npm install
npm run dev
```

브라우저에서 다음 주소를 연다.

```text
http://localhost:3000
```

대시보드 데이터 API는 다음 주소에서 확인할 수 있다.

```text
http://localhost:3000/api/dashboard
```

프론트엔드 검증:

```bash
cd frontend
npm run typecheck
npm run build
```

현재 dashboard는 크롤 실행, 원문 페이지, 연구실, 논문/출판, 사람 확인 큐, LLM 분석 큐를 카드/막대/표 형태로 보여준다. 넓은 표는 모바일에서 내부 가로 스크롤로 처리하고, 페이지 전체 가로 밀림은 막는다.

## 주요 설계

- 공통 크롤러는 `src/crawl/` 아래에 둔다.
- 대학별 extractor는 `src/crawl/extractors/{university}/` 아래에 분리한다.
- extractor는 HTML 문자열과 source URL을 입력받아 구조화 결과를 반환하도록 순수 함수에 가깝게 작성한다.
- 원문 페이지와 추출 결과 저장은 `CrawlRecordRepository` 인터페이스 뒤에 둔다.
- 현재 Nest 런타임 저장소 구현은 PostgreSQL이며, schema는 `backend/database/schema.sql`에 있다.
- 크롤링 가능 여부와 분석 필요 여부는 `CrawlPolicyService`에서 판단한다.
- 저장 가능 데이터는 종류별 identity key를 정의하고 upsert로 저장한다.

## 논문/출판 수집 방식과 확장 방향

논문과 출판은 연구실 목록과 별도 흐름으로 수집한다. 현재는 DGIST 공식 교수 상세 페이지의 `Research Publications` 블록에서 연도, 제목, venue, DOI 후보를 Cheerio로 추출한다. DOI/저자/venue가 충분하면 `STRUCTURED_PARSE`, 부족하면 `LLM_REQUIRED`와 `PENDING`으로 저장해 후속 확인 대상으로 남긴다.

1. 교수, 연구진, 연구실, 연구소 페이지를 먼저 찾는다.
2. 각 페이지에서 `Publications`, `논문`, `성과`, `Research`, `Selected Papers` 링크를 확장한다.
3. 구조화된 표/목록은 `STRUCTURED_PARSE`로 처리한다.
4. 자유 텍스트 연구 성과, 긴 publication 설명, 불완전한 저자 목록은 `LLM_REQUIRED`로 `analysis_jobs`에 넣는다.
5. 자동 판단이 애매한 교수/연구소/외부 홈페이지는 `MANUAL_REVIEW` 또는 `HYBRID_CRAWL`로 표시한다.
6. 제목, 저자, 연도, 학술지/학회, DOI, publication URL을 우선 추출한다.
7. DOI가 있으면 Crossref/OpenAlex/Semantic Scholar 같은 외부 메타데이터는 보강용으로만 사용한다.
8. 중복 제거는 identity key를 먼저 정의한 뒤 DB unique index와 upsert로 처리한다.
9. 공식 홈페이지 source URL과 원문 HTML은 항상 provenance로 저장한다.

## 문서 갱신 원칙

실행 명령, 기본 실행 정책, 출력 형식, 테스트 방법, 주요 동작 설명이 바뀌면 같은 변경에서 이 README도 반드시 갱신한다.

작업 종료 전에는 `docs/HANDOFF.md`도 함께 갱신한다.

## 참고 문서

- `docs/ARCHITECTURE.md`: 구조와 데이터 모델
- `docs/DECISIONS.md`: 주요 설계 결정
- `docs/ROADMAP.md`: 다음 작업 계획
- `docs/HANDOFF.md`: 작업 인수인계

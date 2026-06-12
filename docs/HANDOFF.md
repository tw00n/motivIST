# HANDOFF.md

## 2026-06-12 최신 인수인계

### 이번에 완료한 작업

- frontend 대시보드에 `검토/분석 작업대`를 추가했다.
- 작업대를 정책 선택 UI에서 지시 실행 UI로 수정했다.
- `sourceCategory`, `collectionAutomation`, `analysisRequirement`는 사람이 정하지 않고 읽기 전용 배지로만 보여준다.
- 사람이 확인해야 하는 항목은 시스템 지시를 읽고 공식 페이지에서 확인한 내용을 `reviewNotes`에 작성한다.
- LLM 분석이 필요한 항목은 시스템 지시를 읽고 `analysisResult` JSON과 `analysisNotes`를 작성한다.
- “왜 사람이 확인해야 하는지”, “왜 LLM 분석이 필요한지” 입력란을 제거했다.
- `manual_review_items` CRUD API를 추가했다.
- `analysis_jobs` CRUD API를 추가했다.
- PostgreSQL schema에 `manual_review_items.review_notes`, `manual_review_items.updated_at`, `analysis_jobs.analysis_notes`, `analysis_jobs.analysis_result`, `analysis_jobs.updated_at`을 추가했다.
- 작업대에서 항목 생성, 상태 수정, 메모/JSON 결과 수정, 삭제가 가능하다.
- 작업대에서 상태는 select가 아니라 `작성 저장`, `완료 저장`, `확인 불가`, `실패 저장` 버튼으로 처리한다.
- 모바일에서는 데이터 table 대신 카드형 리스트를 렌더링해 페이지 전체 가로 overflow를 제거했다.
- `.gitignore`에 frontend build/typecheck 산출물인 `.next/`, `*.tsbuildinfo`, `.next-*.log`를 추가했다.

### 변경된 주요 파일

- `.gitignore`
- `backend/database/schema.sql`
- `frontend/app/page.tsx`
- `frontend/app/api/workbench/manual-reviews/route.ts`
- `frontend/app/api/workbench/manual-reviews/[id]/route.ts`
- `frontend/app/api/workbench/analysis-jobs/route.ts`
- `frontend/app/api/workbench/analysis-jobs/[id]/route.ts`
- `frontend/components/dashboard/action-workbench.tsx`
- `frontend/components/dashboard/data-tables.tsx`
- `frontend/components/ui/input.tsx`
- `frontend/components/ui/select.tsx`
- `frontend/components/ui/textarea.tsx`
- `frontend/components/ui/badge.tsx`
- `frontend/components/ui/table.tsx`
- `frontend/lib/dashboard-data.ts`
- `frontend/lib/workbench-data.ts`
- `README.md`
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/HANDOFF.md`

### 실행 방법

schema 적용:

```bash
cd backend
npm run db:init
```

frontend 실행:

```bash
cd frontend
npm install
npm run dev
```

브라우저에서 확인:

```text
http://localhost:3000
http://localhost:3000/api/dashboard
http://localhost:3000/api/workbench/manual-reviews
http://localhost:3000/api/workbench/analysis-jobs
```

현재 로컬에서는 production build 확인을 위해 `npm run start`가 `http://localhost:3000`에서 실행 중이다.

### 테스트 방법

이번 작업에서 확인한 명령:

```bash
cd backend
npm run db:init
npm test
npm run build

cd frontend
npm run typecheck
npm run build
```

추가 검증:

- `/api/dashboard` 응답 확인
- `/api/workbench/manual-reviews` 목록 조회 확인
- `/api/workbench/analysis-jobs` 목록 조회 확인
- 임시 manual review item 생성, PATCH로 `RESOLVED` 변경, DELETE 확인
- 임시 analysis job 생성, PATCH로 `COMPLETED` 변경, DELETE 확인
- 브라우저에서 desktop/mobile 렌더링 확인
- 모바일 390px 폭에서 `scrollWidth === clientWidth` 확인
- 브라우저 console error 없음 확인

### 현재 구현 한계

- 실제 LLM worker는 아직 없다. `analysis_jobs`는 작업 큐와 결과 저장소 역할만 한다.
- 작업대 CRUD API에는 인증, 권한, audit log가 없다.
- 운영 migration 도구는 아직 없고 `backend/database/schema.sql` + `npm run db:init` 방식이다.
- manual review와 analysis job 자체에는 중복 방지 unique key를 두지 않았다. 운영 작업 큐 특성상 같은 URL을 여러 번 검토할 수 있기 때문이다. 다만 실제 저장 데이터인 연구실/논문/출판/연구성과에는 앞으로도 identity key와 upsert 전략을 먼저 정의해야 한다.
- frontend는 PostgreSQL에 직접 연결한다. 별도 backend API로 통합할지 여부는 다음 단계에서 결정해야 한다.
- npm audit 기준 Next.js 내부 PostCSS 관련 moderate advisory가 남아 있다. 자동 fix는 breaking change를 제안하므로 별도 판단이 필요하다.

### 다음 작업 제안

- `analysis_jobs`를 실제로 처리하는 LLM 분석 worker 추가.
- LLM 분석 결과를 `extracted_publications` 또는 향후 연구성과 테이블에 반영하는 승인 workflow 추가.
- manual review 해결 시 crawl seed 후보로 승격하거나 제외 목록으로 보내는 기능 추가.
- 작업대 CRUD에 인증/권한과 변경 이력 audit log 추가.
- DGIST 교수/연구실 상세 페이지 discovery를 확장해 publication source를 자동 생성.
- KAIST/GIST/UNIST도 같은 `CrawlSource -> policy -> queue -> extractor -> identity key` 흐름으로 seed와 extractor skeleton 추가.

### DGIST에서 추가 확인할 URL

- DGIST 교수진 목록 페이지와 각 교수 상세 페이지
- DGIST 연구실/연구센터 페이지
- 교수 상세 페이지의 `Research Publications`, `Selected Publications`, `논문`, `연구성과` 링크
- 연구실 홈페이지 내부 publication 또는 project 페이지

### 다음 PC에서 이어서 할 작업

- `git status`로 frontend 신규 파일과 문서 변경을 확인한다.
- PostgreSQL이 준비된 상태에서 `cd backend && npm run db:init`을 다시 실행한다.
- `cd frontend && npm run typecheck && npm run build`로 frontend를 검증한다.
- 작업대에서 pending manual review/analysis job을 실제로 처리해 보고, 필요한 추가 필드를 정리한다.

## 현재 상태

- 저장소는 git으로 초기화되어 있고 현재 브랜치는 `main`이다.
- 첫 커밋은 `ee78b36 feat: scaffold university crawl MVP`이다.
- `backend/` 아래에 Nest.js 기반 크롤링 MVP가 구성되어 있다.
- PostgreSQL 연결이 추가되었고, 현재 런타임 저장소는 PostgreSQL 구현이다.
- PostgreSQL schema는 `backend/database/schema.sql`에 있다.

## 이번에 완료한 작업

- 랩 데이터 중복 저장을 막기 위해 `labIdentityKey`를 추가했다.
- 랩 identity는 대학 scope 안에서 `professorName + normalized researchTopics` 기준으로 만든다.
- PostgreSQL `extracted_labs`에 `(university_code, lab_identity_key)` unique index와 upsert 저장을 적용했다.
- 기존 중복 랩 row는 `npm run db:init` 실행 시 가장 오래된 row만 남기고 정리되도록 schema를 수정했다.
- `db:check`가 `duplicateLabGroups`를 출력하도록 했다.
- 앞으로 논문, 연구, 출판물 등 새 데이터 타입을 만들 때도 identity key와 중복 저장 방지를 먼저 고려한다는 원칙을 문서화했다.
- 모든 crawl source를 두 축으로 분류하는 핵심 원칙을 코드에 반영했다.
- 수집 자동화 가능성은 `AUTO_CRAWL`, `HYBRID_CRAWL`, `MANUAL_REVIEW`, `BLOCKED`로 구분한다.
- 분석 필요성은 `NONE`, `STRUCTURED_PARSE`, `LLM_REQUIRED`, `HUMAN_REVIEW_REQUIRED`로 구분한다.
- `CrawlPolicyService`를 추가해 fetch 가능 여부, manual review 필요 여부, LLM analysis job 필요 여부를 판정한다.
- 자동 수집 불가 source는 fetch하지 않고 `manual_review_items`에 저장하도록 했다.
- LLM 분석 필요 source는 fetch와 원문 저장 후 `analysis_jobs`에 저장하도록 했다.
- DGIST 연구실 seed는 `AUTO_CRAWL` + `STRUCTURED_PARSE` + `NOT_REQUIRED`로 명시했다.
- `crawled_pages`, `extracted_publications`, `crawl_runs` schema에 policy/queue 관련 필드를 추가했다.
- PostgreSQL `motivIST` DB에 연결하는 `PostgresService`와 `DatabaseModule`을 추가했다.
- `PgCrawlRecordRepository`를 추가하고 Nest 런타임 provider를 인메모리 저장소에서 PostgreSQL 저장소로 교체했다.
- `crawl_runs` 테이블을 추가해 `started_at`, `completed_at`, 상태, 총 수집 결과를 저장하도록 했다.
- `crawled_pages.fetched_at`, `crawled_pages.parsed_at`, `extracted_labs.extracted_at`를 PostgreSQL에 저장하도록 연결했다.
- `npm run db:init`, `npm run db:check` 명령을 추가했다.
- README에 실행 방법, 명령별 설명, 출력 설명, 테스트 방법, 문서 갱신 원칙을 추가했다.
- robots.txt를 기본적으로 무시하도록 크롤링 실행 정책을 변경했다.
- `npm run crawl:dgist`는 robots 확인 없이 DGIST seed를 크롤링한다.
- robots 확인이 필요한 경우에만 `--respect-robots` 또는 `npm run crawl:dgist:respect-robots`를 사용한다.
- DGIST 요청 중 간헐적 `ECONNRESET`이 발생해 `FetcherService`에 retry/backoff를 추가했다.
- 논문/출판 수집을 위한 공통 타입과 PostgreSQL 테이블 초안을 추가했다.
- DGIST 공식 교수 상세 페이지 publication seed를 추가했다.
- `DgistPublicationExtractor`를 추가해 `Research Publications` 블록에서 title, year, venue, DOI, publication URL 후보를 추출한다.
- publication extractor는 DOI/저자/venue가 충분한 항목을 `STRUCTURED_PARSE`, 부족한 항목을 `LLM_REQUIRED` + `PENDING`으로 분류한다.
- lab extractor와 publication extractor registry를 분리했다.
- `CrawlService`가 source category에 따라 lab extractor 또는 publication extractor를 실행하도록 변경했다.
- `ExtractedPublication` 저장을 `CrawlRecordRepository`, `InMemoryCrawlRecordRepository`, `PgCrawlRecordRepository`에 연결했다.
- publication identity key는 DOI 우선, DOI가 없으면 정규화된 `title + year + firstAuthor` 후보로 생성한다.
- PostgreSQL `extracted_publications`에 `(university_code, publication_identity_key)` unique index와 upsert 저장을 적용했다.
- publication row에 `first_seen_at`, `last_seen_at`을 추가해 처음/마지막 확인 시각을 저장한다.
- `crawl_runs.total_extracted_publications`, CLI 출력의 `totalExtractedPublications`, `previewPublications`를 추가했다.
- `db:check`가 `duplicatePublicationGroups`를 출력하도록 했다.
- DGIST publication extractor fixture 테스트와 publication dedupe 테스트를 추가했다.
- 실제 `npm run crawl:dgist` 실행으로 DGIST 연구실 19건, publication 후보 7건 저장을 확인했다.
- `frontend/`에 Next.js App Router + shadcn/ui 스타일 대시보드를 추가했다.
- frontend dashboard는 PostgreSQL의 `crawl_runs`, `crawled_pages`, `extracted_labs`, `extracted_publications`, `manual_review_items`, `analysis_jobs`를 읽어 데이터 타입별로 시각화한다.
- `/api/dashboard` route handler를 추가해 같은 집계 데이터를 JSON으로 확인할 수 있게 했다.
- frontend 모바일 레이아웃에서 넓은 테이블이 페이지 전체를 밀지 않도록 card/table/body overflow를 보강했다.
- frontend 검증으로 `npm run typecheck`, `npm run build`, `http://localhost:3000`, `http://localhost:3000/api/dashboard`, 브라우저 데스크톱/모바일 렌더링을 확인했다.
- `.idea/`를 `.gitignore`에 추가했다.

## 변경된 주요 파일

- `README.md`
- `.gitignore`
- `backend/package.json`
- `backend/src/crawl/crawl-policy.service.ts`
- `backend/src/database/database.module.ts`
- `backend/src/database/postgres.config.ts`
- `backend/src/database/postgres.service.ts`
- `backend/src/cli/db-init.ts`
- `backend/src/cli/db-check.ts`
- `backend/src/cli/crawl.ts`
- `backend/src/crawl/crawl.service.ts`
- `backend/src/crawl/crawl.service.spec.ts`
- `backend/src/crawl/extractor-registry.service.ts`
- `backend/src/crawl/crawl.constants.ts`
- `backend/src/crawl/crawl.module.ts`
- `backend/src/crawl/extractors/dgist/dgist.extractor.ts`
- `backend/src/crawl/extractors/dgist/dgist-publication.extractor.ts`
- `backend/src/crawl/extractors/dgist/dgist-publication.extractor.spec.ts`
- `backend/src/crawl/types/crawl.types.ts`
- `backend/src/crawl/seeds/crawl-sources.ts`
- `backend/src/crawl/utils/lab-identity.ts`
- `backend/src/crawl/utils/publication-identity.ts`
- `backend/src/crawl/repositories/in-memory-crawl-record.repository.ts`
- `backend/src/crawl/repositories/pg-crawl-record.repository.ts`
- `backend/src/crawl/repositories/in-memory-crawl-record.repository.spec.ts`
- `backend/src/crawl/fetcher.service.ts`
- `backend/src/crawl/fetcher.service.spec.ts`
- `backend/test/fixtures/dgist-faculty-publications.sample.html`
- `backend/database/schema.sql`
- `frontend/package.json`
- `frontend/app/page.tsx`
- `frontend/app/api/dashboard/route.ts`
- `frontend/app/globals.css`
- `frontend/components/dashboard/*`
- `frontend/components/ui/*`
- `frontend/lib/dashboard-data.ts`
- `frontend/lib/postgres.ts`
- `docs/HANDOFF.md`
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/ROADMAP.md`

## 실행 방법

```bash
cd backend
npm install
npm run db:init
npm run crawl:dgist
```

범용 실행:

```bash
cd backend
npm run crawl -- --university=DGIST
```

robots.txt 확인이 필요한 경우:

```bash
cd backend
npm run crawl:dgist:respect-robots
npm run crawl -- --university=DGIST --respect-robots
```

## 테스트 방법

```bash
cd backend
npm run db:check
npm test
npm run build
```

Frontend 실행:

```bash
cd frontend
npm install
npm run dev
```

Frontend 검증:

```bash
cd frontend
npm run typecheck
npm run build
```

## 현재 구현 한계

- ORM/migration은 아직 없다. 현재는 `pg` 패키지로 직접 PostgreSQL에 연결한다.
- DGIST publication extractor는 현재 공식 교수 상세 페이지의 `Research Publications` 블록을 우선 지원한다.
- 전체 DGIST 교수진 discovery와 교수별 상세 페이지 자동 확장은 아직 없다.
- 연구실 외부 홈페이지나 연구소 사이트의 publication 링크 자동 탐색은 아직 없다.
- DOI/저자/venue가 부족한 publication 후보는 저장되지만 `LLM_REQUIRED`와 `PENDING`으로 남는다.
- `analysis_jobs`는 LLM 분석이 필요하다는 queue만 만들며 실제 LLM 실행기는 아직 없다.
- `manual_review_items`는 사람이 확인해야 할 항목을 저장하지만 별도 UI/해결 workflow는 아직 없다.
- frontend는 현재 읽기 전용 대시보드이며 manual review나 analysis job을 해결하는 액션은 없다.
- frontend npm audit 기준 moderate 취약점 2개가 남아 있다. 현재 advisory는 Next 내부 PostCSS 관련이며 자동 fix는 breaking change를 제안한다.
- 랩 identity key는 professorName과 researchTopics 기반이므로, 같은 교수가 주제가 완전히 다른 복수 연구실을 운영하는 경우 별도 row로 남는다.
- DGIST 연구실 extractor는 현재 DGIST 인공지능전공 연구실 페이지의 DOM 구조에 맞춰져 있다.
- DGIST는 Node TLS 검증 문제가 있어 seed에 `allowInsecureTls: true`가 들어 있다.
- DGIST는 네트워크/TLS 연결이 간헐적으로 끊길 수 있어 Fetcher retry를 사용한다.
- DGIST는 긴 crawler User-Agent를 403으로 차단해 seed에 짧은 `Mozilla/5.0` UA를 명시했다.
- npm audit 기준 moderate 취약점이 남아 있으며 Nest major upgrade 여부를 별도로 판단해야 한다.

## 논문/출판 수집 다음 작업

- DGIST 교수/연구진/연구소 목록 페이지에서 상세 profile URL을 자동 발견한다.
- 교수 상세 페이지, 연구실 홈페이지, 연구소 publication 페이지를 각각 별도 extractor 또는 source expansion 단계로 분리한다.
- 논문 제목, 저자, 연도, 학술지/학회, DOI, publication URL을 우선 추출한다.
- DOI가 없는 항목은 LLM으로 저자/venue/title 경계를 보강하는 worker를 추가한다.
- DOI가 있으면 Crossref/OpenAlex/Semantic Scholar 같은 외부 메타데이터 API는 보강용으로만 사용한다.
- 공식 홈페이지에서 발견한 URL과 원문 HTML은 항상 `crawled_pages`에 저장해 출처를 남긴다.
- manual review item과 analysis job을 조회/처리하는 CLI 또는 관리자 UI를 추가한다.

## 다음 PC에서 이어서 해야 할 작업

- PostgreSQL 연결 방식 결정(TypeORM, Prisma, Drizzle 중 하나).
- 현재 `pg` 직접 구현을 유지할지 TypeORM, Prisma, Drizzle 중 하나로 이전할지 결정.
- `backend/database/schema.sql`을 migration으로 전환.
- DGIST 교수진 페이지 extractor 추가.
- DGIST 연구실 홈페이지별 publication 링크 탐색 로직 추가.
- DGIST 연구소/센터 페이지 seed와 publication 후보 탐색 로직 추가.
- manual review item을 확인/해결하는 CLI 또는 관리자 UI 추가.
- analysis job을 처리하는 LLM 분석 worker 추가.
- KAIST/GIST/UNIST seed와 extractor skeleton 추가.

## 주의해야 할 설계 결정

- 공통 crawler 모듈은 대학에 종속되지 않는다.
- 대학별 구현은 `src/crawl/extractors/{university}/` 하위에 둔다.
- robots.txt는 현재 사용자 결정에 따라 기본 무시한다.
- 그래도 robots 확인 로직은 남겨두고 `--respect-robots`로 수동 검증할 수 있게 한다.
- 논문/출판 수집은 연구실 추출과 별도 타입(`ExtractedPublication`)으로 관리한다.
- 앞으로 모든 크롤링 source는 자동 수집 가능성, 사람 확인 필요성, LLM 분석 필요성을 먼저 분류한다.
- 앞으로 모든 저장 데이터는 identity key와 upsert/dedup 전략을 먼저 정의한다.

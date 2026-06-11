# HANDOFF.md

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

## 현재 구현 한계

- ORM/migration은 아직 없다. 현재는 `pg` 패키지로 직접 PostgreSQL에 연결한다.
- DGIST publication extractor는 현재 공식 교수 상세 페이지의 `Research Publications` 블록을 우선 지원한다.
- 전체 DGIST 교수진 discovery와 교수별 상세 페이지 자동 확장은 아직 없다.
- 연구실 외부 홈페이지나 연구소 사이트의 publication 링크 자동 탐색은 아직 없다.
- DOI/저자/venue가 부족한 publication 후보는 저장되지만 `LLM_REQUIRED`와 `PENDING`으로 남는다.
- `analysis_jobs`는 LLM 분석이 필요하다는 queue만 만들며 실제 LLM 실행기는 아직 없다.
- `manual_review_items`는 사람이 확인해야 할 항목을 저장하지만 별도 UI/해결 workflow는 아직 없다.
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

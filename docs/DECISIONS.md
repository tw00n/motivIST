# DECISIONS.md

## 2026-06-12: 작업대는 정책 선택 UI가 아니라 지시 실행 UI

- `검토/분석 작업대`에서 사용자는 `sourceCategory`, `collectionAutomation`, `analysisRequirement`를 정하지 않는다.
- 이 값들은 crawler/policy layer가 정한 시스템 분류로 보고, frontend에서는 읽기 전용 배지로만 보여준다.
- 사용자는 “출판 영역에서 자동 크롤링이 불완전하니 공식 페이지에서 제목/저자/연도/DOI를 확인해 작성하라” 같은 작업 지시를 수행한다.
- “왜 사람이 확인해야 하는지”, “왜 LLM 분석이 필요한지”를 묻는 입력란은 제거한다.
- 사람이 작성하는 값은 `review_notes`, `analysis_result`, `analysis_notes`이며, 버튼으로 저장/완료/확인 불가/실패 상태만 처리한다.

## 2026-06-12: 사람 확인/LLM 분석 큐는 CRUD 가능한 작업대로 관리

- 크롤링의 핵심 원칙인 “자동화 가능한 부분”, “사람이 확인해야 하는 부분”, “LLM 분석이 필요한 부분”을 frontend에서 직접 처리할 수 있게 한다.
- `manual_review_items`에는 `review_notes`, `updated_at`을 추가해 사람이 확인한 내용과 후속 행동을 저장한다.
- `analysis_jobs`에는 `analysis_notes`, `analysis_result`, `updated_at`을 추가해 LLM 분석 결과 JSON과 검토 메모를 저장한다.
- status 변경에 따라 `resolved_at`, `completed_at`을 자동 갱신한다.
- CRUD는 Next.js route handler가 `pg`로 PostgreSQL에 직접 쓰는 MVP 구조로 둔다.
- 실제 LLM worker, 권한 관리, audit log는 다음 단계로 미룬다.
- 모바일에서는 넓은 table을 억지로 축소하지 않고 카드형 리스트를 별도로 렌더링한다.

## 2026-06-11: Cheerio 우선 사용

- DGIST 인공지능전공 연구실 seed 페이지는 서버 HTML에 연구실 정보가 포함되어 있어 Playwright 없이 Cheerio로 파싱한다.
- JavaScript 렌더링이 필요한 페이지가 확인될 때만 Playwright 기반 fetcher를 추가한다.

## 2026-06-11: 대학별 extractor 분리

- 공통 인터페이스는 `UniversityExtractor<T>`로 둔다.
- 대학별 구현은 `src/crawl/extractors/{university}/` 하위에 둔다.
- DGIST 구현도 공통 `ExtractedLab` 형태를 반환하게 해 KAIST/GIST/UNIST 확장을 쉽게 한다.

## 2026-06-11: ORM 도입 보류, pg 직접 사용

- PostgreSQL 접속 정보가 확정되어 `pg` 패키지로 직접 연결한다.
- Nest 런타임 저장소는 `PgCrawlRecordRepository`를 사용한다.
- ORM은 아직 도입하지 않는다.
- PostgreSQL schema는 `backend/database/schema.sql`에 기록한다.

## 2026-06-11: 크롤링 실행 시각을 별도 run으로 저장

- 크롤링 실행 단위는 `crawl_runs` 테이블에 저장한다.
- `started_at`, `completed_at`, `crawl_status`, 총 source/page/lab 수를 저장한다.
- 페이지 단위 시각은 `crawled_pages.fetched_at`, `crawled_pages.parsed_at`에 저장한다.
- 추출 결과 시각은 `extracted_labs.extracted_at`에 저장한다.

## 2026-06-11: seed URL은 코드 설정으로 관리

- MVP seed는 `backend/src/crawl/seeds/crawl-sources.ts`에 둔다.
- URL을 extractor 내부에 하드코딩하지 않는다.
- 향후 운영에서는 DB seed 또는 별도 설정 파일로 이전한다.

## 2026-06-11: robots.txt는 기본 무시

- 사용자 결정에 따라 `CrawlService`의 기본값은 `respectRobotsTxt: false`다.
- CLI도 기본적으로 robots.txt 확인 없이 실행한다.
- robots 확인이 필요할 때만 `--respect-robots` 또는 `respectRobotsTxt: true`를 사용한다.
- `RobotsService`는 삭제하지 않고 수동 검증과 정책 전환 가능성을 위해 유지한다.

## 2026-06-11: TLS/User-Agent는 source 단위 옵션

- DGIST 사이트는 Node TLS 체인 검증에서 문제가 발생해 DGIST seed에 `allowInsecureTls: true`를 명시했다.
- DGIST 사이트는 긴 crawler UA를 403으로 차단해 DGIST seed에 짧은 `Mozilla/5.0` UA를 명시했다.
- TLS/UA 예외는 전역 설정이 아니라 source 단위 `fetchOptions`에 둔다.

## 2026-06-11: Fetcher retry/backoff 추가

- DGIST 요청에서 간헐적 `ECONNRESET`이 발생했다.
- `FetcherService`는 기본 2회 retry와 짧은 선형 backoff를 수행한다.
- source 단위 `fetchOptions.maxRetries`, `fetchOptions.retryDelayMs`로 조정할 수 있다.

## 2026-06-11: 논문/출판은 별도 타입으로 관리

- 연구실 정보와 논문/출판물은 생명주기가 다르고 중복 병합 기준도 다르다.
- 논문/출판물은 `ExtractedPublication` 타입과 `extracted_publications` 테이블로 분리한다.
- 교수/연구실/연구소 페이지에서 추출한 publication은 공식 홈페이지 source URL을 provenance로 남긴다.
- DOI가 있으면 외부 메타데이터 API는 보강용으로만 사용한다.

## 2026-06-11: 모든 source는 자동화/분석 정책으로 분류

- 모든 `CrawlSource`는 수집 자동화 가능성과 분석 필요성을 별도 축으로 본다.
- 수집 자동화 가능성은 `AUTO_CRAWL`, `HYBRID_CRAWL`, `MANUAL_REVIEW`, `BLOCKED`로 구분한다.
- 분석 필요성은 `NONE`, `STRUCTURED_PARSE`, `LLM_REQUIRED`, `HUMAN_REVIEW_REQUIRED`로 구분한다.
- 자동 수집 불가 항목은 fetch하지 않고 `manual_review_items`에 저장한다.
- LLM 분석이 필요한 항목은 fetch와 원문 저장 후 `analysis_jobs`에 저장한다.
- 이 판단은 `CrawlPolicyService`에 모아 향후 모든 대학/페이지 extractor가 같은 기준을 쓰게 한다.

## 2026-06-11: 저장 데이터는 identity key와 upsert를 기본으로 사용

- 반복 크롤링에서 같은 랩 데이터가 중복 저장되는 문제가 확인됐다.
- 랩 데이터는 대학 scope 안에서 `professorName + normalized researchTopics`를 기준으로 `labIdentityKey`를 만든다.
- `extracted_labs`는 `(university_code, lab_identity_key)` unique index와 upsert로 중복을 막는다.
- 기존 중복 랩 row는 schema 적용 시 가장 오래된 row만 남기고 삭제한다.
- 앞으로 논문, 연구, 출판물 등 새 데이터 타입을 만들 때도 identity key와 dedup/upsert 전략을 먼저 정의한다.

## 2026-06-11: 실행 문서는 README에 유지

- 실행 명령, 기본 실행 정책, 출력 형식, 테스트 방법, 주요 동작 설명이 바뀌면 같은 변경에서 `README.md`도 갱신한다.
- 작업 종료 전 인수인계 내용은 `docs/HANDOFF.md`에 별도로 갱신한다.

## 2026-06-11: publication extractor는 lab extractor와 분리

- 공식 홈페이지의 연구실 목록과 교수 상세 publication 목록은 HTML 구조와 신뢰도 판단 기준이 다르다.
- `ExtractorRegistryService`는 lab extractor와 publication extractor를 별도 registry로 관리한다.
- `LAB` source는 lab extractor만 실행하고, `FACULTY`, `PROFESSOR`, `RESEARCHER`, `INSTITUTE`, `RESEARCH`, `PUBLICATION` source는 publication extractor를 실행한다.
- 현재 DGIST publication MVP는 공식 교수 상세 페이지의 `Research Publications` 블록을 Cheerio로 파싱한다.
- DOI, 저자, venue가 충분한 항목은 `STRUCTURED_PARSE`로 보고, 부족한 항목은 저장은 하되 `LLM_REQUIRED`와 `PENDING`으로 표시한다.

## 2026-06-11: publication 저장도 identity key와 upsert 사용

- 반복 크롤링 시 같은 publication 후보가 중복 저장되지 않도록 `publicationIdentityKey`를 생성한다.
- DOI가 있으면 DOI를 최우선 identity로 사용한다.
- DOI가 없으면 정규화된 `title + year + firstAuthor` 후보로 identity를 만든다.
- `extracted_publications`는 `(university_code, publication_identity_key)` unique index와 upsert로 저장한다.
- `first_seen_at`, `last_seen_at`을 저장해 같은 publication 후보가 언제 처음/마지막으로 확인됐는지 추적한다.

## 2026-06-12: frontend는 Next.js App Router와 shadcn/ui 스타일로 구성

- 크롤링 결과를 데이터 타입별로 빠르게 확인하기 위해 `frontend/`에 Next.js App Router 기반 대시보드를 둔다.
- 별도 API 서버를 새로 만들지 않고 Next server component와 `/api/dashboard` route handler가 PostgreSQL을 직접 읽는다.
- UI는 shadcn/ui 스타일의 `Card`, `Badge`, `Button`, `Table`, `Progress` 컴포넌트를 로컬에 두고 Tailwind CSS로 구성한다.
- 대시보드는 크롤 실행, 원문 페이지, 연구실, 논문/출판, 사람 확인 큐, LLM 분석 큐를 같은 화면에서 비교할 수 있게 한다.
- 넓은 표는 모바일에서 내부 스크롤로 처리하고, 페이지 전체 가로 overflow는 막는다.

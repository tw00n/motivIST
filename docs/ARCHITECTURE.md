# ARCHITECTURE.md

## 2026-06-12 Frontend Action Workbench

`frontend/`는 단순 조회 대시보드에서 검토/분석 작업대로 확장됐다.

추가된 주요 구조:

```text
frontend/
  app/
    api/
      workbench/
        manual-reviews/route.ts
        manual-reviews/[id]/route.ts
        analysis-jobs/route.ts
        analysis-jobs/[id]/route.ts
  components/
    dashboard/
      action-workbench.tsx
  lib/
    workbench-data.ts
```

`ActionWorkbench`는 `manual_review_items`와 `analysis_jobs`를 읽고, 사용자가 해야 할 행동을 항목별로 안내한다. 정책값을 사람이 직접 고르는 폼이 아니라, 시스템이 만든 작업 지시를 읽고 결과를 채워 넣는 작업대다.

`sourceCategory`, `collectionAutomation`, `analysisRequirement`는 읽기 전용 배지로 표시한다. 사용자는 공식 페이지에서 지시된 내용을 확인해 `review_notes`를 쓰거나, LLM/사람 분석 결과를 `analysis_result` JSON과 `analysis_notes`에 작성한다.

화면에서 가능한 동작은 항목 생성, 작성 저장, 완료 저장, 확인 불가/실패 저장, 삭제다.

사람 확인 항목은 `review_notes`, `updated_at`, `resolved_at`를 사용한다. `human_review_status`가 `RESOLVED` 또는 `REJECTED`가 되면 `resolved_at`을 기록하고, 다시 `PENDING`/`IN_REVIEW`로 열면 해제한다.

LLM 분석 항목은 `analysis_notes`, `analysis_result`, `updated_at`, `completed_at`를 사용한다. `analysis_result`는 JSONB 객체이며, `analysis_status`가 `COMPLETED` 또는 `FAILED`가 되면 `completed_at`을 기록한다.

Frontend API는 현재 별도 백엔드 API 서버를 거치지 않고 Next.js route handler에서 `pg`로 PostgreSQL에 직접 연결한다. 인증/권한과 audit log는 아직 없다.

모바일에서는 넓은 table 대신 카드형 리스트를 보여준다. 데스크톱에서는 table을 유지한다.

## 개요

motivIST는 DGIST, KAIST, GIST, UNIST 등 과학기술특성화대학의 공식 홈페이지 정보를 수집해 지원동기 작성용 지식베이스로 정리하는 시스템이다.

현재 구현 범위는 `backend/`의 Nest.js 기반 크롤링 MVP와 PostgreSQL 영속 저장소다.

`frontend/`는 Next.js App Router 기반 대시보드다. PostgreSQL을 server component와 route handler에서 직접 읽어 크롤링 결과를 데이터 타입별로 시각화한다.

## Backend 구조

```text
backend/
  src/
    app.module.ts
    cli/
      crawl.ts
      db-check.ts
      db-init.ts
    database/
      database.module.ts
      postgres.config.ts
      postgres.service.ts
    crawl/
      crawl.module.ts
      crawl.service.ts
      fetcher.service.ts
      robots.service.ts
      crawl-policy.service.ts
      extractor-registry.service.ts
      crawl.constants.ts
      types/
        crawl.types.ts
      repositories/
        crawl-record.repository.ts
        in-memory-crawl-record.repository.ts
        pg-crawl-record.repository.ts
      seeds/
        crawl-sources.ts
      extractors/
        university-extractor.interface.ts
        dgist/
          dgist.extractor.ts
          dgist-lab.extractor.ts
          dgist-publication.extractor.ts
          dgist.types.ts
      utils/
        lab-identity.ts
        publication-identity.ts
  database/
    schema.sql
```

## Frontend 구조

```text
frontend/
  app/
    api/dashboard/route.ts
    globals.css
    layout.tsx
    page.tsx
  components/
    dashboard/
      bar-list.tsx
      data-tables.tsx
      data-type-cards.tsx
      run-timeline.tsx
      status-badge.tsx
    ui/
      badge.tsx
      button.tsx
      card.tsx
      progress.tsx
      table.tsx
  lib/
    dashboard-data.ts
    format.ts
    postgres.ts
    utils.ts
```

대시보드는 `crawl_runs`, `crawled_pages`, `extracted_labs`, `extracted_publications`, `manual_review_items`, `analysis_jobs`를 읽는다. 화면은 크롤 실행, 원문 페이지, 연구실, 논문/출판, 사람 확인 큐, LLM 분석 큐를 카드/막대/표로 나눠 보여준다.

## Crawl flow

1. CLI 또는 service가 `CrawlService.crawlUniversity(universityCode)`를 호출한다.
2. `DEFAULT_CRAWL_SOURCES`에서 대학 코드와 일치하는 seed를 고른다.
3. 기본값은 robots.txt 확인 없이 진행한다.
4. `--respect-robots` 또는 `respectRobotsTxt: true`가 지정되면 `RobotsService`가 robots.txt 허용 여부를 확인한다.
5. `FetcherService`가 HTML, title, textContent, statusCode, contentType, checksum, fetchedAt을 만든다.
6. 네트워크/TLS 오류가 발생하면 `FetcherService`가 짧은 retry/backoff를 수행한다.
7. `CrawlPolicyService`가 자동 수집 가능성, 사람 확인 필요성, LLM 분석 필요성을 판정한다.
8. 자동 수집 불가 source는 fetch하지 않고 `manual_review_items`에 저장한다.
9. 자동 수집 가능한 source는 `PgCrawlRecordRepository.savePage()`로 원문 페이지를 PostgreSQL에 저장한다.
10. LLM 분석이 필요한 page는 `analysis_jobs`에 저장한다.
11. `ExtractorRegistryService`가 대학 코드와 source category에 맞는 lab extractor 또는 publication extractor를 찾는다.
12. extractor가 구조화된 결과를 반환한다.
13. 저장소가 연구실과 논문/출판 후보를 각각 upsert로 저장하고 page 상태를 `PARSED`로 갱신한다.
14. `crawl_runs` 레코드에 완료 시각과 총 수집 수를 저장한다.

저장 가능한 데이터는 insert-only로 저장하지 않는다. 데이터 종류별 identity key를 만들고 DB unique index와 upsert로 중복을 방지한다.

## Data model

### Crawl run

- `id`
- `universityCode`
- `startedAt`
- `completedAt`
- `crawlStatus`
- `totalSources`
- `totalFetchedPages`
- `totalExtractedLabs`
- `totalExtractedPublications`
- `totalManualReviewItems`
- `totalAnalysisJobs`
- `errorMessage`

PostgreSQL 테이블은 `backend/database/schema.sql`의 `crawl_runs`다.

### Crawled page

- `id`
- `crawlRunId`
- `universityCode`
- `url`
- `finalUrl`
- `title`
- `html`
- `textContent`
- `statusCode`
- `contentType`
- `checksum`
- `fetchedAt`
- `parsedAt`
- `sourceCategory`
- `crawlStatus`
- `collectionAutomation`
- `analysisRequirement`
- `humanReviewStatus`
- `policyReason`

PostgreSQL 초안은 `backend/database/schema.sql`의 `crawled_pages` 테이블에 있다.

### Extracted lab

- `id`
- `crawlRunId`
- `crawledPageId`
- `universityCode`
- `departmentName`
- `labNameKo`
- `labNameEn`
- `professorName`
- `researchTopics`
- `labIdentityKey`
- `labUrl`
- `sourceUrl`
- `extractedAt`
- `firstSeenAt`
- `lastSeenAt`

PostgreSQL 초안은 `backend/database/schema.sql`의 `extracted_labs` 테이블에 있다.

랩 identity는 대학 scope 안에서 `professorName + normalized researchTopics`를 기준으로 만든다. researchTopics는 공백을 정규화하고 정렬해 순서 차이를 흡수한다.

### Manual review item

- `id`
- `crawlRunId`
- `universityCode`
- `sourceUrl`
- `sourceCategory`
- `collectionAutomation`
- `analysisRequirement`
- `humanReviewStatus`
- `reason`
- `createdAt`
- `resolvedAt`

자동 수집 전에 사람이 확인해야 하는 source는 `manual_review_items`에 저장한다.

### Analysis job

- `id`
- `crawlRunId`
- `crawledPageId`
- `universityCode`
- `sourceUrl`
- `sourceCategory`
- `analysisRequirement`
- `analysisStatus`
- `reason`
- `createdAt`
- `completedAt`

LLM 등 후속 분석이 필요한 page는 `analysis_jobs`에 저장한다.

### Extracted publication

- `id`
- `crawlRunId`
- `crawledPageId`
- `universityCode`
- `publicationIdentityKey`
- `title`
- `authors`
- `year`
- `venue`
- `publicationType`
- `doi`
- `publicationUrl`
- `abstract`
- `keywords`
- `relatedDepartmentName`
- `relatedLabName`
- `relatedProfessorName`
- `collectionAutomation`
- `analysisRequirement`
- `humanReviewStatus`
- `policyReason`
- `sourceUrl`
- `extractedAt`
- `firstSeenAt`
- `lastSeenAt`

PostgreSQL 테이블은 `backend/database/schema.sql`의 `extracted_publications`다. `publicationIdentityKey`는 DOI가 있으면 DOI를 우선 사용하고, DOI가 없으면 정규화된 title, year, first author 후보를 사용한다. `(university_code, publication_identity_key)` unique index와 upsert로 중복 저장을 막는다.

## 논문/출판 수집 전략

논문과 출판물은 연구실 목록과 같은 단일 extractor로 처리하지 않는다. 먼저 공식 홈페이지 내부에서 교수, 연구진, 연구실, 연구소 페이지를 발견하고, 각 페이지에서 publication 후보를 추출하는 2단계 구조가 적합하다. 현재 DGIST 구현은 공식 교수 상세 페이지의 `Research Publications` 블록을 우선 처리한다.

핵심 원칙은 두 축이다.

- 수집 자동화 가능성: `AUTO_CRAWL`, `HYBRID_CRAWL`, `MANUAL_REVIEW`, `BLOCKED`
- 분석 필요성: `NONE`, `STRUCTURED_PARSE`, `LLM_REQUIRED`, `HUMAN_REVIEW_REQUIRED`

1. Entity discovery: 교수, 연구진, 연구실, 연구소 URL을 찾는다.
2. Source expansion: 각 entity 페이지에서 `Publications`, `논문`, `Research`, `성과`, `Selected Papers` 링크를 찾는다.
3. Crawl policy classification: 자동 수집 가능 여부와 LLM/사람 확인 필요 여부를 분류한다.
4. Publication extraction: 제목, 저자, 연도, venue, DOI, URL을 추출한다.
5. Policy marking: DOI/저자/venue가 충분한 항목은 `STRUCTURED_PARSE`, 부족한 항목은 `LLM_REQUIRED`와 `PENDING`으로 표시한다.
6. Metadata enrichment: DOI가 있으면 외부 API로 venue, ISSN, abstract 등을 보강한다.
7. Deduplication: DOI 우선, DOI가 없으면 정규화된 title + year + first author로 병합한다.
8. Provenance: 공식 홈페이지 source URL과 원문 HTML은 항상 저장한다.

## Extension points

- 대학별 extractor는 `UniversityExtractor<T>`를 구현한다.
- 공통 연구실 타입은 `ExtractedLab`이다.
- 공통 논문 타입은 `ExtractedPublication`이다.
- 새 대학 추가 시 `src/crawl/extractors/{university}/` 하위에 extractor와 fixture 테스트를 추가하고 lab extractor는 `UNIVERSITY_LAB_EXTRACTORS`, publication extractor는 `UNIVERSITY_PUBLICATION_EXTRACTORS` provider에 등록한다.
- 새 데이터 타입을 추가할 때는 identity key와 중복 저장 방지 전략을 먼저 정의한다.

## Current persistence

현재 Nest 런타임은 `PgCrawlRecordRepository`를 사용해 PostgreSQL에 저장한다.

테스트에서는 필요에 따라 `InMemoryCrawlRecordRepository`를 직접 사용할 수 있다. 향후 ORM으로 이전하더라도 `CrawlRecordRepository` 인터페이스를 유지한다.

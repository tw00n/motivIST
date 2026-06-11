# ARCHITECTURE.md

## 개요

motivIST는 과학기술특성화대학 공식 홈페이지에서 대학/학과/연구실/교수진 정보를 수집해, 향후 지원동기 작성용 지식베이스로 정리하는 시스템이다.

현재 구현된 범위는 `backend/`의 Nest.js 기반 크롤링 MVP다. `frontend/`는 아직 비어 있다.

## Backend 구조

```text
backend/
  src/
    app.module.ts
    cli/
      crawl.ts
    crawl/
      crawl.module.ts
      crawl.service.ts
      fetcher.service.ts
      robots.service.ts
      extractor-registry.service.ts
      crawl.constants.ts
      types/
        crawl.types.ts
      repositories/
        crawl-record.repository.ts
        in-memory-crawl-record.repository.ts
      seeds/
        crawl-sources.ts
      extractors/
        university-extractor.interface.ts
        dgist/
          dgist.extractor.ts
          dgist-lab.extractor.ts
          dgist.types.ts
  database/
    schema.sql
```

## Crawl flow

1. CLI 또는 service가 `CrawlService.crawlUniversity(universityCode)`를 호출한다.
2. `DEFAULT_CRAWL_SOURCES`에서 대학 코드와 일치하는 seed를 고른다.
3. `RobotsService`가 robots.txt 허용 여부를 확인한다.
4. `FetcherService`가 HTML, title, textContent, statusCode, contentType, checksum, fetchedAt을 만든다.
5. `CrawlRecordRepository.savePage()`가 원문 페이지 레코드를 저장한다.
6. `ExtractorRegistryService`가 대학 코드에 맞는 extractor를 찾는다.
7. extractor가 `ExtractedLab[]`를 반환한다.
8. `CrawlRecordRepository.saveLabs()`가 추출 결과를 저장한다.
9. page 상태를 `PARSED`로 갱신한다.

## Data model

### Crawled page

- `id`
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

PostgreSQL 초안은 `backend/database/schema.sql`의 `crawled_pages` 테이블에 있다.

### Extracted lab

- `id`
- `crawledPageId`
- `universityCode`
- `departmentName`
- `labNameKo`
- `labNameEn`
- `professorName`
- `researchTopics`
- `labUrl`
- `sourceUrl`
- `extractedAt`

PostgreSQL 초안은 `backend/database/schema.sql`의 `extracted_labs` 테이블에 있다.

## Extension points

- 대학별 extractor는 `UniversityExtractor<T>`를 구현한다.
- 공통 연구실 타입은 `ExtractedLab`를 사용한다.
- DGIST 전용 결과 타입은 `ExtractedDgistLab extends ExtractedLab`로 정의했다.
- 새 대학 추가 시 `src/crawl/extractors/{university}/` 하위에 extractor와 fixture 테스트를 추가하고 `UNIVERSITY_EXTRACTORS` provider에 등록한다.

## Current persistence

아직 DB/ORM은 없다. 현재 Nest 런타임은 `InMemoryCrawlRecordRepository`를 사용한다.

향후 PostgreSQL 구현은 같은 `CrawlRecordRepository` 인터페이스를 구현하면 된다.

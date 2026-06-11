# ARCHITECTURE.md

## 개요

motivIST는 DGIST, KAIST, GIST, UNIST 등 과학기술특성화대학의 공식 홈페이지 정보를 수집해 지원동기 작성용 지식베이스로 정리하는 시스템이다.

현재 구현 범위는 `backend/`의 Nest.js 기반 크롤링 MVP다.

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
3. 기본값은 robots.txt 확인 없이 진행한다.
4. `--respect-robots` 또는 `respectRobotsTxt: true`가 지정되면 `RobotsService`가 robots.txt 허용 여부를 확인한다.
5. `FetcherService`가 HTML, title, textContent, statusCode, contentType, checksum, fetchedAt을 만든다.
6. 네트워크/TLS 오류가 발생하면 `FetcherService`가 짧은 retry/backoff를 수행한다.
7. `CrawlRecordRepository.savePage()`가 원문 페이지 레코드를 저장한다.
8. `ExtractorRegistryService`가 대학 코드에 맞는 extractor를 찾는다.
9. extractor가 구조화된 결과를 반환한다.
10. 저장소가 추출 결과를 저장하고 page 상태를 `PARSED`로 갱신한다.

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

### Extracted publication

- `id`
- `crawledPageId`
- `universityCode`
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
- `sourceUrl`
- `extractedAt`

PostgreSQL 초안은 `backend/database/schema.sql`의 `extracted_publications` 테이블에 있다.

## 논문/출판 수집 전략

논문과 출판물은 연구실 목록과 같은 단일 extractor로 처리하지 않는다. 먼저 공식 홈페이지 내부에서 교수, 연구진, 연구실, 연구소 페이지를 발견하고, 각 페이지에서 publication 후보를 추출하는 2단계 구조가 적합하다.

1. Entity discovery: 교수, 연구진, 연구실, 연구소 URL을 찾는다.
2. Source expansion: 각 entity 페이지에서 `Publications`, `논문`, `Research`, `성과`, `Selected Papers` 링크를 찾는다.
3. Publication extraction: 제목, 저자, 연도, venue, DOI, URL을 추출한다.
4. Metadata enrichment: DOI가 있으면 외부 API로 venue, ISSN, abstract 등을 보강한다.
5. Deduplication: DOI 우선, DOI가 없으면 정규화된 title + year + first author로 병합한다.
6. Provenance: 공식 홈페이지 source URL과 원문 HTML은 항상 저장한다.

## Extension points

- 대학별 extractor는 `UniversityExtractor<T>`를 구현한다.
- 공통 연구실 타입은 `ExtractedLab`이다.
- 공통 논문 타입은 `ExtractedPublication`이다.
- 새 대학 추가 시 `src/crawl/extractors/{university}/` 하위에 extractor와 fixture 테스트를 추가하고 `UNIVERSITY_EXTRACTORS` provider에 등록한다.

## Current persistence

아직 DB/ORM은 없다. 현재 Nest 런타임은 `InMemoryCrawlRecordRepository`를 사용한다.

향후 PostgreSQL 구현은 같은 `CrawlRecordRepository` 인터페이스를 구현하면 된다.

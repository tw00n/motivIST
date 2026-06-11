# DECISIONS.md

## 2026-06-11: Cheerio 우선 사용

- DGIST 인공지능전공 연구실 seed 페이지는 서버 HTML에 연구실 정보가 포함되어 있어 Playwright 없이 Cheerio로 파싱한다.
- JavaScript 렌더링이 필요한 페이지가 확인될 때만 Playwright 기반 fetcher를 추가한다.

## 2026-06-11: 대학별 extractor 분리

- 공통 인터페이스는 `UniversityExtractor<T>`로 둔다.
- 대학별 구현은 `src/crawl/extractors/{university}/` 하위에 둔다.
- DGIST 구현도 공통 `ExtractedLab` 형태를 반환하게 해 KAIST/GIST/UNIST 확장을 쉽게 한다.

## 2026-06-11: DB/ORM 도입 보류

- 현재 저장소에는 DB/ORM 설정이 없다.
- MVP에서는 `CrawlRecordRepository` 인터페이스와 인메모리 구현을 먼저 둔다.
- PostgreSQL DDL 초안은 `backend/database/schema.sql`에 기록한다.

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

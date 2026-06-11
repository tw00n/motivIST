# DECISIONS.md

## 2026-06-11: Cheerio 우선 사용

- DGIST 인공지능전공 연구실 seed 페이지는 서버 HTML에 연구실 정보가 포함되어 있어 Playwright 없이 Cheerio로 파싱한다.
- JavaScript 렌더링이 필요한 대학/페이지가 확인될 때만 Playwright 기반 fetcher를 추가한다.

## 2026-06-11: 대학별 extractor 분리

- 공통 인터페이스는 `UniversityExtractor<T>`로 둔다.
- 대학별 구현은 `src/crawl/extractors/{university}/` 하위에 둔다.
- DGIST 구현도 공통 `ExtractedLab` 형태를 반환하게 해 KAIST/GIST/UNIST 확장을 쉽게 한다.

## 2026-06-11: DB/ORM 도입 보류

- 현재 저장소에는 DB/ORM 설정이 없었다.
- MVP에서는 `CrawlRecordRepository` 인터페이스와 인메모리 구현을 먼저 두고, PostgreSQL DDL 초안을 `backend/database/schema.sql`에 기록했다.
- 다음 단계에서 TypeORM, Prisma, Drizzle 중 하나를 선택해 실제 repository 구현과 migration을 추가한다.

## 2026-06-11: seed URL은 코드 설정으로 관리

- MVP seed는 `backend/src/crawl/seeds/crawl-sources.ts`에 둔다.
- URL을 extractor 내부에 하드코딩하지 않는다.
- 향후 운영에서는 DB seed 또는 별도 설정 파일로 이전한다.

## 2026-06-11: robots/TLS/User-Agent는 source 단위 옵션

- `RobotsService`는 robots.txt를 확인하고 `CrawlService`는 기본적으로 이를 존중하도록 설계했다.
- DGIST 사이트는 Node TLS 체인 검증에서 문제가 발생해 DGIST seed에 `allowInsecureTls: true`를 명시했다.
- DGIST 사이트는 긴 crawler UA를 403으로 차단해 DGIST seed에 짧은 `Mozilla/5.0` UA를 명시했다.
- robots fetch가 실패하면 MVP에서는 허용으로 처리한다. 운영 전 fail-open/fail-closed 정책을 다시 결정해야 한다.

## 2026-06-11: 수동 검증용 robots override 제공

- CLI에 `--ignore-robots` 플래그를 추가했다.
- `npm run crawl:dgist:dev`는 개발 검증용이며, 운영/반복 수집에서는 사용 여부를 별도로 판단해야 한다.

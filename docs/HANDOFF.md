# HANDOFF.md

## 현재 상태

- 저장소 루트는 git 저장소로 초기화되어 있고 현재 브랜치는 `main`이다. 아직 첫 커밋 전 상태다.
- `backend/`와 `frontend/`는 빈 디렉터리였고, 이번 작업에서 `backend/` 아래에 최소 Nest.js 백엔드 MVP를 새로 구성했다.
- DB/ORM 설정은 아직 없다. PostgreSQL 전제 DDL은 `backend/database/schema.sql`에 추가했고, 런타임은 `CrawlRecordRepository` 인터페이스와 인메모리 구현을 사용한다.

## 이번에 완료한 작업

- Nest.js 기반 `CrawlModule` 1차 MVP 추가.
- `CrawlService`, `FetcherService`, `RobotsService`, `ExtractorRegistryService` 추가.
- 대학별 확장을 위한 `UniversityExtractor<T>` 공통 인터페이스 추가.
- DGIST 인공지능전공 연구실 페이지 전용 extractor 추가.
- 원문 페이지와 연구실 추출 결과 타입 및 저장소 인터페이스 추가.
- DGIST seed URL을 `DEFAULT_CRAWL_SOURCES`에서 관리하도록 구성.
- 수동 실행 CLI와 npm scripts 추가.
- PostgreSQL용 초안 테이블 DDL 추가.
- Jest 테스트 3종 추가: DGIST extractor, FetcherService, CrawlService 흐름.

## 변경된 주요 파일

- `backend/package.json`
- `.gitignore`
- `.ignore`
- `backend/src/app.module.ts`
- `backend/src/cli/crawl.ts`
- `backend/src/crawl/crawl.module.ts`
- `backend/src/crawl/crawl.service.ts`
- `backend/src/crawl/fetcher.service.ts`
- `backend/src/crawl/robots.service.ts`
- `backend/src/crawl/extractor-registry.service.ts`
- `backend/src/crawl/types/crawl.types.ts`
- `backend/src/crawl/extractors/university-extractor.interface.ts`
- `backend/src/crawl/extractors/dgist/dgist-lab.extractor.ts`
- `backend/src/crawl/seeds/crawl-sources.ts`
- `backend/database/schema.sql`
- `backend/test/fixtures/dgist-ai-labs.sample.html`

## 실행 방법

```bash
cd backend
npm install
npm run crawl:dgist
```

개발 검증 중 robots 확인을 우회해야 할 때만 다음을 사용한다.

```bash
cd backend
npm run crawl:dgist:dev
```

범용 형태:

```bash
cd backend
npm run crawl -- --university=DGIST
npm run crawl -- --university=DGIST --ignore-robots
```

## 테스트 방법

```bash
cd backend
npm test
npm run build
```

2026-06-11 기준 확인 결과:

- `npm test`: 3개 suite, 4개 test 통과
- `npm run build`: TypeScript 빌드 통과
- `npm run crawl:dgist`: DGIST seed 1개 페이지 fetch, 연구실 19건 추출 확인

## 현재 구현 한계

- DB/ORM 연결은 아직 없다. 현재는 인메모리 저장소이며 프로세스 종료 시 데이터가 사라진다.
- `backend/database/schema.sql`은 PostgreSQL DDL 초안일 뿐 migration 도구와 연결되어 있지 않다.
- DGIST extractor는 DGIST 인공지능전공 연구실 페이지의 현재 DOM 구조(`.laboratory_info`)에 우선 맞춰져 있다.
- robots.txt fetch가 TLS/네트워크 상태에 따라 실패하면 MVP 정책상 허용으로 처리한다. DGIST robots.txt는 확인 가능할 때 `User-agent: *`에 대해 `/`를 disallow한다.
- DGIST 사이트는 Node TLS 체인 검증에서 `SELF_SIGNED_CERT_IN_CHAIN` 문제가 발생해 seed에 `allowInsecureTls: true`를 명시했다.
- DGIST 사이트는 긴 crawler User-Agent를 403으로 차단해 seed에 짧은 `Mozilla/5.0` UA를 명시했다.
- `npm audit --omit=dev` 기준 moderate 취약점 3건이 남아 있다. Nest 11 강제 업데이트는 breaking change 가능성이 있어 보류했다.

## DGIST 크롤링에서 추가로 확인해야 할 URL

- `https://www.dgist.ac.kr/kor/sub03_02_07_02.do`: 인공지능전공 연구실 seed
- `https://www.dgist.ac.kr/prog/peopleProfsr/ai/sub02_01/list.do`: 인공지능전공 교수 목록
- `https://www.dgist.ac.kr/prog/peopleProfsr/eecs/sub02_01/list.do`: 전기전자컴퓨터공학과 교수진
- `https://www.dgist.ac.kr/kor/sub03_02_08.do`: 학제학과 인공지능전공 교육 페이지

## 다음 PC에서 이어서 해야 할 작업

- 원격 GitHub 저장소 연결 및 push 상태 확인.
- PostgreSQL 연결 방식 결정(TypeORM, Prisma, Drizzle 중 하나) 후 `CrawlRecordRepository` 실제 구현 추가.
- `backend/database/schema.sql`을 migration으로 전환.
- DGIST 교수진 페이지 extractor 추가.
- seed URL을 TS 파일에서 DB seed 또는 설정 파일로 옮길지 결정.
- robots 정책을 운영 환경에서 fail-open으로 둘지 fail-closed로 둘지 확정.
- crawl queue, rate limit, retry/backoff, checksum 기반 변경 감지 저장 로직 추가.
- npm audit 결과 점검 및 Nest 버전 업그레이드 계획 수립.

## 주의해야 할 설계 결정

- 공통 crawler 모듈은 대학에 종속되지 않고, 대학별 구현은 `src/crawl/extractors/{university}/` 하위에 둔다.
- extractor는 HTML 문자열과 source URL만 받아 구조화 결과를 반환하도록 순수 함수에 가깝게 유지한다.
- Playwright는 아직 도입하지 않았다. 현재 DGIST seed 페이지는 Cheerio로 정적 HTML 파싱이 가능하다.
- 원문 저장과 추출 결과 저장은 `CrawlRecordRepository` 인터페이스 뒤에 숨겨 DB/ORM 교체를 쉽게 한다.
- robots, TLS, UA 예외는 source 단위 `fetchOptions`에 둔다.

## KAIST/GIST/UNIST 확장 계획

- 각 대학별 seed를 `DEFAULT_CRAWL_SOURCES` 또는 향후 DB seed에 추가한다.
- `UniversityExtractor<ExtractedLab>`를 구현하는 `KaistLabExtractor`, `GistLabExtractor`, `UnistLabExtractor`를 추가한다.
- `CrawlModule`의 `UNIVERSITY_EXTRACTORS` provider 배열에 새 extractor를 등록한다.
- 각 대학 공식 페이지 fixture를 별도로 두고 extractor 테스트를 추가한다.

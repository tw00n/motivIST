# ROADMAP.md

## 1차 MVP

- Nest.js 기반 CrawlModule 구성
- DGIST 인공지능전공 연구실 페이지 seed 수집
- DGIST 연구실 정보 추출
- 원문 HTML, textContent, checksum 저장 구조 정의
- PostgreSQL 영속 저장소 연결
- 크롤링 실행 시각과 fetch/parse/extract 시각 저장
- 자동 수집/사람 확인/LLM 분석 필요 여부를 구분하는 crawl policy 도입
- 랩 데이터 identity key와 upsert 기반 중복 방지
- DGIST 공식 교수 상세 페이지 publication seed 수집
- DGIST publication 후보 추출과 PostgreSQL upsert 저장
- publication identity key와 중복 방지
- Jest fixture 기반 extractor 테스트

## 다음 단계: DGIST 교수/연구진 확장

- DGIST 교수 목록 seed 추가
- 교수 상세 페이지 extractor 추가
- 교수 이름, 소속, 직위, 이메일, 연구분야, 홈페이지 URL 추출
- 연구실 extractor 결과와 교수 entity 연결

## 다음 단계: 논문/출판 수집

- 교수 상세 페이지와 연구실 홈페이지에서 publication 링크 발견
- publication source별 자동 수집 가능성, 사람 확인 필요성, LLM 분석 필요성 분류
- DGIST 교수/연구진/연구소 목록에서 상세 publication source 자동 확장
- DOI가 없는 publication 후보의 저자/venue/title 경계 LLM 보강
- manual review item과 analysis job 처리 workflow 추가
- 외부 메타데이터 API를 이용한 보강 파이프라인 추가

## 다음 단계: 저장소/운영화

- 현재 `pg` 직접 구현 유지 또는 PostgreSQL ORM 선택
- migration 도입
- seed URL DB 관리
- queue, delay, retry/backoff, checksum 변경 감지 구현

## 다음 단계: 다른 대학 확장

- KAIST/GIST/UNIST seed 추가
- 대학별 lab/professor/publication extractor 추가
- 대학별 fixture 테스트 추가

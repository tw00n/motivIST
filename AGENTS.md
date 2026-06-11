# AGENTS.md

## 프로젝트 개요
이 프로젝트는 DGIST를 포함한 GIST, UNIST, KAIST 대학 정보 크롤링 및 지식베이스 구축 시스템이다.
목표는 학생 생활기록부를 바탕으로 대학별 지원동기 작성에 활용할 수 있는 데이터를 수집·정리하는 것이다.

## 기술 스택
- Backend: Nest.js
- Database: PostgreSQL
- Crawler: Playwright 또는 Cheerio 기반
- Repository: GitHub
- 우선 대상: DGIST
- 이후 대상: GIST, UNIST, KAIST

## Codex 작업 시작 규칙
작업을 시작할 때 반드시 다음 파일을 먼저 읽는다.

1. docs/HANDOFF.md
2. docs/ROADMAP.md
3. docs/ARCHITECTURE.md
4. docs/DECISIONS.md

그 다음 `git status`, 최근 커밋, 현재 브랜치를 확인한 뒤 작업을 시작한다.

## Codex 작업 종료 규칙
작업을 마치기 전에 반드시 docs/HANDOFF.md를 갱신한다.

HANDOFF.md에는 다음을 기록한다.

- 이번에 완료한 작업
- 변경된 주요 파일
- 남은 문제
- 다음 PC에서 이어서 해야 할 작업
- 실행/테스트 명령
- 주의해야 할 설계 결정

## 개발 규칙
- 크롤러 코드는 대상 사이트별로 분리한다.
- 데이터 구조 변경 시 docs/ARCHITECTURE.md에 반영한다.
- 중요한 설계 변경은 docs/DECISIONS.md에 기록한다.
- 기능 구현 후 가능한 경우 테스트 또는 최소 실행 검증을 수행한다.
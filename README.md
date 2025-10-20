# 쉬운 운영 LoBo-01

LoBo 프로젝트의 Node.js 마이그레이션 버전입니다.

## 프로젝트 구조

```
lobo-01/
├── server/                 # Express 백엔드
│   ├── routes/            # API 라우트
│   ├── controllers/       # 비즈니스 로직
│   ├── models/            # 데이터베이스 모델
│   ├── middleware/        # 커스텀 미들웨어
│   ├── utils/             # 유틸리티 함수
│   ├── config/            # 설정 파일
│   │   └── database.js   # DB 연결 설정
│   └── index.js           # 서버 진입점
├── client/                 # React 프론트엔드
│   ├── public/            # 정적 파일
│   ├── src/               # React 소스 코드
│   └── package.json       # 클라이언트 의존성
├── shared/                 # 공유 모듈
│   ├── types/             # 공유 타입 정의
│   └── schemas/           # 공유 검증 스키마
├── scripts/                # 마이그레이션 스크립트
│   ├── backup-database.js    # 데이터베이스 백업 스크립트
│   ├── restore-database.js   # 데이터베이스 복원 스크립트
│   └── verify-database.js    # 데이터베이스 검증 스크립트
├── lobo-backup-2025-10-19.sql  # DB 백업 파일
├── MIGRATION-GUIDE.md      # 마이그레이션 가이드
├── ENV-SETUP.md            # 환경 설정 가이드
├── .env.example            # 환경 변수 템플릿
├── .gitignore              # Git 무시 파일 목록
└── package.json            # 루트 의존성
```

## 기술 스택

### 백엔드
- Node.js 20
- Express.js
- PostgreSQL (pg)
- express-session, bcrypt, JWT
- helmet, cors, morgan

### 프론트엔드
- React 18
- React Router 6
- Axios
- Create React App

## 설치 및 설정

### 1. 전체 의존성 설치

루트와 클라이언트 모든 의존성 설치:

```bash
npm run install:all
```

또는 개별 설치:

```bash
npm install          # 루트 (서버) 의존성
cd client && npm install  # 클라이언트 의존성
```

### 2. 환경 변수 설정

`.env.example` 파일을 복사하여 `.env` 파일을 생성:

```bash
cp .env.example .env
```

필요한 환경 변수:
- `DB_HOST`: 데이터베이스 호스트
- `DB_PORT`: 데이터베이스 포트 (기본: 5432)
- `DB_NAME`: 데이터베이스 이름
- `DB_USER`: 데이터베이스 사용자
- `DB_PASSWORD`: 데이터베이스 비밀번호

자세한 설정은 `ENV-SETUP.md`를 참조하세요.

## 마이그레이션 가이드

### 데이터베이스 복원

기존 LoBo 프로젝트의 백업 파일을 복원:

```bash
npm run restore
```

### 데이터베이스 검증

복원된 데이터베이스를 검증:

```bash
npm run verify
```

### 데이터베이스 백업

현재 데이터베이스를 백업:

```bash
npm run backup
```

자세한 마이그레이션 절차는 `MIGRATION-GUIDE.md`를 참조하세요.

## 실행

### 개발 모드

서버와 클라이언트를 동시에 실행 (권장):

```bash
npm run dev
```

- 서버: http://localhost:5000
- 클라이언트: http://localhost:3000

### 서버만 실행

```bash
npm run server        # 프로덕션 모드
npm run server:dev    # 개발 모드 (nodemon)
```

### 클라이언트만 실행

```bash
npm run client
```

### 프로덕션 모드

```bash
npm run client:build  # 클라이언트 빌드
npm start             # 서버 실행 (빌드된 클라이언트 제공)
```

## 사용 가능한 명령어

| 명령어 | 설명 |
|--------|------|
| `npm start` | 서버 실행 (프로덕션) |
| `npm run dev` | 개발 모드 (서버 + 클라이언트) |
| `npm run server` | 서버만 실행 |
| `npm run server:dev` | 서버 개발 모드 (nodemon) |
| `npm run client` | 클라이언트만 실행 |
| `npm run client:build` | 클라이언트 빌드 |
| `npm run backup` | 데이터베이스 백업 |
| `npm run restore` | 데이터베이스 복원 |
| `npm run verify` | 데이터베이스 검증 |
| `npm run install:all` | 전체 의존성 설치 |

## API 엔드포인트

### 현재 활성화된 엔드포인트

- `GET /api/health` - 서버 상태 확인
- `GET /api` - API 정보

### 구현 예정

- `/api/users` - 사용자 관리
- `/api/agents` - 에이전트 관리
- `/api/conversations` - 대화 관리
- `/api/groups` - 그룹 채팅
- `/api/documents` - 문서 관리

## 다음 단계

1. ✅ 프로젝트 구조 생성 완료
2. ✅ 데이터베이스 백업 파일 추가 완료
3. ✅ 마이그레이션 스크립트 생성 완료
4. 🔄 원본 소스 코드 통합 (진행 중)
   - 서버 측 라우트 및 컨트롤러
   - 클라이언트 측 컴포넌트 및 페이지
   - 공유 타입 및 스키마
5. 📋 데이터베이스 복원 및 검증
6. 📋 전체 기능 테스트

## 데이터베이스 구조

백업 파일에는 다음 주요 테이블들이 포함되어 있습니다:

- **사용자**: users, sessions
- **에이전트**: agents, agent_stats, character_speaking_patterns
- **대화**: conversations, messages, message_reactions
- **그룹 채팅**: group_chats, group_chat_members, group_chat_messages, group_chat_agents
- **문서**: documents
- **조직**: organizations, organization_categories
- **기타**: response_templates, relationship_tones, scenario_summaries 등

## 문제 해결

### 데이터베이스 연결 실패
- `.env` 파일의 데이터베이스 설정 확인
- PostgreSQL 서버 실행 상태 확인
- 방화벽 설정 확인

### 복원 실패
- PostgreSQL 버전 호환성 확인 (16.x 권장)
- 데이터베이스 권한 확인
- 로그 파일에서 상세 오류 확인

### 포트 충돌
- 포트 5000 (서버) 또는 3000 (클라이언트)이 이미 사용 중인지 확인
- `.env` 파일에서 PORT 변경 가능

## 라이선스

ISC

## 지원

문제가 발생하면 이슈를 등록하거나 관리자에게 문의하세요.

# 🚀 LoBo 프로젝트 완전 분리 가이드

이 가이드는 현재 LoBo 프로젝트를 완전히 새로운 Replit 프로젝트로 분리하는 방법을 단계별로 안내합니다.

## 📋 개요

- **목적**: 원본 프로젝트와 완전히 독립된 새 프로젝트 생성
- **포함 사항**: 모든 코드, 데이터베이스 (스키마 + 데이터), 설정
- **소요 시간**: 약 15-20분
- **난이도**: ⭐⭐☆☆☆ (중간)

## ✅ 사전 준비

현재 프로젝트에서 이미 완료된 작업:
- ✅ 데이터베이스 전체 백업 완료 (5.79 MB)
- ✅ 복원 스크립트 준비 완료
- ✅ 검증 스크립트 준비 완료

## 📝 단계별 진행 방법

### **1단계: 백업 파일 다운로드** (현재 프로젝트)

1. 왼쪽 파일 탐색기에서 `database-migration` 폴더 찾기
2. `lobo-backup-2025-10-19.sql` 파일 우클릭
3. **"Download"** 클릭하여 컴퓨터에 저장

### **2단계: 새 Replit 프로젝트 생성**

1. Replit 홈페이지 (https://replit.com) 접속
2. **"Create Repl"** 버튼 클릭
3. Template: **"Node.js"** 선택
4. Title: `LoBo-New` (또는 원하는 이름)
5. **"Create Repl"** 클릭

### **3단계: 코드 복사** (자동화 옵션)

#### 옵션 A: Git 사용 (권장)

**현재 프로젝트에서:**
```bash
# Git 저장소 초기화 (아직 안했다면)
git init
git add .
git commit -m "LoBo 프로젝트 백업"
```

**새 프로젝트에서:**
```bash
# 현재 프로젝트의 Git URL 사용
git clone <현재_프로젝트_Git_URL> .
```

#### 옵션 B: 파일 직접 복사

1. 현재 프로젝트의 모든 파일을 ZIP으로 다운로드
2. 새 프로젝트에 업로드 및 압축 해제

**또는 주요 폴더만 복사:**
```bash
# 복사할 폴더/파일 목록:
- client/
- server/
- shared/
- locales/
- uploads/
- package.json
- tsconfig.json
- vite.config.ts
- tailwind.config.ts
- drizzle.config.ts
- postcss.config.js
- components.json
```

### **4단계: PostgreSQL 데이터베이스 생성** (새 프로젝트)

1. 왼쪽 패널에서 **"Tools"** 클릭
2. **"PostgreSQL"** 아이콘 클릭
3. **"Create a database"** 버튼 클릭
4. 몇 초 기다리면 자동으로 생성됨
5. `DATABASE_URL` 환경 변수 자동 설정 확인

### **5단계: 환경 변수 설정** (새 프로젝트)

왼쪽 패널에서 **Secrets (🔒)** 클릭 후:

#### OPENAI_API_KEY 추가
- Key: `OPENAI_API_KEY`
- Value: `sk-...` (OpenAI API 키)

#### SESSION_SECRET 추가
```bash
# 터미널에서 실행하여 랜덤 키 생성
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
- Key: `SESSION_SECRET`  
- Value: 위에서 생성된 랜덤 문자열

자세한 내용은 `ENV-SETUP.md` 참고

### **6단계: 백업 파일 업로드** (새 프로젝트)

1. 새 프로젝트에 `database-migration` 폴더 생성
2. 1단계에서 다운로드한 `lobo-backup-2025-10-19.sql` 업로드
   - 파일을 `database-migration` 폴더로 드래그 앤 드롭

### **7단계: 의존성 설치** (새 프로젝트)

터미널에서:
```bash
npm install
```

### **8단계: 데이터베이스 복원** (새 프로젝트)

터미널에서:
```bash
node restore-database.js lobo-backup-2025-10-19.sql
```

예상 출력:
```
🔵 LoBo 데이터베이스 복원 시작...
✅ 백업 파일 발견: database-migration/lobo-backup-2025-10-19.sql
📊 데이터베이스 연결 정보 확인 완료
⏳ 복원 진행 중...
✅ 복원 완료!
```

### **9단계: 데이터 검증** (새 프로젝트)

터미널에서:
```bash
node verify-database.js
```

주요 테이블 레코드 수가 표시됩니다:
```
✅ users: XXX 레코드
✅ agents: XXX 레코드
✅ conversations: XXX 레코드
✅ messages: XXX 레코드
✅ documents: XXX 레코드
```

### **10단계: 애플리케이션 시작** (새 프로젝트)

터미널에서:
```bash
npm run dev
```

서버가 시작되면 브라우저에서 자동으로 열립니다.

## ✅ 완료 확인 체크리스트

분리가 성공적으로 완료되었는지 확인:

- [ ] 새 프로젝트가 정상적으로 실행됨
- [ ] 로그인 가능
- [ ] 기존 대화 내역 확인됨
- [ ] 에이전트 목록 표시됨
- [ ] 새 대화 생성 가능
- [ ] 문서 업로드 가능
- [ ] AI 응답 정상 작동

## 🎯 분리 완료 후

이제 두 프로젝트는 완전히 독립적입니다:

### 원본 프로젝트
- 기존 데이터베이스 유지
- 기존 환경 변수 사용
- 독립적으로 운영 가능

### 새 프로젝트
- 복사된 데이터베이스 (분리 시점의 스냅샷)
- 새로운 환경 변수
- 완전히 독립적으로 운영 가능

**중요**: 분리 후 두 프로젝트는 서로 영향을 주지 않습니다. 한쪽을 수정해도 다른 쪽에는 영향이 없습니다.

## 🔧 문제 해결

### 데이터베이스 복원 실패
```bash
# DATABASE_URL 확인
echo $DATABASE_URL

# PostgreSQL 재생성
# Tools > PostgreSQL > 기존 DB 삭제 후 재생성
```

### OpenAI API 오류
```bash
# API 키 확인
[ ! -z "$OPENAI_API_KEY" ] && echo "설정됨" || echo "미설정"

# Secrets에서 OPENAI_API_KEY 재확인
```

### 세션 오류
```bash
# SESSION_SECRET 재생성
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
# 출력된 값을 Secrets에 추가
```

### 의존성 오류
```bash
# package-lock.json 삭제 후 재설치
rm package-lock.json
npm install
```

## 📞 지원

문제가 계속되면:
1. `verify-database.js` 실행하여 데이터 상태 확인
2. 터미널 오류 메시지 확인
3. 환경 변수 설정 재확인 (`ENV-SETUP.md` 참고)

## 🎉 완료!

축하합니다! LoBo 프로젝트가 성공적으로 분리되었습니다.

이제 두 개의 독립적인 프로젝트를 운영할 수 있습니다:
- **원본**: 프로덕션/메인 환경
- **새 프로젝트**: 개발/테스트 환경 또는 별도 배포

---

**작성일**: 2025-10-19  
**버전**: 1.0  
**백업 파일**: `lobo-backup-2025-10-19.sql` (5.79 MB)

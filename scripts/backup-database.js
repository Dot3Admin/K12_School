require('dotenv').config();
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

const timestamp = new Date().toISOString().split('T')[0];
const backupFile = path.join(__dirname, '..', `lobo-backup-${timestamp}.sql`);

const dbConfig = {
  host: process.env.DB_HOST || process.env.PGHOST || 'localhost',
  port: process.env.DB_PORT || process.env.PGPORT || 5432,
  database: process.env.DB_NAME || process.env.PGDATABASE || 'lobo_db',
  user: process.env.DB_USER || process.env.PGUSER,
  password: process.env.DB_PASSWORD || process.env.PGPASSWORD
};

console.log('='.repeat(60));
console.log('LoBo 데이터베이스 백업 시작');
console.log('='.repeat(60));

if (!dbConfig.user || !dbConfig.password) {
  console.error('❌ 오류: 데이터베이스 인증 정보가 설정되지 않았습니다.');
  console.error('   .env 파일에서 DB_USER, DB_PASSWORD를 확인하세요.');
  process.exit(1);
}

console.log(`\n데이터베이스 정보:`);
console.log(`  호스트: ${dbConfig.host}`);
console.log(`  포트: ${dbConfig.port}`);
console.log(`  데이터베이스: ${dbConfig.database}`);
console.log(`  사용자: ${dbConfig.user}`);
console.log(`\n백업 파일: ${backupFile}\n`);

const pgDumpCommand = `PGPASSWORD="${dbConfig.password}" pg_dump -h ${dbConfig.host} -p ${dbConfig.port} -U ${dbConfig.user} -d ${dbConfig.database} -F p -f "${backupFile}"`;

console.log('백업 중...');

exec(pgDumpCommand, (error, stdout, stderr) => {
  if (error) {
    console.error(`\n❌ 백업 실패: ${error.message}`);
    
    if (stderr) {
      console.error(`\n상세 오류:\n${stderr}`);
    }
    
    console.error('\n문제 해결 방법:');
    console.error('  1. PostgreSQL이 설치되어 있는지 확인');
    console.error('  2. 데이터베이스 서버가 실행 중인지 확인');
    console.error('  3. 데이터베이스 연결 정보가 올바른지 확인');
    console.error('  4. pg_dump가 시스템 PATH에 있는지 확인');
    
    process.exit(1);
  }

  if (fs.existsSync(backupFile)) {
    const stats = fs.statSync(backupFile);
    const fileSizeInKB = (stats.size / 1024).toFixed(2);
    
    console.log('\n' + '='.repeat(60));
    console.log('✅ 백업 완료!');
    console.log('='.repeat(60));
    console.log(`\n백업 파일: ${backupFile}`);
    console.log(`파일 크기: ${fileSizeInKB} KB`);
    console.log(`\n백업 일시: ${new Date().toLocaleString('ko-KR')}\n`);
  } else {
    console.error('\n❌ 백업 파일이 생성되지 않았습니다.');
    process.exit(1);
  }
});

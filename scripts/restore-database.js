require('dotenv').config();
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const backupFile = path.join(__dirname, '..', 'lobo-backup-2025-10-19.sql');

const dbConfig = {
  host: process.env.DB_HOST || process.env.PGHOST || 'localhost',
  port: process.env.DB_PORT || process.env.PGPORT || 5432,
  database: process.env.DB_NAME || process.env.PGDATABASE || 'lobo_db',
  user: process.env.DB_USER || process.env.PGUSER,
  password: process.env.DB_PASSWORD || process.env.PGPASSWORD
};

console.log('='.repeat(60));
console.log('LoBo 데이터베이스 복원');
console.log('='.repeat(60));

if (!fs.existsSync(backupFile)) {
  console.error(`\n❌ 오류: 백업 파일을 찾을 수 없습니다.`);
  console.error(`   예상 위치: ${backupFile}`);
  console.error('\n다음을 확인하세요:');
  console.error('  1. lobo-backup-2025-10-19.sql 파일이 프로젝트 루트에 있는지');
  console.error('  2. 파일 이름이 정확한지');
  process.exit(1);
}

if (!dbConfig.user || !dbConfig.password) {
  console.error('\n❌ 오류: 데이터베이스 인증 정보가 설정되지 않았습니다.');
  console.error('   .env 파일에서 DB_USER, DB_PASSWORD를 확인하세요.');
  process.exit(1);
}

const fileSizeInKB = (fs.statSync(backupFile).size / 1024).toFixed(2);

console.log(`\n데이터베이스 정보:`);
console.log(`  호스트: ${dbConfig.host}`);
console.log(`  포트: ${dbConfig.port}`);
console.log(`  데이터베이스: ${dbConfig.database}`);
console.log(`  사용자: ${dbConfig.user}`);
console.log(`\n백업 파일: ${backupFile}`);
console.log(`파일 크기: ${fileSizeInKB} KB\n`);

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

console.log('⚠️  경고: 이 작업은 기존 데이터베이스를 완전히 대체합니다.');
console.log('   기존 데이터가 있다면 먼저 백업하세요. (npm run backup)\n');

rl.question('계속하시겠습니까? (yes/no): ', (answer) => {
  rl.close();

  if (answer.toLowerCase() !== 'yes' && answer.toLowerCase() !== 'y') {
    console.log('\n복원이 취소되었습니다.');
    process.exit(0);
  }

  console.log('\n복원 중...');
  console.log('(이 작업은 1-2분 정도 소요될 수 있습니다)\n');

  const psqlCommand = `PGPASSWORD="${dbConfig.password}" psql -h ${dbConfig.host} -p ${dbConfig.port} -U ${dbConfig.user} -d ${dbConfig.database} -f "${backupFile}"`;

  exec(psqlCommand, (error, stdout, stderr) => {
    if (error) {
      console.error(`\n❌ 복원 실패: ${error.message}`);
      
      if (stderr) {
        const errorLines = stderr.split('\n').filter(line => 
          line.includes('ERROR') || line.includes('FATAL')
        );
        if (errorLines.length > 0) {
          console.error(`\n주요 오류:\n${errorLines.join('\n')}`);
        }
      }
      
      console.error('\n문제 해결 방법:');
      console.error('  1. PostgreSQL 클라이언트(psql)가 설치되어 있는지 확인');
      console.error('  2. 데이터베이스가 생성되어 있는지 확인');
      console.error('  3. 사용자가 적절한 권한을 가지고 있는지 확인');
      console.error('  4. 데이터베이스 서버가 실행 중인지 확인');
      
      process.exit(1);
    }

    console.log('\n' + '='.repeat(60));
    console.log('✅ 복원 완료!');
    console.log('='.repeat(60));
    console.log(`\n복원 일시: ${new Date().toLocaleString('ko-KR')}`);
    console.log('\n다음 단계:');
    console.log('  1. 데이터베이스 검증: npm run verify');
    console.log('  2. 애플리케이션 실행: npm start\n');

    if (stderr) {
      const warnings = stderr.split('\n').filter(line => 
        !line.includes('ERROR') && !line.includes('FATAL') && line.trim()
      );
      if (warnings.length > 0) {
        console.log('주의사항:');
        console.log('일부 경고 메시지가 있었지만 복원은 성공했습니다.');
        console.log('자세한 내용은 로그를 확인하세요.\n');
      }
    }
  });
});

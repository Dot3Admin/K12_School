require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || process.env.PGHOST || 'localhost',
  port: process.env.DB_PORT || process.env.PGPORT || 5432,
  database: process.env.DB_NAME || process.env.PGDATABASE || 'lobo_db',
  user: process.env.DB_USER || process.env.PGUSER,
  password: process.env.DB_PASSWORD || process.env.PGPASSWORD
});

const expectedTables = [
  'users',
  'agents',
  'agent_stats',
  'conversations',
  'messages',
  'message_reactions',
  'group_chats',
  'group_chat_members',
  'group_chat_messages',
  'group_chat_agents',
  'group_chat_user_agent_settings',
  'documents',
  'organizations',
  'organization_categories',
  'sessions',
  'response_templates',
  'character_speaking_patterns',
  'relationship_tones',
  'tone_application_logs',
  'scenario_summaries',
  'recommended_characters',
  'qa_improvement_comments',
  'disclaimer_history',
  'conversation_template_history',
  'debate_topics',
  'unified_chats',
  'chat_messages',
  'chat_participants'
];

async function verifyDatabase() {
  console.log('='.repeat(60));
  console.log('LoBo 데이터베이스 검증');
  console.log('='.repeat(60));

  try {
    const client = await pool.connect();
    console.log('\n✅ 데이터베이스 연결 성공\n');

    console.log('테이블 확인 중...\n');

    const tableQuery = `
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `;

    const result = await client.query(tableQuery);
    const actualTables = result.rows.map(row => row.table_name);

    console.log(`발견된 테이블: ${actualTables.length}개`);
    console.log(`예상 테이블: ${expectedTables.length}개\n`);

    const missingTables = expectedTables.filter(table => !actualTables.includes(table));
    const extraTables = actualTables.filter(table => !expectedTables.includes(table));

    if (missingTables.length > 0) {
      console.log('⚠️  누락된 테이블:');
      missingTables.forEach(table => console.log(`  - ${table}`));
      console.log('');
    }

    if (extraTables.length > 0) {
      console.log('ℹ️  추가 테이블 (예상에 없음):');
      extraTables.forEach(table => console.log(`  - ${table}`));
      console.log('');
    }

    console.log('테이블별 레코드 수:\n');

    const tableStats = [];
    for (const tableName of actualTables) {
      try {
        const countResult = await client.query(`SELECT COUNT(*) FROM ${tableName}`);
        const count = parseInt(countResult.rows[0].count);
        tableStats.push({ table: tableName, count });
      } catch (err) {
        tableStats.push({ table: tableName, count: 'ERROR' });
      }
    }

    tableStats.sort((a, b) => {
      if (a.count === 'ERROR') return 1;
      if (b.count === 'ERROR') return -1;
      return b.count - a.count;
    });

    const maxTableNameLength = Math.max(...tableStats.map(s => s.table.length));
    tableStats.forEach(({ table, count }) => {
      const paddedTable = table.padEnd(maxTableNameLength);
      const countStr = count === 'ERROR' ? '오류' : count.toLocaleString();
      console.log(`  ${paddedTable}  :  ${countStr} 레코드`);
    });

    console.log('\n외래 키 제약조건 확인 중...\n');

    const fkQuery = `
      SELECT 
        tc.table_name, 
        kcu.column_name,
        ccu.table_name AS foreign_table_name,
        ccu.column_name AS foreign_column_name
      FROM information_schema.table_constraints AS tc 
      JOIN information_schema.key_column_usage AS kcu
        ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
      JOIN information_schema.constraint_column_usage AS ccu
        ON ccu.constraint_name = tc.constraint_name
        AND ccu.table_schema = tc.table_schema
      WHERE tc.constraint_type = 'FOREIGN KEY'
      ORDER BY tc.table_name;
    `;

    const fkResult = await client.query(fkQuery);
    console.log(`발견된 외래 키: ${fkResult.rows.length}개\n`);

    console.log('인덱스 확인 중...\n');

    const indexQuery = `
      SELECT 
        tablename,
        indexname,
        indexdef
      FROM pg_indexes
      WHERE schemaname = 'public'
      ORDER BY tablename, indexname;
    `;

    const indexResult = await client.query(indexQuery);
    console.log(`발견된 인덱스: ${indexResult.rows.length}개\n`);

    client.release();

    console.log('='.repeat(60));
    if (missingTables.length === 0) {
      console.log('✅ 모든 테이블이 정상적으로 확인되었습니다!');
    } else {
      console.log('⚠️  일부 테이블이 누락되었습니다.');
      console.log('   복원을 다시 실행하거나 백업 파일을 확인하세요.');
    }
    console.log('='.repeat(60));
    console.log('');

  } catch (error) {
    console.error('\n❌ 검증 실패:', error.message);
    
    if (error.code === 'ECONNREFUSED') {
      console.error('\n데이터베이스 서버에 연결할 수 없습니다.');
      console.error('  1. PostgreSQL 서버가 실행 중인지 확인');
      console.error('  2. 호스트와 포트가 올바른지 확인');
    } else if (error.code === '28P01') {
      console.error('\n인증 실패.');
      console.error('  사용자 이름 또는 비밀번호가 올바르지 않습니다.');
    } else if (error.code === '3D000') {
      console.error('\n데이터베이스가 존재하지 않습니다.');
      console.error('  먼저 데이터베이스를 생성하세요.');
    }
    
    process.exit(1);
  } finally {
    await pool.end();
  }
}

verifyDatabase();

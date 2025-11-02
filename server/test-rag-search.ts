import { searchDocumentChunks } from './documentProcessor';

async function testRAGSearch() {
  console.log('='.repeat(80));
  console.log('RAG Hybrid Search Test');
  console.log('='.repeat(80));
  
  const testQueries = [
    { query: '파리 메트로', description: 'Korean query about Paris Metro' },
    { query: 'Paris Metro', description: 'English query about Paris Metro' },
    { query: 'Abbesses 역은 어디에 있나요?', description: 'Korean query about Abbesses station' },
    { query: 'metro stations', description: 'English general query' },
  ];
  
  const agentId = 587; // From the database query results
  
  for (const test of testQueries) {
    console.log(`\n${'='.repeat(80)}`);
    console.log(`Test Query: "${test.query}"`);
    console.log(`Description: ${test.description}`);
    console.log('-'.repeat(80));
    
    const results = await searchDocumentChunks(agentId, test.query, 3);
    
    console.log(`\nResults: ${results.length} chunks found`);
    
    if (results.length > 0) {
      results.forEach((chunk, idx) => {
        console.log(`\n[${idx + 1}] Chunk ID: ${chunk.id}, Score: ${chunk.score?.toFixed(3) || 'N/A'}`);
        console.log(`    Keyword Score: ${chunk.keywordScore?.toFixed(3) || 'N/A'}`);
        console.log(`    Semantic Score: ${chunk.semanticScore?.toFixed(3) || 'N/A'}`);
        console.log(`    Content Preview: ${chunk.content.substring(0, 100)}...`);
      });
    } else {
      console.log('    ❌ No results found!');
    }
  }
  
  console.log(`\n${'='.repeat(80)}`);
  console.log('Test Complete');
  console.log('='.repeat(80));
  
  process.exit(0);
}

testRAGSearch().catch((error) => {
  console.error('Test failed:', error);
  process.exit(1);
});

/**
 * 단일 라인 마크다운 표를 다중 라인 GFM 표로 변환
 * 
 * 입력 예: "5) 비교 표: | 종교 | 음악 | |---|---| | 기독교 | 찬송가 |"
 * 출력 예: "5) 비교 표:\n| 종교 | 음악 |\n|---|---|\n| 기독교 | 찬송가 |"
 */
export function normalizeInlineTables(content: string): string {
  if (!content || !content.includes('|')) {
    return content;
  }

  // 라벨 패턴: 숫자) 텍스트: 또는 단어: 뒤에 바로 표가 오는 경우
  const labelPattern = /(\d+\)[^|]*?표[^|]*?:|[가-힣]+\s*:)\s*(\|[\s\S]*?)(?=\n\n|\n[^\|]|$)/g;
  
  let result = content;
  const matches = Array.from(content.matchAll(labelPattern));
  
  for (const match of matches) {
    const label = match[1];
    const tableContent = match[2];
    
    // 표 내용을 행으로 분리
    const normalized = normalizeTableContent(tableContent.trim());
    if (normalized) {
      result = result.replace(match[0], `${label}\n${normalized}`);
    }
  }
  
  return result;
}

/**
 * 표 내용을 파싱하여 정규화된 다중 라인 표로 변환
 */
function normalizeTableContent(tableContent: string): string | null {
  // 모든 셀 추출: |로 둘러싸인 내용
  const cellPattern = /\|([^|]+)\|/g;
  const allMatches = Array.from(tableContent.matchAll(cellPattern));
  
  if (allMatches.length === 0) {
    return null;
  }
  
  // 각 매치에서 셀 내용 추출 (trim)
  const cells = allMatches.map(m => m[1].trim());
  
  // 구분선 행 찾기 (대시만 있는 셀)
  const separatorIndex = cells.findIndex(cell => /^[-–—\s]+$/.test(cell));
  
  if (separatorIndex === -1) {
    // 구분선이 없으면 표로 간주하지 않음
    return null;
  }
  
  // 컬럼 수는 첫 번째 행(헤더)의 셀 개수
  // separatorIndex 이전의 모든 셀이 헤더
  const headerCells = cells.slice(0, separatorIndex);
  const colCount = headerCells.length;
  
  if (colCount === 0) {
    return null;
  }
  
  // 행들 구성
  const rows: string[] = [];
  
  // 헤더 행
  rows.push('| ' + headerCells.join(' | ') + ' |');
  
  // 구분선 행 (정규화)
  rows.push('| ' + Array(colCount).fill('---').join(' | ') + ' |');
  
  // 나머지 데이터 행들 (separatorIndex 이후)
  const dataCells = cells.slice(separatorIndex + 1);
  
  for (let i = 0; i < dataCells.length; i += colCount) {
    const rowCells = dataCells.slice(i, i + colCount);
    if (rowCells.length === colCount) {
      rows.push('| ' + rowCells.join(' | ') + ' |');
    }
  }
  
  return rows.join('\n');
}

/**
 * 대체 방법: 파이프 블록 전체를 감지하고 변환
 * 라벨이 없는 경우에도 작동
 */
export function normalizeStandaloneTables(content: string): string {
  if (!content || !content.includes('|')) {
    return content;
  }

  // 연속된 파이프 블록 찾기: | ... | | ... | 형태
  const blockPattern = /(\|[^|\n]+\|)(\s+\|[^|\n]+\|)+/g;
  
  let result = content;
  const matches = Array.from(content.matchAll(blockPattern));
  
  for (const match of matches) {
    const block = match[0];
    
    // 각 | ... | 단위로 분리
    const segments = Array.from(block.matchAll(/\|([^|]+)\|/g));
    const cells = segments.map(s => s[1].trim());
    
    // 구분선 찾기
    const separatorIndex = cells.findIndex(cell => /^[-–—\s]+$/.test(cell));
    
    if (separatorIndex === -1) continue;
    
    const headerCells = cells.slice(0, separatorIndex);
    const colCount = headerCells.length;
    
    if (colCount === 0) continue;
    
    const rows: string[] = [];
    rows.push('| ' + headerCells.join(' | ') + ' |');
    rows.push('| ' + Array(colCount).fill('---').join(' | ') + ' |');
    
    const dataCells = cells.slice(separatorIndex + 1);
    for (let i = 0; i < dataCells.length; i += colCount) {
      const rowCells = dataCells.slice(i, i + colCount);
      if (rowCells.length === colCount) {
        rows.push('| ' + rowCells.join(' | ') + ' |');
      }
    }
    
    result = result.replace(block, rows.join('\n'));
  }
  
  return result;
}

/**
 * 통합 함수: 두 방법 모두 시도
 */
export function preprocessMarkdownTables(content: string): string {
  if (!content || !content.includes('|')) {
    return content;
  }
  
  // 1. 라벨이 있는 표 처리
  let result = normalizeInlineTables(content);
  
  // 2. 독립적인 표 블록 처리
  result = normalizeStandaloneTables(result);
  
  return result;
}

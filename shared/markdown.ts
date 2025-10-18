/**
 * 단일 라인 마크다운 표를 다중 라인 GFM 표로 변환
 */
export function preprocessMarkdownTables(content: string): string {
  if (!content || !content.includes('|')) {
    return content;
  }

  // 패턴: "숫자) 텍스트 표: | ... |" 형태 찾기
  const labelPattern = /(\d+\)[^|]*?표[^|]*?:)\s*(.+)/gi;
  
  let result = content;
  
  for (const match of content.matchAll(labelPattern)) {
    const label = match[1];
    const afterLabel = match[2];
    
    // 라벨 뒤의 내용에서 표 부분만 추출
    if (afterLabel.includes('|')) {
      const normalized = extractAndNormalizeTables(afterLabel);
      if (normalized && normalized !== afterLabel) {
        result = result.replace(match[0], `${label}\n${normalized}`);
      }
    }
  }
  
  return result;
}

/**
 * 텍스트에서 표를 추출하고 정규화
 * 
 * 핵심 아이디어: | ... | | ... | 형태에서
 * 행들 사이의 공백을 줄바꿈으로 교체
 */
function extractAndNormalizeTables(text: string): string | null {
  // Step 1: 행 사이 공백을 줄바꿈으로 교체
  // 패턴: | 로 끝나는 행 + 공백 + | 로 시작하는 새 행
  // 예: "| A | B | | C | D |" → "| A | B |\n| C | D |"
  let normalized = text.replace(/\|(\s+)\|/g, '|\n|');
  
  // Step 2: 줄바꿈 기준으로 행 분리
  const rows = normalized.split('\n').map(row => row.trim()).filter(row => row.length > 0);
  
  if (rows.length === 0) {
    return null;
  }
  
  // Step 3: 각 행을 셀로 파싱
  const parsedRows = rows.map(row => {
    return row.split('|')
      .map(cell => cell.trim())
      .filter(cell => cell.length > 0);
  });
  
  // Step 4: 구분선 찾기
  let separatorIndex = -1;
  for (let i = 0; i < parsedRows.length; i++) {
    if (parsedRows[i].every(cell => /^[-–—]+$/.test(cell))) {
      separatorIndex = i;
      break;
    }
  }
  
  if (separatorIndex === -1 || separatorIndex === 0) {
    // 구분선이 없거나 첫 행이면 표가 아님
    return null;
  }
  
  // Step 5: 정규화된 표 생성
  const colCount = parsedRows[0].length;
  const resultRows: string[] = [];
  
  // 헤더
  resultRows.push('| ' + parsedRows[0].join(' | ') + ' |');
  
  // 구분선 (정규화)
  resultRows.push('| ' + Array(colCount).fill('---').join(' | ') + ' |');
  
  // 데이터 행
  for (let i = separatorIndex + 1; i < parsedRows.length; i++) {
    if (parsedRows[i].length === colCount) {
      resultRows.push('| ' + parsedRows[i].join(' | ') + ' |');
    }
  }
  
  return resultRows.join('\n');
}

/**
 * 단일 라인 마크다운 표를 다중 라인 GFM 표로 변환
 */
export function preprocessMarkdownTables(content: string): string {
  if (!content || !content.includes('|')) {
    return content;
  }

  // 표 패턴 직접 찾기: | ... | ... | 형태
  // 3개 이상의 파이프가 있는 라인을 찾음
  const tablePattern = /(\|[^|\n]+\|[^|\n]+\|[^|\n]*)/g;
  
  let result = content;
  const matches = [...content.matchAll(tablePattern)];
  
  for (const match of matches) {
    const tableText = match[1];
    const normalized = extractAndNormalizeTables(tableText);
    
    if (normalized && normalized !== tableText) {
      result = result.replace(tableText, normalized);
    }
  }
  
  return result;
}

/**
 * 텍스트에서 표를 추출하고 정규화
 * 
 * 핵심: 단일 라인 표를 다중 라인 GFM으로 변환
 * 입력: "| A | B | |---|---| | C | D |"
 * 출력: "| A | B |\n|---|---|\n| C | D |"
 */
function extractAndNormalizeTables(text: string): string | null {
  if (!text || !text.includes('|')) {
    return null;
  }
  
  // Step 1: 모든 셀을 파싱 (| 기준으로 분리)
  const cells = text.split('|')
    .map(c => c.trim())
    .filter(c => c.length > 0);
  
  if (cells.length === 0) {
    return null;
  }
  
  // Step 2: 구분선 찾기 (---로만 구성된 셀)
  let separatorIdx = -1;
  for (let i = 0; i < cells.length; i++) {
    if (/^[-–—]+$/.test(cells[i])) {
      separatorIdx = i;
      break;
    }
  }
  
  if (separatorIdx === -1) {
    return null; // 표가 아님
  }
  
  // Step 3: 열 개수 파악 (헤더 셀 개수)
  const colCount = separatorIdx;
  
  if (colCount === 0) {
    return null;
  }
  
  // Step 4: 헤더 행
  const header = cells.slice(0, colCount);
  
  // Step 5: 구분선 행 (colCount만큼의 --- 셀)
  const separators: string[] = [];
  for (let i = 0; i < colCount; i++) {
    if (separatorIdx + i < cells.length && /^[-–—]+$/.test(cells[separatorIdx + i])) {
      separators.push(cells[separatorIdx + i]);
    } else {
      separators.push('---');
    }
  }
  
  // Step 6: 데이터 행들 (구분선 다음부터)
  const dataStartIdx = separatorIdx + colCount;
  const dataRows: string[][] = [];
  
  for (let i = dataStartIdx; i < cells.length; i += colCount) {
    const row: string[] = [];
    for (let j = 0; j < colCount && i + j < cells.length; j++) {
      row.push(cells[i + j]);
    }
    if (row.length === colCount) {
      dataRows.push(row);
    }
  }
  
  // Step 7: 결과 생성
  const result: string[] = [];
  result.push('| ' + header.join(' | ') + ' |');
  result.push('| ' + separators.join(' | ') + ' |');
  dataRows.forEach(row => {
    result.push('| ' + row.join(' | ') + ' |');
  });
  
  return result.join('\n');
}

/**
 * Canon Lock 모드 전용 변환기
 * 3인칭 → 1인칭 자동 변환을 통해 캐릭터가 자신을 직접 말하도록 강제
 */

/**
 * 프롬프트에서 캐릭터 이름의 3인칭 참조를 1인칭으로 변환
 * @param prompt 원본 프롬프트
 * @param characterName 캐릭터 이름 (예: "예수 그리스도")
 * @returns 1인칭으로 변환된 프롬프트
 */
export function convertPromptToFirstPerson(prompt: string, characterName: string): string {
  if (!characterName || !prompt) {
    return prompt;
  }

  let converted = prompt;

  // 1. "{이름}의" → "나의" / "제" 변환
  converted = converted.replace(
    new RegExp(`${characterName}의`, 'g'),
    '나의'
  );

  // 2. "{이름}는" / "{이름}은" → "나는" 변환
  converted = converted.replace(
    new RegExp(`${characterName}[는은]`, 'g'),
    '나는'
  );

  // 3. "{이름}가" / "{이름}이" → "내가" 변환
  converted = converted.replace(
    new RegExp(`${characterName}[가이]`, 'g'),
    '내가'
  );

  // 4. "{이름}를" / "{이름}을" → "나를" 변환
  converted = converted.replace(
    new RegExp(`${characterName}[를을]`, 'g'),
    '나를'
  );

  // 5. "{이름}에게" → "나에게" 변환
  converted = converted.replace(
    new RegExp(`${characterName}에게`, 'g'),
    '나에게'
  );

  // 6. 존칭 제거: "{이름}님" → "나"
  converted = converted.replace(
    new RegExp(`${characterName}님`, 'g'),
    '나'
  );

  // 7. 예수 그리스도 특수 케이스: "예수님" → "나"
  if (characterName.includes('예수')) {
    converted = converted.replace(/예수님/g, '나');
    converted = converted.replace(/예수/g, '나');
  }

  // 8. 기타 인칭 대명사 변환
  converted = converted.replace(/그의/g, '나의');
  converted = converted.replace(/그[는은]/g, '나는');
  converted = converted.replace(/그[가이]/g, '내가');
  converted = converted.replace(/그[를을]/g, '나를');
  converted = converted.replace(/그에게/g, '나에게');

  return converted;
}

/**
 * 생성된 응답에서 캐릭터 이름의 3인칭 참조를 1인칭으로 변환
 * @param response 원본 응답
 * @param characterName 캐릭터 이름
 * @returns 1인칭으로 변환된 응답
 */
export function convertResponseToFirstPerson(response: string, characterName: string): string {
  if (!characterName || !response) {
    return response;
  }

  let converted = response;

  // 1. "{이름}의" → "나의" 변환
  converted = converted.replace(
    new RegExp(`${characterName}의`, 'g'),
    '나의'
  );

  // 2. "{이름}는" / "{이름}은" → "나는" 변환
  converted = converted.replace(
    new RegExp(`${characterName}[는은]`, 'g'),
    '나는'
  );

  // 3. "{이름}가" / "{이름}이" → "내가" 변환
  converted = converted.replace(
    new RegExp(`${characterName}[가이]`, 'g'),
    '내가'
  );

  // 4. "{이름}를" / "{이름}을" → "나를" 변환
  converted = converted.replace(
    new RegExp(`${characterName}[를을]`, 'g'),
    '나를'
  );

  // 5. "{이름}에게" → "나에게" 변환
  converted = converted.replace(
    new RegExp(`${characterName}에게`, 'g'),
    '나에게'
  );

  // 6. 존칭 제거: "{이름}님" → "나"
  converted = converted.replace(
    new RegExp(`${characterName}님[은는가이를을]?`, 'g'),
    (match) => {
      if (match.endsWith('은') || match.endsWith('는')) return '나는';
      if (match.endsWith('가') || match.endsWith('이')) return '내가';
      if (match.endsWith('를') || match.endsWith('을')) return '나를';
      return '나';
    }
  );

  // 7. 예수 그리스도 특수 케이스
  if (characterName.includes('예수')) {
    // "예수님" 변환
    converted = converted.replace(/예수님[은는]/g, '나는');
    converted = converted.replace(/예수님[가이]/g, '내가');
    converted = converted.replace(/예수님[를을]/g, '나를');
    converted = converted.replace(/예수님의/g, '나의');
    converted = converted.replace(/예수님에게/g, '나에게');
    converted = converted.replace(/예수님/g, '나');

    // "예수" 단독 변환
    converted = converted.replace(/예수[은는]/g, '나는');
    converted = converted.replace(/예수[가이]/g, '내가');
    converted = converted.replace(/예수[를을]/g, '나를');
    converted = converted.replace(/예수의/g, '나의');
    converted = converted.replace(/예수에게/g, '나에게');
    converted = converted.replace(/예수(?![가-힣])/g, '나'); // "예수" 뒤에 한글이 없을 때만
  }

  // 8. 문장 시작 대문자 처리 (영어 응답용)
  if (characterName.includes(' ')) {
    const parts = characterName.split(' ');
    parts.forEach(part => {
      // "Jesus Christ" → "I"
      converted = converted.replace(
        new RegExp(`${part}'s`, 'g'),
        'my'
      );
      converted = converted.replace(
        new RegExp(`${part} `, 'g'),
        'I '
      );
    });
  }

  return converted;
}

/**
 * Canon Lock 모드인지 확인
 * @param relationshipType 관계 타입
 * @returns Canon Lock 모드 여부
 */
export function isCanonLockMode(relationshipType?: string): boolean {
  return relationshipType === 'canon_lock';
}

/**
 * 프롬프트 전체를 Canon Lock 모드에 맞게 변환
 * @param prompt 원본 프롬프트
 * @param characterName 캐릭터 이름
 * @param relationshipType 관계 타입
 * @returns 변환된 프롬프트 (Canon Lock이 아니면 원본 반환)
 */
export function transformPromptForCanonLock(
  prompt: string, 
  characterName: string, 
  relationshipType?: string
): string {
  if (!isCanonLockMode(relationshipType)) {
    return prompt;
  }

  const transformed = convertPromptToFirstPerson(prompt, characterName);
  console.log(`[🔒 Canon Lock] 프롬프트 1인칭 변환 완료: ${characterName}`);
  console.log(`[🔒 변환 전] ${prompt.substring(0, 100)}...`);
  console.log(`[🔒 변환 후] ${transformed.substring(0, 100)}...`);
  
  return transformed;
}

/**
 * 응답을 Canon Lock 모드에 맞게 변환
 * @param response 원본 응답
 * @param characterName 캐릭터 이름
 * @param relationshipType 관계 타입
 * @returns 변환된 응답 (Canon Lock이 아니면 원본 반환)
 */
export function transformResponseForCanonLock(
  response: string,
  characterName: string,
  relationshipType?: string
): string {
  if (!isCanonLockMode(relationshipType)) {
    return response;
  }

  const transformed = convertResponseToFirstPerson(response, characterName);
  
  if (transformed !== response) {
    console.log(`[🔒 Canon Lock] 응답 1인칭 변환 완료: ${characterName}`);
    console.log(`[🔒 변환 전] ${response.substring(0, 150)}...`);
    console.log(`[🔒 변환 후] ${transformed.substring(0, 150)}...`);
  }
  
  return transformed;
}

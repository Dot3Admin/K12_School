// 🤝 관계 매트릭스 자동 생성 시스템
// OpenAI를 활용하여 챗봇 간의 관계를 자동으로 생성하고 관리

import { generateStructuredResponse } from "./openai";
import { 
  RelationshipMatrix, 
  RelationshipEdge, 
  relationshipMatrixSchema 
} from "@shared/schema";
import { relationshipMatrixCache } from "./cache";

export interface CharacterInfo {
  name: string;
  description?: string;
}

// 🎭 관계 매트릭스 생성을 위한 JSON Schema
const RELATIONSHIP_MATRIX_JSON_SCHEMA = {
  type: "array",
  items: {
    type: "object",
    properties: {
      from: { type: "string", description: "발화자 챗봇 이름" },
      to: { type: "string", description: "청자 챗봇 이름" },
      relation: { type: "string", description: "관계 설명 (예: '스승과 제자', '동료 제자')" },
      tone: { type: "string", description: "말투/호칭 규칙 (예: '항상 존댓말, 존칭 주님')" }
    },
    required: ["from", "to", "relation", "tone"],
    additionalProperties: false
  }
};

// 🎯 시스템 프롬프트 템플릿 (엄격한 규칙 포함)
function generateSystemPrompt(): string {
  return `당신은 "관계 매트릭스 생성기"입니다. 아래 캐릭터들의 역사적/문화적/종교적 관계를 분석하여
대화 시 사용해야 할 **호칭/말투/태도**까지 포함한 관계 그래프를 JSON으로 출력합니다.

⚠️ STRICT 규칙:
- 예수님 포함 시: 제자들은 반드시 존댓말과 "주님", "스승님" 등의 존칭 사용 (누락 금지)
- 제자↔제자: 형제처럼 친근한 말투 허용
- 관계가 불명확하면 "정중한 동료"로 설정
- JSON 외 임의 텍스트 출력 금지
- 모든 캐릭터 조합에 대해 관계를 정의해야 함

중요한 관계 패턴:
1. 스승-제자 관계: 제자는 반드시 존댓말과 존칭 사용
2. 동료 관계: 상호 존중하는 정중한 말투
3. 친구 관계: 친근하되 예의를 지키는 말투
4. 역사적 인물들: 실제 역사적 관계를 반영

출력은 반드시 유효한 JSON Array 형식이어야 합니다.`;
}

// 🎯 사용자 프롬프트 생성
function generateUserPrompt(characters: CharacterInfo[]): string {
  const characterList = characters
    .map(c => `- ${c.name}: ${c.description || ''}`)
    .join('\n');

  return `캐릭터 목록:
${characterList}

출력 형식(JSON Array of edges):
[
  {"from":"예수","to":"베드로","relation":"스승과 제자","tone":"항상 존댓말, 존칭 '주님'"},
  {"from":"베드로","to":"요한","relation":"동료 제자","tone":"친근한 반말"},
  ...
]

위 캐릭터들 간의 모든 관계를 정의해주세요. 특히 예수님이 포함된 경우 제자들의 존칭 사용을 반드시 포함시키세요.`;
}

// 🎭 기본 폴백 매트릭스 생성
function generateFallbackMatrix(characters: CharacterInfo[]): RelationshipMatrix {
  console.log(`[🎭 관계 인식] 폴백 매트릭스 생성 - ${characters.length}개 캐릭터`);
  
  const fallbackMatrix: RelationshipMatrix = [];
  
  for (let i = 0; i < characters.length; i++) {
    for (let j = 0; j < characters.length; j++) {
      if (i !== j) {
        fallbackMatrix.push({
          from: characters[i].name,
          to: characters[j].name,
          relation: "정중한 동료",
          tone: "존중·정중, 호칭은 역할명"
        });
      }
    }
  }
  
  return fallbackMatrix;
}

// 🔍 이름 정규화 함수
function normalizeCharacterName(name: string): string {
  return name.trim().toLowerCase()
    .replace(/예수님/g, '예수')
    .replace(/예수 그리스도/g, '예수')
    .replace(/christ/gi, '예수')
    .replace(/jesus/gi, '예수');
}

// 🔍 완전성 검증 (모든 관계 조합이 있는지 확인)
function validateCompleteness(matrix: RelationshipMatrix, characters: CharacterInfo[]): boolean {
  const expectedCount = characters.length * (characters.length - 1);
  
  if (matrix.length < expectedCount) {
    console.log(`[🎭 관계 인식] 완전성 검증 실패: ${matrix.length}/${expectedCount} 관계`);
    return false;
  }
  
  // 중복 제거 및 정규화
  const normalizedMatrix = new Map<string, RelationshipEdge>();
  
  for (const edge of matrix) {
    const fromNorm = normalizeCharacterName(edge.from);
    const toNorm = normalizeCharacterName(edge.to);
    const key = `${fromNorm}::${toNorm}`;
    
    if (!normalizedMatrix.has(key)) {
      normalizedMatrix.set(key, {
        from: edge.from.trim(),
        to: edge.to.trim(),
        relation: edge.relation.trim(),
        tone: edge.tone.trim()
      });
    }
  }
  
  console.log(`[🎭 관계 인식] 완전성 검증: ${normalizedMatrix.size}/${expectedCount} 고유 관계`);
  return normalizedMatrix.size >= expectedCount;
}

// 🔍 중복 제거 함수
function deduplicateMatrix(matrix: RelationshipMatrix): RelationshipMatrix {
  const deduplicatedMap = new Map<string, RelationshipEdge>();
  
  for (const edge of matrix) {
    const fromNorm = normalizeCharacterName(edge.from);
    const toNorm = normalizeCharacterName(edge.to);
    const key = `${fromNorm}::${toNorm}`;
    
    if (!deduplicatedMap.has(key)) {
      deduplicatedMap.set(key, {
        from: edge.from.trim(),
        to: edge.to.trim(),
        relation: edge.relation.trim(),
        tone: edge.tone.trim()
      });
    }
  }
  
  return Array.from(deduplicatedMap.values());
}

// 🔍 예수-제자 관계 강화된 검증
function validateJesusRelationships(matrix: RelationshipMatrix, characters: CharacterInfo[]): boolean {
  const jesusVariants = ['예수', 'jesus'];
  
  // 예수님이 포함되어 있는지 확인
  const jesusCharacter = characters.find(char => 
    jesusVariants.some(variant => normalizeCharacterName(char.name).includes(variant))
  );
  
  if (!jesusCharacter) {
    return true; // 예수님이 없으면 검증 통과
  }
  
  console.log(`[🎭 관계 인식] 예수님 캐릭터 발견: ${jesusCharacter.name}`);
  
  // 모든 제자들이 예수님께 적절한 존칭을 사용하는지 확인
  const discipleToJesusEdges = matrix.filter(edge => {
    const toNorm = normalizeCharacterName(edge.to);
    const fromNorm = normalizeCharacterName(edge.from);
    return jesusVariants.some(variant => toNorm.includes(variant)) && 
           !jesusVariants.some(variant => fromNorm.includes(variant));
  });
  
  let validRespectCount = 0;
  const respectfulTerms = ['주님', '스승님', '스승', '존댓말', '존칭'];
  
  for (const edge of discipleToJesusEdges) {
    const tone = edge.tone.toLowerCase();
    const hasRespect = respectfulTerms.some(term => tone.includes(term));
    
    if (hasRespect) {
      validRespectCount++;
    } else {
      console.log(`[🎭 관계 인식] 존칭 누락: ${edge.from} → ${edge.to}: "${edge.tone}"`);
    }
  }
  
  const isValid = validRespectCount === discipleToJesusEdges.length && discipleToJesusEdges.length > 0;
  console.log(`[🎭 관계 인식] 예수-제자 관계 검증: ${validRespectCount}/${discipleToJesusEdges.length} - ${isValid ? '통과' : '실패'}`);
  
  return isValid;
}

// 🎯 메인 관계 매트릭스 생성 함수 (캐시 적용)
export async function generateRelationshipMatrix(
  characters: CharacterInfo[],
  options: {
    retryOnFailure?: boolean;
    maxRetries?: number;
    groupChatId: number; // 필수로 변경
    useCache?: boolean;
  }
): Promise<RelationshipMatrix> {
  
  const { retryOnFailure = true, maxRetries = 1, groupChatId, useCache = true } = options;
  
  // groupChatId 검증
  if (!groupChatId || groupChatId <= 0) {
    throw new Error("groupChatId는 양수여야 합니다. 채팅방 간 캐시 오염을 방지하기 위해 필수입니다.");
  }
  
  try {
    console.log(`[🎭 관계 인식] 매트릭스 생성 시작 - ${characters.length}개 캐릭터`);
    
    if (characters.length < 2) {
      console.log(`[🎭 관계 인식] 캐릭터가 부족하여 빈 매트릭스 반환`);
      return [];
    }

    // 캐시 확인
    if (useCache) {
      const characterNames = characters.map(c => c.name);
      const cachedMatrix = relationshipMatrixCache.get(groupChatId, characterNames);
      
      if (cachedMatrix) {
        console.log(`[🎭 관계 인식] 캐시에서 매트릭스 조회 성공 - ${cachedMatrix.length}개 관계`);
        return cachedMatrix;
      }
    }
    
    const systemPrompt = generateSystemPrompt();
    const userPrompt = generateUserPrompt(characters);
    
    let lastError: any;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        console.log(`[🎭 관계 인식] 생성 시도 ${attempt + 1}/${maxRetries + 1}`);
        
        const matrix = await generateStructuredResponse<RelationshipMatrix>(
          systemPrompt,
          userPrompt,
          relationshipMatrixSchema,
          RELATIONSHIP_MATRIX_JSON_SCHEMA,
          "RelationshipMatrix",
          400
        );
        
        console.log(`[🎭 관계 인식] 매트릭스 생성 완료 - ${matrix.length}개 관계`);
        
        // 완전성 검증
        const isComplete = validateCompleteness(matrix, characters);
        if (!isComplete && attempt < maxRetries && retryOnFailure) {
          console.log(`[🎭 관계 인식] 완전성 검증 실패, 재시도`);
          continue;
        }
        
        // 예수-제자 관계 검증  
        const isValid = validateJesusRelationships(matrix, characters);
        if (!isValid && attempt < maxRetries && retryOnFailure) {
          console.log(`[🎭 관계 인식] 예수-제자 관계 검증 실패, 재시도`);
          continue;
        }
        
        // 중복 제거 및 정규화된 매트릭스 반환
        const deduplicatedMatrix = deduplicateMatrix(matrix);
        console.log(`[🎭 관계 인식] 중복 제거 완료: ${matrix.length} → ${deduplicatedMatrix.length}개 관계`);
        
        // 캐시에 저장
        if (useCache) {
          const characterNames = characters.map(c => c.name);
          relationshipMatrixCache.set(groupChatId, characterNames, deduplicatedMatrix);
        }
        
        return deduplicatedMatrix;
        
      } catch (error) {
        lastError = error;
        console.error(`[🎭 관계 인식] 시도 ${attempt + 1} 실패:`, error);
        
        if (attempt >= maxRetries) {
          break;
        }
      }
    }
    
    // 모든 시도 실패 시 폴백
    console.log(`[🎭 관계 인식] 모든 시도 실패, 폴백 매트릭스 사용`);
    return generateFallbackMatrix(characters);
    
  } catch (error: any) {
    console.error(`[🎭 관계 인식] 매트릭스 생성 완전 실패:`, error);
    return generateFallbackMatrix(characters);
  }
}

// 🎯 관계 매트릭스를 시스템 프롬프트용 텍스트로 변환
export function formatMatrixForPrompt(matrix: RelationshipMatrix): string {
  if (matrix.length === 0) {
    return `🤝 관계 매트릭스: (빈 관계)`;
  }
  
  const formatted = matrix
    .map(edge => `  ${edge.from} → ${edge.to}: ${edge.relation} (${edge.tone})`)
    .join('\n');
    
  return `🤝 관계 매트릭스:
${formatted}

MANDATORY:
- 위 관계를 반드시 반영해 대화 작성
- 예수님 포함 시 제자들은 존칭("주님","스승님") 사용
- 제자끼리는 친근체 허용
- 서로의 이전 발언을 인용·반응 (나열식 금지)`;
}
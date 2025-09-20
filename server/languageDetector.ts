// 🌍 에이전트 언어 감지 시스템
// "외국어 사용자" 관계에서 사용할 언어를 자동 감지합니다.

export interface LanguageInfo {
  code: string;
  name: string;
  instruction: string;
}

export const SUPPORTED_LANGUAGES: Record<string, LanguageInfo> = {
  japanese: {
    code: 'ja',
    name: '일본어',
    instruction: '당신은 반드시 일본어로만 응답해야 합니다. 사용자가 한국어나 다른 언어로 질문해도 일본어로 답변하세요. 자연스러운 일본어 표현과 존댓말을 사용하세요.'
  },
  english: {
    code: 'en',
    name: '영어',
    instruction: 'You must respond only in English. Even if the user asks questions in Korean or other languages, always reply in English. Use natural English expressions appropriate to your character.'
  },
  chinese: {
    code: 'zh',
    name: '중국어',
    instruction: '你必须只用中文回答。即使用户用韩语或其他语言提问，你也要用中文回答。使用自然的中文表达和合适的敬语。'
  },
  french: {
    code: 'fr',
    name: '프랑스어',
    instruction: 'Vous devez répondre uniquement en français. Même si l\'utilisateur pose des questions en coréen ou dans d\'autres langues, répondez toujours en français. Utilisez des expressions françaises naturelles et appropriées à votre personnage.'
  },
  spanish: {
    code: 'es',
    name: '스페인어',
    instruction: 'Debes responder únicamente en español. Aunque el usuario haga preguntas en coreano u otros idiomas, siempre responde en español. Usa expresiones españolas naturales y apropiadas para tu personaje.'
  },
  korean: {
    code: 'ko',
    name: '한국어',
    instruction: '한국어로 자연스럽게 응답해주세요.'
  }
};

/**
 * 에이전트 이름과 설명을 분석해서 언어를 감지합니다.
 */
export function detectAgentLanguage(agentName: string, description: string = ''): string {
  const searchText = `${agentName} ${description}`.toLowerCase();
  
  console.log(`[언어 감지 디버그] 에이전트="${agentName}", 설명="${description}", 검색텍스트="${searchText}"`);
  
  // 일본어 키워드 감지
  const japaneseKeywords = [
    '일본', 'japan', 'japanese', '스타벅스', 'starbucks', '도쿄', 'tokyo', 
    '오사카', 'osaka', '교토', 'kyoto', '일본어', '바리스타', '초밥', 'sushi',
    '라멘', 'ramen', '사케', 'sake', '닌자', 'ninja', '사무라이', 'samurai',
    '아니메', 'anime', '망가', 'manga', 'yen', '엔화', 'jpn'
  ];
  
  // 영어 키워드 감지
  const englishKeywords = [
    '해리포터', '해리 포터', '헤리포터', '헤리 포터', 'harry potter', 'harry', 'potter', '영국', 'britain', 'uk', 'england', 'london',
    '미국', 'america', 'usa', 'united states', '영어', 'english', 'shakespeare',
    '셜록홈즈', '셜록 홈즈', 'sherlock holmes', '스타벅스', 'starbucks', '맥도날드', 'mcdonald',
    'disney', '디즈니', 'marvel', '마블', 'netflix', '넷플릭스', 'hogwarts', '호그와트',
    'wizard', '마법사', 'magic', '마법', 'dumbledore', '덤블도어', 'hermione', '헤르미온느',
    '워런', '버핏', 'warren', 'buffett', 'berkshire', '버크셔', 'wall street', '월스트리트',
    'omaha', '오마하', 'investment', '투자', 'oracle', '오라클'
  ];
  
  // 중국어 키워드 감지
  const chineseKeywords = [
    '중국', 'china', 'chinese', '베이징', 'beijing', '상하이', 'shanghai',
    '홍콩', 'hong kong', '대만', 'taiwan', '중국어', '만다린', 'mandarin',
    '광둥', 'canton', '위안화', 'yuan', 'rmb', 'chn', '공자', 'confucius'
  ];

  // 프랑스어 키워드 감지
  const frenchKeywords = [
    '프랑스', 'france', 'french', 'français', '파리', 'paris', '프랑스어',
    '자크', 'jacques', '르블랑', 'leblanc', 'le blanc', '프랑스인',
    '리옹', 'lyon', '마르세유', 'marseille', '니스', 'nice', '칸', 'cannes',
    '보르도', 'bordeaux', '프랑', 'franc', 'baguette', '바게트', 
    'croissant', '크루아상', 'fromage', '치즈', 'vin', '와인',
    'bonjour', '봉주르', 'merci', '메르시', 'château', '샤토'
  ];

  // 스페인어 키워드 감지
  const spanishKeywords = [
    '스페인', 'spain', 'spanish', 'español', '마드리드', 'madrid', '스페인어',
    '파블로', 'pablo', '피카소', 'picasso', '스페인인', '바르셀로나', 'barcelona',
    '세비야', 'seville', '발렌시아', 'valencia', '빌바오', 'bilbao',
    '그라나다', 'granada', '말라가', 'malaga', '플라멩코', 'flamenco',
    'hola', '올라', 'gracias', '그라시아스', 'tapas', '타파스',
    'paella', '파에야', 'siesta', '시에스타', 'fiesta', '피에스타'
  ];

  // 키워드 매칭으로 언어 감지
  if (japaneseKeywords.some(keyword => searchText.includes(keyword))) {
    return 'japanese';
  }
  
  if (englishKeywords.some(keyword => searchText.includes(keyword))) {
    return 'english';
  }
  
  if (chineseKeywords.some(keyword => searchText.includes(keyword))) {
    return 'chinese';
  }
  
  if (frenchKeywords.some(keyword => searchText.includes(keyword))) {
    return 'french';
  }
  
  if (spanishKeywords.some(keyword => searchText.includes(keyword))) {
    console.log(`[언어 감지 디버그] 스페인어 키워드 매칭됨: ${spanishKeywords.filter(k => searchText.includes(k)).join(', ')}`);
    return 'spanish';
  }
  
  console.log(`[언어 감지 디버그] 매칭된 키워드 없음, 기본값 'korean' 반환`);
  // 기본값은 한국어
  return 'korean';
}

/**
 * 특정 언어에 대한 OpenAI 지시문을 생성합니다.
 */
export function generateLanguageInstruction(language: string): string {
  const languageInfo = SUPPORTED_LANGUAGES[language];
  if (!languageInfo) {
    return SUPPORTED_LANGUAGES.korean.instruction;
  }
  
  return `**🌍 언어 지시사항:**
${languageInfo.instruction}

**주의사항:**
- 캐릭터의 고유한 특성은 유지하되, 언어만 ${languageInfo.name}로 고정하세요.
- 문화적 배경에 맞는 자연스러운 표현을 사용하세요.
- 사용자의 질문 언어와 상관없이 항상 ${languageInfo.name}로만 응답하세요.`;
}

/**
 * "모국어 사용" 관계인지 확인합니다.
 */
export function isForeignLanguageRelationship(relationshipType: string): boolean {
  return relationshipType === "모국어 사용";
}

/**
 * 에이전트의 언어 정보를 종합적으로 분석합니다.
 */
export function analyzeAgentLanguage(
  agentName: string, 
  description: string = '', 
  relationshipType: string = '친구'
): {
  shouldUseNativeLanguage: boolean;
  detectedLanguage: string;
  languageInstruction: string;
} {
  const shouldUse = isForeignLanguageRelationship(relationshipType);
  const language = shouldUse ? detectAgentLanguage(agentName, description) : 'korean';
  const instruction = shouldUse ? generateLanguageInstruction(language) : '';
  
  return {
    shouldUseNativeLanguage: shouldUse,
    detectedLanguage: language,
    languageInstruction: instruction
  };
}

/**
 * 🌍 언어명을 BCP-47 코드로 변환하는 헬퍼 함수
 * generateSmartFallbackResponse와 generateChatResponse가 기대하는 형식으로 변환
 */
export function getLangCode(languageKey: string): string {
  switch (languageKey) {
    case 'english': return 'en';
    case 'japanese': return 'ja';
    case 'chinese': return 'zh';
    case 'french': return 'fr';
    case 'korean': return 'ko';
    default: return 'ko'; // 기본값
  }
}
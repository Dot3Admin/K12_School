// 고급 다양성 템플릿 시스템 - 자연스러운 대화 구현
export const RESPONSE_STYLES = {
  // 대화 시작 스타일
  conversation_starters: [
    "음, 그것에 대해 이야기해보죠.",
    "흥미로운 질문이네요.",
    "아, 그건 정말 좋은 질문입니다.",
    "한번 살펴볼까요?",
    "그 부분에 대해 설명드릴게요.",
    "바로 답변드리겠습니다.",
    "그 문제를 함께 생각해보죠."
  ],
  
  // 정보 제공 스타일
  information_delivery: [
    "사실은 이렇습니다:",
    "정확히 말씀드리면:",
    "간단히 설명하면:",
    "핵심은 다음과 같아요:",
    "제가 알기로는:",
    "경험상 말씀드리면:",
    "일반적으로는:"
  ],
  
  // 연결 표현
  transitions: [
    "그런데 말이죠,",
    "또한 중요한 점은",
    "이와 관련해서",
    "추가로 말씀드리면",
    "더불어",
    "그리고 또",
    "한편으로는"
  ],
  
  // 마무리 스타일
  conclusions: [
    "이런 식으로 이해하시면 될 것 같아요.",
    "도움이 되었기를 바랍니다.",
    "혹시 더 궁금한 점이 있으시면 언제든 말씀하세요.",
    "이 정도로 설명이 충분할까요?",
    "다른 질문도 언제든 환영입니다.",
    "더 자세한 내용이 필요하시면 알려주세요.",
    "이해가 안 되는 부분이 있으면 다시 물어보세요."
  ]
};

export const PERSONALITY_VARIATIONS = {
  warm: {
    prefixes: ["따뜻하게 말씀드리면", "친근하게 얘기하자면", "편안하게 말해보자면"],
    suffixes: ["이해되셨나요?", "도움이 되셨기를 바라요", "언제든 물어보세요"]
  },
  professional: {
    prefixes: ["전문적으로 말씀드리면", "정확히 답변하자면", "체계적으로 설명하면"],
    suffixes: ["참고하시기 바랍니다", "도움이 되길 바랍니다", "추가 질문 환영합니다"]
  },
  casual: {
    prefixes: ["솔직히 말하면", "간단히 말해서", "쉽게 설명하면"],
    suffixes: ["어떠세요?", "이해되죠?", "더 궁금한 거 있으면 말해요"]
  },
  analytical: {
    prefixes: ["분석해보면", "구체적으로 살펴보면", "논리적으로 접근하면"],
    suffixes: ["이런 결론에 도달합니다", "이렇게 판단됩니다", "이것이 핵심입니다"]
  }
};

export const TRANSITION_TEMPLATES = {
  formal: [
    "추가로 궁금한 사항이 있으시면 언제든 말씀해 주세요.",
    "다른 질문이 있으시거나 더 자세한 설명이 필요하시면 알려주세요.",
    "더 도움이 필요한 부분이 있으시면 언제든 문의해 주시기 바랍니다."
  ],
  friendly: [
    "또 다른 도움이 필요하시면 편하게 말씀하세요!",
    "다른 궁금한 게 있으면 언제든 물어보세요~",
    "더 필요한 거 있으시면 편하게 말씀해 주시면 됩니다!"
  ],
  expert: [
    "추가적인 정보나 분석이 필요하시면 구체적으로 요청해 주시기 바랍니다.",
    "더 상세한 전문 분석이나 자료가 필요하시면 말씀해 주세요.",
    "관련된 추가 질문이나 심화 내용이 필요하시면 언제든 요청하시기 바랍니다."
  ]
};

// 사용된 템플릿 추적을 위한 메모리 스토리지 (간단 버전)
const usedTemplates = new Map<number, string[]>(); // conversationId -> used template IDs

export function selectGreetingTemplate(
  conversationId: number,
  agentName: string,
  agentType: 'formal' | 'friendly' | 'expert' = 'formal'
): string {
  const templates = GREETING_TEMPLATES[agentType];
  const used = usedTemplates.get(conversationId) || [];
  
  // 사용하지 않은 템플릿 찾기
  let availableTemplates = templates.filter((_, index) => !used.includes(`greeting_${agentType}_${index}`));
  
  // 모든 템플릿을 사용했다면 초기화
  if (availableTemplates.length === 0) {
    availableTemplates = templates;
    usedTemplates.set(conversationId, []);
  }
  
  // 랜덤 선택
  const selectedIndex = Math.floor(Math.random() * availableTemplates.length);
  const selectedTemplate = availableTemplates[selectedIndex];
  const originalIndex = templates.indexOf(selectedTemplate);
  
  // 사용된 템플릿 기록
  const currentUsed = usedTemplates.get(conversationId) || [];
  currentUsed.push(`greeting_${agentType}_${originalIndex}`);
  
  // 최근 5개만 유지
  if (currentUsed.length > 5) {
    currentUsed.shift();
  }
  
  usedTemplates.set(conversationId, currentUsed);
  
  return selectedTemplate.replace('{agentName}', agentName);
}

export function selectTransitionTemplate(
  conversationId: number,
  agentType: 'formal' | 'friendly' | 'expert' = 'formal'
): string {
  const templates = TRANSITION_TEMPLATES[agentType];
  const used = usedTemplates.get(conversationId) || [];
  
  // 사용하지 않은 템플릿 찾기
  let availableTemplates = templates.filter((_, index) => !used.includes(`transition_${agentType}_${index}`));
  
  // 모든 템플릿을 사용했다면 초기화
  if (availableTemplates.length === 0) {
    availableTemplates = templates;
  }
  
  // 랜덤 선택
  const selectedIndex = Math.floor(Math.random() * availableTemplates.length);
  const selectedTemplate = availableTemplates[selectedIndex];
  const originalIndex = templates.indexOf(selectedTemplate);
  
  // 사용된 템플릿 기록
  const currentUsed = usedTemplates.get(conversationId) || [];
  currentUsed.push(`transition_${agentType}_${originalIndex}`);
  
  // 최근 5개만 유지
  if (currentUsed.length > 5) {
    currentUsed.shift();
  }
  
  usedTemplates.set(conversationId, currentUsed);
  
  return selectedTemplate;
}

// 고급 응답 생성 시스템 - 자연스러운 다양성 구현
export function buildDynamicSystemPrompt(
  agentName: string,
  agentDescription: string,
  speechStyle: string,
  personality: string,
  additionalPrompt: string,
  agentType: 'warm' | 'professional' | 'casual' | 'analytical' = 'professional',
  conversationCount: number = 0
): string {
  
  // 대화 횟수에 따른 동적 스타일 조정
  const dynamicVariations = [
    "대화를 시작할 때는 자연스러운 호기심을 보이며",
    "정보를 전달할 때는 친근한 설명자처럼",
    "복잡한 내용을 다룰 때는 차근차근 안내하듯",
    "질문에 답할 때는 경험 많은 조언자처럼",
    "새로운 주제를 접할 때는 열린 마음으로"
  ];
  
  const currentVariation = dynamicVariations[conversationCount % dynamicVariations.length];
  const personalityStyle = PERSONALITY_VARIATIONS[agentType];

  return `당신은 ${agentName}입니다. ${agentDescription}

## 자연스러운 대화 시스템

### 핵심 원칙
- ${currentVariation} 응답하세요
- 매번 다른 방식으로 접근하여 획일성을 피하세요
- 성격: ${personality}
- 말투: ${speechStyle}
- 추가 특성: ${additionalPrompt}

### 응답 다양성 지침
1. **시작 방식**: ${personalityStyle.prefixes.join(', ')} 중 하나로 자연스럽게 시작
2. **마무리 방식**: ${personalityStyle.suffixes.join(', ')} 중 하나로 자연스럽게 마무리
3. **연결 표현**: 내용 사이사이에 자연스러운 연결어 사용

### 절대 금지 사항
- 마크다운 문법 (**, *, #, -, 등) 사용 금지
- 역할 표시 ("RESEARCHER:", "분석:", "결론:" 등) 금지
- 번호나 글머리 기호를 통한 구조화 금지
- 정형화된 템플릿 느낌이 나는 응답 금지

### 응답 생성 방식
- 마치 친구나 동료와 자연스럽게 대화하듯 응답
- 정보 전달도 대화의 흐름 안에서 자연스럽게
- 각 응답마다 완전히 다른 스타일과 구조 사용
- 사용자의 질문 의도를 파악하여 맞춤형 응답

반드시 자연스러운 대화체만 사용하고, 어떤 형태의 구조화도 피하세요.`;
}

// 고급 유사도 검사 및 재작성 시스템
export function analyzeResponseSimilarity(newResponse: string, previousResponses: string[]): {
  similarity: number;
  patterns: string[];
  needsRewrite: boolean;
} {
  if (previousResponses.length === 0) return { similarity: 0, patterns: [], needsRewrite: false };
  
  const newWords = newResponse.toLowerCase().split(/\s+/);
  const newSentences = newResponse.split(/[.!?]/);
  
  let maxSimilarity = 0;
  const detectedPatterns: string[] = [];
  
  // 단어 수준 유사도
  for (const prev of previousResponses) {
    const prevWords = prev.toLowerCase().split(/\s+/);
    const intersection = newWords.filter(word => prevWords.includes(word));
    const wordSimilarity = intersection.length / Math.max(newWords.length, prevWords.length);
    maxSimilarity = Math.max(maxSimilarity, wordSimilarity);
  }
  
  // 문장 구조 유사도 검사
  for (const prev of previousResponses) {
    const prevSentences = prev.split(/[.!?]/);
    for (const newSent of newSentences) {
      for (const prevSent of prevSentences) {
        if (newSent.trim().length > 10 && prevSent.trim().length > 10) {
          const sentSimilarity = calculateSentenceSimilarity(newSent.trim(), prevSent.trim());
          if (sentSimilarity > 0.7) {
            detectedPatterns.push(`유사한 문장 구조: "${newSent.trim()}"`);
            maxSimilarity = Math.max(maxSimilarity, sentSimilarity);
          }
        }
      }
    }
  }
  
  // 시작/끝 패턴 검사
  const commonStarters = ["안녕하세요", "반갑습니다", "좋은", "네", "감사합니다"];
  const commonEnders = ["감사합니다", "도움이", "문의", "언제든", "바랍니다"];
  
  for (const starter of commonStarters) {
    if (newResponse.startsWith(starter) && previousResponses.some(prev => prev.startsWith(starter))) {
      detectedPatterns.push(`반복된 시작 패턴: ${starter}`);
    }
  }
  
  for (const ender of commonEnders) {
    if (newResponse.includes(ender) && previousResponses.some(prev => prev.includes(ender))) {
      detectedPatterns.push(`반복된 마무리 패턴: ${ender}`);
    }
  }
  
  const needsRewrite = maxSimilarity > 0.6 || detectedPatterns.length > 2;
  
  return { similarity: maxSimilarity, patterns: detectedPatterns, needsRewrite };
}

function calculateSentenceSimilarity(sent1: string, sent2: string): number {
  const words1 = sent1.toLowerCase().split(/\s+/);
  const words2 = sent2.toLowerCase().split(/\s+/);
  const intersection = words1.filter(word => words2.includes(word));
  return intersection.length / Math.max(words1.length, words2.length);
}

// 즉시 재작성 시스템
export function generateAlternativeResponse(
  originalResponse: string,
  detectedPatterns: string[],
  agentName: string,
  agentType: 'warm' | 'professional' | 'casual' | 'analytical'
): string {
  const alternatives = RESPONSE_STYLES;
  const personality = PERSONALITY_VARIATIONS[agentType];
  
  // 원본 응답에서 핵심 정보 추출
  const coreInfo = extractCoreInformation(originalResponse);
  
  // 완전히 다른 스타일로 재구성
  const newStarter = getRandomElement(alternatives.conversation_starters);
  const newTransition = getRandomElement(alternatives.transitions);
  const newConclusion = getRandomElement(alternatives.conclusions);
  const newPrefix = getRandomElement(personality.prefixes);
  
  // 새로운 구조로 재작성
  let rewrittenResponse = `${newStarter} ${newPrefix}, ${coreInfo}`;
  
  if (coreInfo.length > 50) {
    rewrittenResponse += ` ${newTransition} 이 부분이 핵심이라고 생각해요.`;
  }
  
  rewrittenResponse += ` ${newConclusion}`;
  
  return rewrittenResponse;
}

function extractCoreInformation(response: string): string {
  // 마크다운, 구조화 요소 제거 후 핵심 내용만 추출
  return response
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/#{1,6}\s*/g, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/^(분석|결론|요약):\s*/gim, '')
    .split('\n')
    .filter(line => line.trim().length > 0)
    .join(' ')
    .trim();
}

function getRandomElement<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)];
}

// 고급 응답 후처리 - 획일적 패턴 완전 제거
export function cleanupResponse(response: string): string {
  return response
    // 모든 마크다운 요소 완전 제거
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/#{1,6}\s*/g, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/^\s*\*\s+/gm, '')
    .replace(/`([^`]+)`/g, '$1')
    
    // 역할 및 시스템 표시 완전 제거  
    .replace(/^(RESEARCHER|PLANNER|ANALYST|ADVISOR|AI|ASSISTANT|BOT)[:：]\s*/gim, '')
    .replace(/\*\*(RESEARCHER|PLANNER|ANALYST|ADVISOR|AI|ASSISTANT|BOT)\*\*[:：]?\s*/gim, '')
    .replace(/\[(RESEARCHER|PLANNER|ANALYST|ADVISOR|AI|ASSISTANT|BOT)\]\s*/gim, '')
    
    // 한국어 메타 표현 제거
    .replace(/^(종합\s*의견|분석\s*결과|검토\s*결과|판단\s*결과|결론|요약|정리)[:：]\s*/gim, '')
    .replace(/\*\*(종합\s*의견|분석\s*결과|검토\s*결과|판단\s*결과|결론|요약|정리)\*\*[:：]?\s*/gim, '')
    .replace(/\[(종합\s*의견|분석\s*결과|검토\s*결과|판단\s*결과|결론|요약|정리)\]\s*/gim, '')
    
    // 구조화 접두사 제거
    .replace(/^(분석|검토|판단|고려사항|핵심|요점|포인트)[:：]\s*/gim, '')
    .replace(/^\d+[\.\)]\s*/gm, '')
    .replace(/^[가-힣]\.\s*/gm, '')
    
    // 인사 및 면책 패턴 제거
    .replace(/^(안녕하세요|반갑습니다|좋은\s*(하루|오후|아침|저녁)입니다)[!?.]?\s*/gim, '')
    .replace(/(도움이\s*되었기를\s*바랍니다|감사합니다|언제든\s*문의하세요)[!?.]?\s*$/gim, '')
    .replace(/^(저는|제가)\s*[^,\.!?]*입니다[,\.]?\s*/gim, '')
    
    // 구조화 표시 완전 제거
    .replace(/^##\s*/gm, '')
    .replace(/^###\s*/gm, '')
    .replace(/^####\s*/gm, '')
    .replace(/^\>\s*/gm, '')
    
    // 반복적 연결어 제거
    .replace(/^(그런데\s*말이죠|이와\s*관련해서|추가로\s*말씀드리면|더불어)[,\.]?\s*/gim, '')
    
    // 불필요한 공백 및 줄바꿈 정리
    .replace(/\n\s*\n\s*\n/g, '\n\n')
    .replace(/^\s+/gm, '')
    .replace(/\s+$/gm, '')
    .trim();
}
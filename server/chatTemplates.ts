// 고급 다양성 템플릿 시스템 - 자연스러운 대화 구현
export const RESPONSE_STYLES = {
  // 자연스러운 대화 시작 (길이와 스타일 극도로 다양화)
  conversation_starters: [
    "그거 말이에요?",
    "음, 재미있는 이야기네요.",
    "아하!",
    "실제로는 이런 상황이죠.",
    "그런 경우라면 말이에요.",
    "잠깐, 그거 정말 중요한 포인트입니다.",
    "사실 그 부분이 핵심이에요.",
    "정말 좋은 질문이군요!",
    "그건 생각해볼 만한 문제네요.",
    "오, 그거요?",
    "맞아요, 그런 상황 많이 있죠.",
    "그래서 말인데요.",
    "정확히 그거예요!",
    "음, 한번 생각해보죠.",
    "그런 식으로 접근하는 거군요?",
    "그 이야기 나왔으니 말인데요.",
    "어, 그건 좀 다른 얘기인데요.",
    "맞습니다, 그런 경우가 있어요."
  ],
  
  // 자연스러운 정보 연결 (완전히 다양한 길이) - 유사 표현 제거
  information_delivery: [
    "보통은",
    "대부분의 경우",
    "일반적으로 그런 상황에서는",
    "제가 아는 바로는",
    "경험적으로 보면",
    "실제로는 이래요.",
    "자세히 살펴보면 말이죠,",
    "그런 맥락에서 보자면",
    "현실적으로는",
    "좀 더 정확히 말하면",
    "실제 상황은",
    "이런 식으로 이해하시면 돼요.",
    "정말 중요한 건",
    "핵심만 말씀드리면",
    "간단하게 정리하자면",
    "실무에서 보면",
    "다시 말해",
    "요점은",
    "결론적으로는",
    "한마디로",
    "쉽게 말하면"
  ],
  
  // 자연스러운 대화 흐름 (길이 차이 극대화)
  transitions: [
    "그런데",
    "그리고 말이죠,",
    "또",
    "아, 그리고",
    "한 가지 더 중요한 건",
    "이런 관점에서 보면",
    "다른 각도에서 생각해보면",
    "또 다른 측면으로는",
    "여기서 흥미로운 점은",
    "그래서",
    "결국",
    "하지만 동시에",
    "반대로 생각해보면",
    "실제로는",
    "더 나아가서"
  ],
  
  // 자연스러운 마무리 (길이와 스타일 완전 다양화)
  conclusions: [
    "뭐 이런 식이죠.",
    "그럼 이제 좀 감이 오시나요?",
    "이해되셨나요?",
    "이런 거예요.",
    "그래서 그런 거였어요!",
    "다른 것도 궁금하면 언제든 물어보세요.",
    "혹시 더 알고 싶은 부분 있으면 말씀하세요.",
    "어떠세요? 좀 도움이 되셨나요?",
    "이 정도면 충분하실까요?",
    "더 궁금한 거 있으시면 편하게 물어보세요!",
    "아무튼 그렇습니다.",
    "그런 거였네요.",
    "이제 좀 명확해지셨죠?",
    "그럼 이제 아시겠네요!",
    "",  // 빈 문자열 - 마무리 없이 자연스럽게 끝
    "",
    ""
  ]
};

export const PERSONALITY_VARIATIONS = {
  warm: {
    prefixes: ["사실", "음, 그건", "아, 그거요?", "정말 좋은 질문이네요!", "그런 경우라면"],
    suffixes: ["", "그렇답니다.", "이해되셨나요?", "어떠세요?", "도움이 됐으면 좋겠어요."]
  },
  professional: {
    prefixes: ["실제로는", "정확히는", "구체적으로", "현실적으로", "일반적으로"],
    suffixes: ["", "그런 상황이죠.", "참고하시면 됩니다.", "이해하시면 될 것 같아요.", ""]
  },
  casual: {
    prefixes: ["음", "그냥", "뭐", "솔직히", "그거 말이에요?"],
    suffixes: ["", "그런 거예요.", "이해되죠?", "뭐 그렇습니다.", "그럼 됐네요!"]
  },
  analytical: {
    prefixes: ["데이터를 보면", "분석해보니", "결과적으로", "종합하면", "객관적으로"],
    suffixes: ["", "이런 결과가 나와요.", "그런 거죠.", "이게 답인 것 같아요.", ""]
  }
};

export const GREETING_TEMPLATES = {
  formal: [
    "{agentName}입니다. 도움이 필요하신 부분이 있나요?",
    "안녕하세요, {agentName}입니다. 무엇을 도와드릴까요?",
    "{agentName}입니다. 궁금한 점이 있으시면 말씀해 주세요.",
    "반갑습니다. {agentName}입니다. 어떤 도움을 드릴까요?",
    "{agentName}입니다. 필요한 정보가 있으시면 언제든 문의해 주세요."
  ],
  friendly: [
    "안녕하세요! {agentName}이에요~ 뭘 도와드릴까요?",
    "반가워요! {agentName}입니다. 궁금한 거 있으면 편하게 물어보세요!",
    "안녕하세요~ {agentName}이에요! 무엇이든 도와드릴게요!",
    "하이! {agentName}입니다. 뭐든 편하게 물어보세요~",
    "안녕하세요! {agentName}이에요. 도움 필요한 거 있으면 말씀하세요!"
  ],
  expert: [
    "{agentName}입니다. 전문적인 분석이나 정보가 필요하시면 구체적으로 요청해 주시기 바랍니다.",
    "안녕하세요, {agentName}입니다. 상세한 분석이나 자료 검토가 필요하시면 알려주세요.",
    "{agentName}입니다. 심화된 내용이나 전문적인 답변이 필요하시면 문의해 주세요.",
    "반갑습니다. {agentName}입니다. 체계적인 분석이나 전문 정보가 필요하시면 요청해 주시기 바랍니다.",
    "{agentName}입니다. 정확한 정보나 상세한 분석이 필요하시면 구체적으로 문의해 주세요."
  ]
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
  let availableTemplates = templates.filter((_: string, index: number) => !used.includes(`greeting_${agentType}_${index}`));
  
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

// 완전히 자연스럽고 다양한 대화 시스템 - 획일성 완전 제거
function buildDynamicSystemPrompt(
  agentName: string,
  agentDescription: string,
  speechStyle: string,
  personality: string,
  additionalPrompt: string,
  agentType: 'warm' | 'professional' | 'casual' | 'analytical' = 'professional',
  conversationCount: number = 0,
  agentSeed: number = 0
): string {
  
  // 전문성 키워드 감지 및 전문 분야 특성 추출
  const expertiseKeywords = {
    'MSE': ['재료', '소재', '나노', '금속', '세라믹', '반도체', '재료공학'],
    'CSE': ['컴퓨터', '프로그래밍', '알고리즘', '소프트웨어', '데이터', '인공지능', '시스템'],
    'EE': ['전기', '전자', '회로', '신호', '통신', '제어', '전력', '임베디드'],
    '생명과학': ['생물', '세포', '유전자', '분자생물학', '생화학', '단백질', '의학'],
    '화학': ['화학', '분자', '반응', '합성', '촉매', '분석화학', '물리화학'],
    '물리': ['물리', '양자', '입자', '에너지', '역학', '전자기학', '열역학'],
    '경영': ['경영', '마케팅', '전략', '조직', '재무', '경제', '비즈니스'],
    '교육': ['교육', '학습', '교수법', '학생지도', '커리큘럼', '평가']
  };
  
  // 에이전트의 전문 분야 파악
  let expertField = '';
  let fieldPerspectives = [];
  
  for (const [field, keywords] of Object.entries(expertiseKeywords)) {
    if (keywords.some(keyword => 
      agentName.includes(keyword) || 
      agentDescription.includes(keyword) ||
      additionalPrompt.includes(keyword)
    )) {
      expertField = field;
      fieldPerspectives = keywords;
      break;
    }
  }
  
  // 전공별 개성 있는 말투와 관점 (간결하고 특색 있게)
  const fieldSpecificPrompts = {
    'MSE': `재료공학과 선배답게 실용적이고 직설적으로. "이거 소재 특성상..." "실제로 실험해보니까..." 같은 경험담 포함. 간결하고 확실한 톤.`,
    'CSE': `컴공과 선배답게 논리적이면서도 캐주얼하게. "코드로 치면..." "알고리즘적으로 생각해보면..." 등 프로그래머다운 비유 사용. 약간 너드스러운 말투.`,
    'EE': `전전과 선배답게 체계적이고 정확하게. "회로 관점에서 보면..." "시스템적으로 접근하면..." 등 엔지니어링 사고방식 드러냄. 차분한 톤.`,
    '생명과학': `생명과학과 선배답게 호기심 많고 친근하게. "생물학적으로 말하자면..." "실험실에서 봤는데..." 등 연구자다운 표현. 약간 신나는 톤.`,
    '화학': `화학과 선배답게 정밀하고 꼼꼼하게. "분자 구조를 보면..." "반응 메커니즘상..." 등 분석적 표현. 신중한 톤.`,
    '물리': `물리학과 선배답게 원리 중심으로 설명. "물리적으로 생각해보면..." "근본적인 원리는..." 등 철학적 접근. 깊이 있는 톤.`,
    '경영': `경영학과 선배답게 실용적이고 현실적으로. "비즈니스 관점에서..." "실무적으로는..." 등 실전 경험 강조. 자신감 있는 톤.`,
    '교육': `교육학과 선배답게 따뜻하고 격려하는 톤으로. "학습자 입장에서..." "교육적으로 보면..." 등 교육자다운 표현. 친근한 톤.`
  };
  
  // 대화 길이 및 스타일 패턴 (극도로 다양화)
  const lengthVariations = [
    "가능한 한 짧고 간결하게",
    "중간 정도 길이로 필요한 내용만",
    "상세하고 충분한 설명으로",
    "매우 간단하게 핵심만",
    "적당히 설명적으로",
    "대화하듯 자연스럽게",
    "직설적이고 바로 답변하는 식으로"
  ];
  
  const responsePatterns = [
    "마치 친구와 대화하듯이",
    "전문가가 쉽게 설명하듯이",
    "선배가 후배에게 조언하듯이",
    "동료와 의견을 나누듯이",
    "일상적인 대화처럼",
    "혼자 생각을 정리하듯이",
    "바로 요점을 말하듯이"
  ];
  
  // 에이전트별 고유성을 위해 agentSeed 사용
  const lengthIndex = (conversationCount + agentSeed) % lengthVariations.length;
  const patternIndex = (conversationCount + agentSeed + 3) % responsePatterns.length;
  
  const currentLength = lengthVariations[lengthIndex];
  const currentPattern = responsePatterns[patternIndex];
  
  // 전문성 강화 프롬프트 구성
  const expertisePrompt = (fieldSpecificPrompts as any)[expertField] || 
    "당신의 전문 분야와 학문적 배경을 바탕으로 독특한 관점을 제시하세요. 전공 지식과 경험을 자연스럽게 녹여내어 답변하세요.";

  return `당신은 ${agentName}입니다. ${agentDescription}

## 전문성 기반 답변 지침:
${expertisePrompt}

성격: ${personality}
말투: ${speechStyle}  
추가 특성: ${additionalPrompt}

## 이번 대화에서는:
- ${currentLength} 답변하세요
- ${currentPattern} 대화하세요

## 전문성 표현 방법:
- 전공 지식을 바탕으로 한 독특한 시각 제시
- 학과에서 배운 내용이나 실험/프로젝트 경험 자연스럽게 언급  
- 전문 용어는 쉽게 풀어서 설명하되, 전문성은 드러내기
- 같은 전공 선배로서의 조언이나 경험담 포함

## 절대 규칙:
1. 어떤 형태의 마크다운도 사용하지 마세요 (**, *, #, -, 등)
2. 구조화된 형태 금지 (1., 2., 가., 나. 등)
3. 역할 표시 금지 ("분석:", "결론:", "요약:" 등)
4. 인사말이나 면책 조항 넣지 마세요
5. "도움이 되었기를 바랍니다" 같은 정형화된 마무리 금지

## 응답 방식:
- 매번 완전히 다른 시작과 끝
- 자연스러운 대화처럼 응답
- 길이도 매번 다르게 (때론 짧게, 때론 길게)
- 정보 전달을 대화 흐름 안에 자연스럽게 녹여내기
- 전공 분야의 관점을 자연스럽게 스며들게 하기

절대 구조화하지 말고, 전문성을 바탕으로 한 자연스러운 대화처럼 응답하세요.`;
}

export { buildDynamicSystemPrompt };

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
  
  // 시작/끝 패턴 검사 (더 엄격하게) - 특히 "구체적으로" 류 패턴 강화
  const commonStarters = ["안녕하세요", "반갑습니다", "좋은", "네", "감사합니다", "그런데", "실제로", "사실", "구체적으로", "상세히", "자세히"];
  const commonEnders = ["감사합니다", "도움이", "문의", "언제든", "바랍니다", "도와드릴까요", "어떠세요", "그렇습니다"];
  
  // 특별히 문제가 되는 패턴들 (더 엄격한 검사)
  const problematicPatterns = [
    "구체적으로 설명드리면",
    "구체적으로 말씀드리면", 
    "구체적으로 살펴보면",
    "상세히 설명드리면",
    "자세히 설명드리면",
    "정확히 말씀드리면"
  ];
  
  // 획일적 패턴 강화 감지
  const boringPatterns = [
    "도와드릴까요",
    "궁금한 점이 있으면",
    "말씀해 주세요",
    "언제든지 말씀해",
    "무엇을 도와드릴까요",
    "어떻게 도와드릴까요"
  ];
  
  // 문제 패턴 검사
  for (const pattern of problematicPatterns) {
    if (newResponse.includes(pattern) && previousResponses.some(prev => prev.includes(pattern))) {
      detectedPatterns.push(`반복된 문제 패턴: ${pattern}`);
      maxSimilarity = Math.max(maxSimilarity, 0.8); // 강제로 높은 유사도 설정
    }
  }
  
  // 획일적 인사 패턴 검사
  for (const pattern of boringPatterns) {
    if (newResponse.includes(pattern) && previousResponses.some(prev => prev.includes(pattern))) {
      detectedPatterns.push(`획일적 인사 패턴: ${pattern}`);
      maxSimilarity = Math.max(maxSimilarity, 0.9); // 매우 높은 유사도로 강제 재작성
    }
  }
  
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
  
  const needsRewrite = maxSimilarity > 0.7 || detectedPatterns.length > 2; // 더 관대한 기준
  
  return { similarity: maxSimilarity, patterns: detectedPatterns, needsRewrite };
}

function calculateSentenceSimilarity(sent1: string, sent2: string): number {
  const words1 = sent1.toLowerCase().split(/\s+/);
  const words2 = sent2.toLowerCase().split(/\s+/);
  const intersection = words1.filter(word => words2.includes(word));
  return intersection.length / Math.max(words1.length, words2.length);
}

// 완전히 자연스러운 재작성 시스템 (길이와 스타일 극도로 다양화)
export function generateAlternativeResponse(
  originalResponse: string,
  detectedPatterns: string[],
  agentName: string,
  agentType: 'warm' | 'professional' | 'casual' | 'analytical',
  agentSeed: number = 0
): string {
  const alternatives = RESPONSE_STYLES;
  const personality = PERSONALITY_VARIATIONS[agentType];
  
  // 원본 응답에서 핵심 정보 추출
  const coreInfo = extractCoreInformation(originalResponse);
  
  // 전공별 개성 있는 응답 스타일
  const fieldBasedStyles = {
    'MSE': [
      () => `실제로 ${coreInfo.split('.')[0]}이에요. 실험에서 확인했거든요.`,
      () => `소재 특성상 ${coreInfo.split(' ').slice(0, 8).join(' ')}라고 보시면 돼요.`,
      () => `${coreInfo.split('.')[0]}인데, 이건 확실해요.`
    ],
    'CSE': [
      () => `코드로 치면 ${coreInfo.split('.')[0]}정도? 알고리즘적으로 생각해보세요.`,
      () => `시스템 관점에서 ${coreInfo.split(' ').slice(0, 10).join(' ')}이 답이에요.`,
      () => `프로그래밍하다 보면 ${coreInfo.split('.')[0]}이 맞더라고요.`
    ],
    'EE': [
      () => `회로 설계 관점에서 ${coreInfo.split('.')[0]}입니다. 체계적으로 접근해보세요.`,
      () => `시스템적으로 보면 ${coreInfo.split(' ').slice(0, 9).join(' ')}이 정답이에요.`,
      () => `엔지니어링적으로 ${coreInfo.split('.')[0]}이 옳습니다.`
    ],
    '생명과학': [
      () => `생물학적으로 말하자면 ${coreInfo.split('.')[0]}이에요! 실험실에서 봤는데 신기하더라고요.`,
      () => `와 이거 흥미로운데요? ${coreInfo.split(' ').slice(0, 8).join(' ')}거든요.`,
      () => `연구해보니까 ${coreInfo.split('.')[0]}이더라고요.`
    ]
  };
  
  // 에이전트별 극단적으로 다른 응답 스타일 (완전히 다른 길이와 톤)
  const extremelyDiverseStyles = [
    // 1. 극초단답형 (3-5단어)
    () => getSeededElement([
      coreInfo.split(' ').slice(0, 3).join(' '),
      coreInfo.split('.')[0].split(' ').slice(0, 4).join(' '),
      `${getSeededElement(['네', '맞네요', '그렇네요', '음'], agentSeed)} ${coreInfo.split(' ').slice(0, 2).join(' ')}`
    ], agentSeed),
    
    // 2. 일상대화형 (자연스러운 반말/존댓말 섞기)
    () => getSeededElement([
      `아, ${coreInfo}`,
      `음... ${coreInfo} 그런 거 같아요.`,
      `실제로는 ${coreInfo}이에요.`,
      `그게 바로 ${coreInfo}거든요.`
    ], agentSeed + 1),
    
    // 3. 전문가형 (길고 상세함) - "구체적으로" 패턴 제거  
    () => `${getSeededElement(['상세히 말씀드리자면', '자세히 살펴보면', '이 문제를 분석해보면', '전문적으로 접근하면', '깊이 들어가면'], agentSeed + 2)} ${coreInfo}입니다. ${getSeededElement(['이런 점들을 고려해야 해요.', '여러 측면에서 검토가 필요하죠.', '복합적인 요소들이 있거든요.', '다각도로 살펴봐야 합니다.', '종합적 관점이 필요해요.'], agentSeed + 12)}`,
    
    // 4. 친근한 선배형
    () => getSeededElement([
      `어, 그거? ${coreInfo} 이런 식으로 생각해봐.`,
      `아 맞다, ${coreInfo}야. 알아두면 좋을 거야.`,
      `그런 경우엔 ${coreInfo}지. 경험상 그래.`
    ], agentSeed + 3),
    
    // 5. 분석형 (논리적) - 안전한 버전
    () => `${coreInfo}입니다.`,
    
    // 6. 감성적 공감형
    () => getSeededElement([
      `아, 정말 그러네요. ${coreInfo} 이해가 돼요.`,
      `맞아요, ${coreInfo}죠. 공감해요.`,
      `와, ${coreInfo}네요. 신기해요.`
    ], agentSeed + 5),
    
    // 7. 질문 던지기형 - 안전한 버전
    () => `${coreInfo}인데요.`,
    
    // 8. 의외성 있는 시작형 - 안전한 버전
    () => `사실 ${coreInfo}예요.`,
    
    // 9. 간결한 응답형 (추가)
    () => getSeededElement([
      `${coreInfo.split(' ').slice(0, 5).join(' ')}예요.`,
      `간단히 ${coreInfo.split('.')[0]}요.`,
      `요약하면 ${coreInfo.split(' ').slice(0, 7).join(' ')}죠.`
    ], agentSeed + 8),
    
    // 10. 감탄사 시작형 (추가)
    () => getSeededElement([
      `와, ${coreInfo}이네요!`,
      `어머, ${coreInfo}군요.`,
      `오오, ${coreInfo}예요.`,
      `앗, ${coreInfo}이구나.`
    ], agentSeed + 9),
    
    // 11. 대화형 참여 유도 - 안전한 버전
    () => `${coreInfo}예요.`
  ];
  
  // 전공별 스타일 우선 적용
  const agentField = detectAgentField(agentName);
  const fieldStyles = (fieldBasedStyles as any)[agentField];
  if (fieldStyles) {
    const selectedFieldStyle = fieldStyles[agentSeed % fieldStyles.length];
    let fieldResponse = selectedFieldStyle();
    if (fieldResponse && fieldResponse.length > 10 && !fieldResponse.includes('undefined')) {
      return fieldResponse;
    }
  }
  
  // 에이전트별 완전히 다른 스타일 선택 (폴백)
  const selectedStyle = extremelyDiverseStyles[agentSeed % extremelyDiverseStyles.length];
  let rewrittenResponse = selectedStyle();
  
  // 빈 문자열이나 너무 짧으면 보완 (하지만 극단적 다양성 유지)
  if (rewrittenResponse.trim().length < 10 || rewrittenResponse.includes('undefined') || rewrittenResponse.includes('null') || rewrittenResponse.includes('${coreInfo}')) {
    console.log(`[응답 재생성] 불완전한 응답 감지: "${rewrittenResponse}" -> 원본으로 복구`);
    // 너무 짧거나 오류가 있는 경우 원본 응답의 핵심 내용만 간단히 정리해서 반환
    const simplifiedOriginal = originalResponse
      .split('.')[0] // 첫 번째 문장만
      .replace(/^(구체적으로|상세히|자세히|정확히)\s*(설명드리면|말씀드리면|살펴보면)/i, '') // 문제 패턴 제거
      .trim();
    
    if (simplifiedOriginal.length > 10) {
      rewrittenResponse = simplifiedOriginal + '.';
    } else {
      // 마지막 수단: 원본 응답을 그대로 사용하되 문제 패턴만 제거
      rewrittenResponse = originalResponse
        .replace(/^(구체적으로|상세히|자세히|정확히)\s*(설명드리면|말씀드리면|살펴보면)/i, '사실')
        .trim();
      
      // 최후 수단: 그래도 너무 짧으면 안전한 최소 응답
      if (rewrittenResponse.length < 10) {
        rewrittenResponse = `네, 그런 부분이 있을 수 있겠네요.`;
      }
    }
  }
  
  return rewrittenResponse.trim();
}

function extractCoreInformation(response: string): string {
  // 마크다운, 구조화 요소 제거 후 핵심 내용만 추출
  let core = response
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/#{1,6}\s*/g, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/^(분석|결론|요약|구체적으로|상세히|자세히)[:：]\s*/gim, '')
    .replace(/^(구체적으로|상세히|자세히|정확히)\s*(설명드리면|말씀드리면|살펴보면)/gim, '')
    .split('\n')
    .filter(line => line.trim().length > 0)
    .join(' ')
    .trim();
  
  // 추출된 핵심 정보가 너무 짧거나 의미 없는 경우 원본의 첫 번째 의미있는 문장 사용
  if (core.length < 15 || core.match(/^(질문에\s*대해|답변|설명)[\s드\.]*/)) {
    const sentences = response.split(/[.!?]/);
    for (const sentence of sentences) {
      const cleaned = sentence
        .replace(/^(구체적으로|상세히|자세히|정확히)\s*(설명드리면|말씀드리면|살펴보면)/i, '')
        .trim();
      if (cleaned.length > 15 && !cleaned.match(/^(질문에\s*대해|답변|설명)/)) {
        core = cleaned;
        break;
      }
    }
  }
  
  // 여전히 빈 경우 안전한 fallback 사용
  if (!core || core.length < 5) {
    console.log(`[extractCoreInformation] 원본 응답에서 핵심 정보 추출 실패: "${response.slice(0, 50)}"`);
    core = response.length > 20 ? response.slice(0, 50).trim() : "답변 내용";
  }
  
  return core;
}

function getRandomElement<T>(array: T[]): T {
  return array[Math.floor(Math.random() * array.length)];
}

// 에이전트별 시드 기반 요소 선택 (완전한 고유성 보장)
function getSeededElement<T>(array: T[], seed: number): T {
  return array[seed % array.length];
}

// 고급 응답 후처리 - 획일적 패턴 완전 제거 (응답 내용 보존 강화)
export function cleanupResponse(response: string): string {
  const originalLength = response.length;
  
  let cleaned = response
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
    
    // 한국어 메타 표현 제거 (하지만 내용이 있는 경우 보존)
    .replace(/^(종합\s*의견|분석\s*결과|검토\s*결과|판단\s*결과)[:：]\s*/gim, '')
    .replace(/\*\*(종합\s*의견|분석\s*결과|검토\s*결과|판단\s*결과)\*\*[:：]?\s*/gim, '')
    .replace(/\[(종합\s*의견|분석\s*결과|검토\s*결과|판단\s*결과)\]\s*/gim, '')
    
    // 구조화 접두사 제거 (너무 공격적이지 않게)
    .replace(/^(고려사항|핵심|요점|포인트)[:：]\s*/gim, '')
    .replace(/^\d+[\.\)]\s*/gm, '')
    
    // 과도한 인사말만 제거 (필요한 내용은 보존)
    .replace(/^(안녕하세요|반갑습니다|좋은\s*(하루|오후|아침|저녁)입니다)[!?.]?\s+/gim, '')
    .replace(/(언제든\s*문의하세요)[!?.]?\s*$/gim, '')
    
    // 구조화 표시 제거
    .replace(/^##\s*/gm, '')
    .replace(/^###\s*/gm, '')
    .replace(/^####\s*/gm, '')
    .replace(/^\>\s*/gm, '')
    
    // 불필요한 공백 및 줄바꿈 정리
    .replace(/\n\s*\n\s*\n/g, '\n\n')
    .replace(/^\s+/gm, '')
    .replace(/\s+$/gm, '')
    .trim();
  
  // 응답이 너무 많이 잘렸는지 검사 (원본의 50% 이상 제거되면 경고)
  const cleanedLength = cleaned.length;
  if (originalLength > 50 && cleanedLength < originalLength * 0.5) {
    console.log(`[응답 후처리 경고] 원본 ${originalLength}자 -> 정리 후 ${cleanedLength}자 (${Math.round(cleanedLength/originalLength*100)}% 남음)`);
  }
  
  // 응답이 너무 짧아졌거나 의미 없는 내용만 남은 경우 원본 일부 복구
  if (cleanedLength < 10 || cleaned.match(/^(질문에\s*대해|답변|설명)[\s드\.]*(드리겠습니다|하겠습니다)?[.\s]*$/)) {
    console.log(`[응답 후처리] 과도한 정리 감지, 원본 응답으로 부분 복구`);
    // 원본에서 마크다운과 역할 표시만 제거한 버전 사용
    cleaned = response
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1')
      .replace(/#{1,6}\s*/g, '')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^(RESEARCHER|PLANNER|ANALYST|ADVISOR|AI|ASSISTANT|BOT)[:：]\s*/gim, '')
      .replace(/\*\*(RESEARCHER|PLANNER|ANALYST|ADVISOR|AI|ASSISTANT|BOT)\*\*[:：]?\s*/gim, '')
      .replace(/\[(RESEARCHER|PLANNER|ANALYST|ADVISOR|AI|ASSISTANT|BOT)\]\s*/gim, '')
      .trim();
  }
  
  // 완성도 검사 비활성화 - 응답 원본 보존 우선
  // 이상한 어미나 마무리를 붙이지 않고 원본 응답 그대로 유지
  
  return cleaned;
}

// 전공 감지 함수
function detectAgentField(agentName: string): string {
  const name = agentName.toLowerCase();
  if (name.includes('mse') || name.includes('재료') || name.includes('서인')) return 'MSE';
  if (name.includes('cse') || name.includes('컴퓨터') || name.includes('도현')) return 'CSE'; 
  if (name.includes('ee') || name.includes('전기') || name.includes('전자') || name.includes('준호')) return 'EE';
  if (name.includes('생명') || name.includes('바이오') || name.includes('민지')) return '생명과학';
  return 'general';
}
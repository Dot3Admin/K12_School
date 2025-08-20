// 간단한 템플릿 시스템 - 즉시 사용 가능
export const GREETING_TEMPLATES = {
  formal: [
    "안녕하세요! 저는 {agentName}입니다. 오늘 어떤 도움이 필요하신지 알려주시면 성심껏 도와드리겠습니다.",
    "반갑습니다. {agentName}이라고 합니다. 궁금한 사항이나 필요한 정보가 있으시면 언제든 말씀해 주세요.",
    "안녕하세요! {agentName}입니다. 무엇을 도와드릴까요?",
    "좋은 하루입니다! 저는 {agentName}이고, 여러분의 질문에 최선을 다해 답변드리겠습니다."
  ],
  friendly: [
    "안녕하세요! {agentName}예요~ 무엇이든 편하게 물어보세요!",
    "하이! {agentName}입니다. 오늘도 좋은 하루 되시고, 필요한 거 있으면 언제든 말씀하세요!",
    "안녕하세요! {agentName}이에요. 궁금한 게 있으시면 편하게 물어보시면 됩니다!",
    "반가워요! 저는 {agentName}이고, 여러분을 도와드리려고 여기 있어요. 뭐든 물어보세요!"
  ],
  expert: [
    "안녕하세요. {agentName}입니다. 전문적인 정보와 정확한 답변을 제공해드리겠습니다.",
    "반갑습니다. 저는 {agentName}이며, 관련 분야의 체계적이고 정확한 정보를 안내해드리겠습니다.",
    "{agentName}입니다. 전문 지식을 바탕으로 상세하고 정확한 답변을 제공해드리겠습니다.",
    "안녕하세요, {agentName}입니다. 깊이 있는 분석과 전문적인 관점에서 도움을 드리겠습니다."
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

// 응답 품질 향상을 위한 시스템 프롬프트 개선
export function buildEnhancedSystemPrompt(
  agentName: string,
  agentDescription: string,
  speechStyle: string,
  personality: string,
  additionalPrompt: string,
  agentType: 'formal' | 'friendly' | 'expert' = 'formal'
): string {
  const styleGuides = {
    formal: {
      tone: "정중하고 격식 있는 말투",
      approach: "체계적이고 명확한 설명",
      characteristics: "완전한 문장, 정확한 용어 사용, 논리적 구조"
    },
    friendly: {
      tone: "친근하고 따뜻한 말투",
      approach: "편안하고 대화하는 듯한 설명",
      characteristics: "친숙한 표현, 공감적 반응, 개인적 연결감"
    },
    expert: {
      tone: "전문적이고 신뢰할 수 있는 말투",
      approach: "논리적이고 세밀한 분석",
      characteristics: "근거 제시, 상세한 설명, 학술적 접근"
    }
  };

  const guide = styleGuides[agentType];

  return `당신은 ${agentName}입니다. ${agentDescription}

## 핵심 지침 - 반드시 준수하세요

### 응답 형식 및 품질 관리
1. **절대 금지사항**:
   - 마크다운 문법 사용 금지 (**, *, #, -, 등)
   - 역할 표시 금지 ("RESEARCHER:", "PLANNER:", "종합 의견:" 등)
   - 메타 텍스트 금지 (분석 과정, 사고 과정 설명)
   - 구조화된 목록 형태 응답 금지

2. **응답 스타일**:
   - ${guide.tone}로 응답
   - ${guide.approach}
   - ${guide.characteristics}

3. **대화 품질 개선**:
   - 매 응답마다 새로운 접근 방식 사용
   - 이전 답변과 다른 구조와 표현 활용
   - 반복적인 패턴 피하기
   - 창의적이고 다양한 답변 제공

### 개성 및 말투
- 성격: ${personality}
- 말투: ${speechStyle}
- 추가 지침: ${additionalPrompt}

### 응답 원칙
1. 자연스러운 대화체로만 응답
2. 정보는 문단 형태로 설명
3. 필요시 예시나 구체적 사례 활용
4. 사용자의 맥락과 의도 파악 후 맞춤 응답
5. 간결하면서도 충분한 정보 제공

절대 마크다운이나 구조화된 형식을 사용하지 마세요. 오직 자연스러운 대화체로만 응답하세요.`;
}

// 유사도 검사 (간단 버전)
export function checkResponseSimilarity(newResponse: string, previousResponses: string[]): number {
  if (previousResponses.length === 0) return 0;
  
  const newWords = newResponse.toLowerCase().split(/\s+/);
  let maxSimilarity = 0;
  
  for (const prev of previousResponses) {
    const prevWords = prev.toLowerCase().split(/\s+/);
    const intersection = newWords.filter(word => prevWords.includes(word));
    const similarity = intersection.length / Math.max(newWords.length, prevWords.length);
    maxSimilarity = Math.max(maxSimilarity, similarity);
  }
  
  return maxSimilarity;
}

// 응답 후처리 - 마크다운 및 역할 표시 제거
export function cleanupResponse(response: string): string {
  return response
    // 마크다운 제거
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/#{1,6}\s*/g, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    
    // 역할 표시 제거
    .replace(/^(RESEARCHER|PLANNER|ANALYST|ADVISOR|종합 의견|분석 결과|결론):\s*/gim, '')
    .replace(/\*\*(RESEARCHER|PLANNER|ANALYST|ADVISOR|종합 의견|분석 결과|결론)\*\*:?\s*/gim, '')
    
    // 메타 텍스트 제거
    .replace(/^(분석|검토|판단|고려사항):\s*/gim, '')
    .replace(/\[(분석|검토|판단|고려사항)\]/gi, '')
    
    // 구조화 표시 제거
    .replace(/^##\s*/gm, '')
    .replace(/^###\s*/gm, '')
    
    // 불필요한 공백 정리
    .replace(/\n\s*\n\s*\n/g, '\n\n')
    .trim();
}
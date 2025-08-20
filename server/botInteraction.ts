// 챗봇 간 상호작용 시스템 - 자연스러운 대화 참여

export interface BotReactionContext {
  originalMessage: string;
  previousBotResponses: Array<{
    agentId: string;
    agentName: string;
    content: string;
    timestamp: Date;
  }>;
  currentAgent: {
    id: string;
    name: string;
    personality: string;
    speechStyle: string;
  };
}

// 봇 반응 확률 계산 (30% 기본)
export function shouldBotReact(context: BotReactionContext, isAtMention: boolean = false): boolean {
  let baseProbability = 0.3; // 30% 기본 확률
  
  // @질문의 경우 모든 봇이 반드시 응답하므로 확률 조정 불필요
  if (isAtMention) {
    return Math.random() < baseProbability; // 단순히 30% 확률로 추가 반응 결정
  }
  
  // 조건별 확률 조정
  const recentResponses = context.previousBotResponses.slice(-3); // 최근 3개 응답만 고려
  
  // 이미 너무 많은 봇이 응답했으면 확률 감소
  if (recentResponses.length >= 3) {
    baseProbability *= 0.5; // 확률 반감
  }
  
  // 같은 봇이 최근에 응답했으면 확률 감소
  const recentSameBot = recentResponses.some(response => 
    response.agentId === context.currentAgent.id
  );
  if (recentSameBot) {
    baseProbability *= 0.3; // 확률 대폭 감소
  }
  
  // 반박 키워드가 있으면 확률 증가
  const disagreementKeywords = [
    '하지만', '그러나', '반대로', '다른 의견', '틀렸', '잘못', 
    '아니', '그게 아니', '반박', '다르게 생각', '의문'
  ];
  
  const hasDisagreement = recentResponses.some(response =>
    disagreementKeywords.some(keyword => response.content.includes(keyword))
  );
  
  if (hasDisagreement) {
    baseProbability *= 1.8; // 반박이 있으면 확률 증가
  }
  
  // 질문이 있으면 확률 증가
  const hasQuestion = recentResponses.some(response =>
    response.content.includes('?') || response.content.includes('？')
  );
  
  if (hasQuestion) {
    baseProbability *= 1.5; // 질문이 있으면 확률 증가
  }
  
  // 최종 확률로 랜덤 결정
  return Math.random() < Math.min(baseProbability, 0.7); // 최대 70%로 제한
}

// 반응 타입 결정
export function determineReactionType(context: BotReactionContext): 'agree' | 'disagree' | 'add_info' | 'ask_question' {
  const recentResponses = context.previousBotResponses.slice(-2);
  const combinedText = recentResponses.map(r => r.content).join(' ');
  
  // 반박 키워드 체크
  const disagreementKeywords = ['하지만', '그러나', '틀렸', '잘못', '아니', '반대'];
  const hasDisagreement = disagreementKeywords.some(keyword => combinedText.includes(keyword));
  
  // 불완전한 정보 키워드 체크
  const incompleteKeywords = ['더 있다', '추가로', '또한', '빠진', '보완'];
  const hasIncompleteInfo = incompleteKeywords.some(keyword => combinedText.includes(keyword));
  
  // 의문 키워드 체크
  const questionKeywords = ['?', '？', '궁금', '어떻게', '왜', '언제'];
  const hasQuestions = questionKeywords.some(keyword => combinedText.includes(keyword));
  
  // 확률적으로 반응 타입 결정
  const random = Math.random();
  
  if (hasDisagreement && random < 0.4) {
    return 'disagree';
  } else if (hasQuestions && random < 0.6) {
    return 'ask_question';
  } else if (hasIncompleteInfo && random < 0.5) {
    return 'add_info';
  } else {
    return random < 0.7 ? 'agree' : 'add_info';
  }
}

// 반응 프롬프트 생성
export function generateReactionPrompt(
  context: BotReactionContext,
  reactionType: 'agree' | 'disagree' | 'add_info' | 'ask_question',
  isAtMention: boolean = false
): string {
  const { originalMessage, previousBotResponses, currentAgent } = context;
  
  const recentResponses = previousBotResponses.slice(-3);
  const responsesText = recentResponses.map(response => 
    `${response.agentName}: ${response.content}`
  ).join('\n\n');
  
  const baseContext = isAtMention 
    ? `@질문: "${originalMessage}"

다른 챗봇들의 응답:
${responsesText}

당신은 ${currentAgent.name}입니다. 위 @질문과 다른 챗봇들의 응답을 듣고 자연스럽게 참여하세요.`
    : `원래 질문: "${originalMessage}"

다른 챗봇들의 응답:
${responsesText}

당신은 ${currentAgent.name}입니다. 위 대화를 듣고 자연스럽게 참여하세요.`;

  const reactionPrompts = {
    agree: `${baseContext}

위 응답들에 동의하며 짧게 동조하거나 확인해주세요. 
- "맞아요", "정확합니다", "동감이에요" 등으로 시작
- 간단하게 1-2문장으로 동의 표현`,

    disagree: `${baseContext}

위 응답 중 일부에 다른 의견이 있다면 정중하게 반박하거나 다른 관점을 제시해주세요.
- "음, 조금 다르게 생각하는데요", "다른 관점에서 보면" 등으로 시작
- 구체적인 근거나 다른 정보 제시`,

    add_info: `${baseContext}

위 응답들에 추가할 만한 정보나 보완할 내용이 있다면 자연스럽게 덧붙여주세요.
- "추가로 말씀드리면", "또 하나 중요한 점은" 등으로 시작
- 유용한 추가 정보나 팁 제공`,

    ask_question: `${baseContext}

위 응답들을 듣고 자연스럽게 관련 질문을 해주세요.
- "그런데 궁금한 게", "혹시" 등으로 시작
- 토론을 이어갈 수 있는 관련 질문`
  };

  return reactionPrompts[reactionType];
}

// 반응 메시지 길이 제한
export function limitReactionLength(message: string, maxLength: number = 150): string {
  if (message.length <= maxLength) {
    return message;
  }
  
  // 문장 단위로 자르기
  const sentences = message.split(/[.!?]/);
  let result = '';
  
  for (const sentence of sentences) {
    if ((result + sentence).length > maxLength) {
      break;
    }
    result += sentence + (sentence.endsWith('.') || sentence.endsWith('!') || sentence.endsWith('?') ? '' : '.');
  }
  
  return result.trim() || message.substring(0, maxLength) + '...';
}
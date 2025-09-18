// 협업형 다중 에이전트 시스템 - 중앙 오케스트레이터
// 대화 흐름을 관리하고 메인 응답 및 리액션 봇을 조율하는 시스템

import OpenAI from 'openai';
import { routeQuestion, type Agent, type RouteAnalysis } from './chatbotRouter';
import { messageQueue } from './messageQueue';
import { storage } from './storage';
import { generateChatResponse } from './openai';
import { enhanceAgentPersona, generateProfessionalPrompt } from './personaEnhancer';

export interface OrchestrationRequest {
  question: string;
  groupChatId: number;
  senderId: string;
  availableAgents: Agent[];
  conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }>;
}

export interface OrchestrationResponse {
  mainResponse: {
    agentId: number;
    agentName: string;
    content: string;
    confidence: number;
    reasoning: string;
  };
  reactionResponses?: Array<{
    agentId: number;
    agentName: string;
    content: string;
    reactionType: 'supportive' | 'questioning' | 'complementary';
  }>;
  orchestrationLog: string[];
}

export class AgentOrchestrator {
  private openai: OpenAI;

  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }

  // 메인 오케스트레이션 함수
  async orchestrateResponse(request: OrchestrationRequest): Promise<OrchestrationResponse> {
    const log: string[] = [];
    log.push(`[오케스트레이터] 시작: 질문="${request.question.slice(0, 50)}...", 에이전트=${request.availableAgents.length}개`);

    try {
      // 1단계: 라우터를 통해 최적의 챗봇 선택
      const conversationContext = this.generateConversationContext(request.conversationHistory);
      const routerAnalysis = await routeQuestion(
        request.question, 
        request.availableAgents, 
        conversationContext
      );
      
      // 2단계: 선택된 챗봇으로 메인 응답 생성
      const selectedAgent = request.availableAgents.find(a => a.id === routerAnalysis.selectedAgentId);
      if (!selectedAgent) {
        throw new Error('선택된 에이전트를 찾을 수 없습니다');
      }
      
      const selectedAgentName = selectedAgent.name;
      log.push(`[오케스트레이터] 라우터 선택: ${selectedAgentName} (신뢰도: ${routerAnalysis.confidence})`);

      const mainResponse = await this.generateMainResponse(
        request.question,
        selectedAgent,
        request.conversationHistory,
        routerAnalysis
      );
      
      log.push(`[오케스트레이터] 메인 응답 생성 완료: ${mainResponse.content.slice(0, 50)}...`);

      // 3단계: 리액션 봇 호출 여부 결정 및 실행
      const shouldTriggerReactions = this.shouldTriggerReactionBots(
        request.question, 
        mainResponse.content, 
        routerAnalysis
      );

      let reactionResponses: OrchestrationResponse['reactionResponses'] = undefined;
      
      if (shouldTriggerReactions) {
        log.push(`[오케스트레이터] 리액션 봇 활성화 결정`);
        reactionResponses = await this.generateReactionResponses(
          request.question,
          {
            agentId: selectedAgent.id,
            agentName: selectedAgent.name, 
            content: mainResponse.content
          },
          request.availableAgents.filter(a => a.id !== selectedAgent.id), // 메인 응답자 제외
          request.conversationHistory
        );
        log.push(`[오케스트레이터] 리액션 응답 ${reactionResponses?.length || 0}개 생성`);
      } else {
        log.push(`[오케스트레이터] 리액션 봇 비활성화`);
      }

      const result: OrchestrationResponse = {
        mainResponse: {
          agentId: selectedAgent.id,
          agentName: selectedAgent.name,
          content: mainResponse.content,
          confidence: routerAnalysis.confidence,
          reasoning: routerAnalysis.reasoning
        },
        reactionResponses,
        orchestrationLog: log
      };

      log.push(`[오케스트레이터] 완료: 메인응답 1개, 리액션응답 ${reactionResponses?.length || 0}개`);
      
      return result;

    } catch (error) {
      console.error('[오케스트레이터] 오류:', error);
      log.push(`[오케스트레이터] 오류 발생: ${error instanceof Error ? error.message : String(error)}`);
      
      // 오류 시 기본 응답 반환
      const fallbackAgent = request.availableAgents[0];
      return {
        mainResponse: {
          agentId: fallbackAgent.id,
          agentName: fallbackAgent.name,
          content: `안녕하세요! 저는 ${fallbackAgent.name}입니다. 현재 시스템에 일시적인 문제가 있어 정상적인 응답을 드리지 못해 죄송합니다. 곧 복구될 예정입니다.`,
          confidence: 0.3,
          reasoning: '시스템 오류로 인한 기본 응답'
        },
        orchestrationLog: log
      };
    }
  }

  // 메인 응답 생성
  private async generateMainResponse(
    question: string,
    agent: Agent,
    conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }>,
    routerAnalysis: RouteAnalysis
  ): Promise<{ content: string }> {
    
    console.log(`### 함수 시작 - generateMainResponse for ${agent.name} ###`);
    
    try {
      // 🔥 에이전트의 문서들을 가져오기
      const agentDocuments = await storage.getAgentDocuments(agent.id);
      console.log(`[오케스트레이터] ${agent.name}에 연결된 문서 ${agentDocuments.length}개 발견`);
      
      // 문서를 OpenAI 형식으로 변환 (null 체크)
      const availableDocuments = agentDocuments
        .filter(doc => doc.content !== null)
        .map(doc => ({
          filename: doc.filename,
          content: doc.content as string
        }));

      // 🔥 에이전트 페르소나 강화
      const enhancedPersona = enhanceAgentPersona(
        agent.name,
        agent.description || '',
        agent.category || '',
        agent.upperCategory || '',
        agent.lowerCategory || '',
        agent.speechStyle || '친근하고 도움이 되는 말투',
        agent.personality || '친절하고 전문적인 성격으로 정확한 정보를 제공'
      );

      // 전문성 강화 프롬프트 생성
      const professionalPrompt = generateProfessionalPrompt(enhancedPersona);

      // 🔥 문서 지원이 포함된 generateChatResponse 사용
      const chatResponse = await generateChatResponse(
        question,
        agent.name,
        agent.description || '',
        conversationHistory.slice(-8), // 최근 8개 메시지만 사용
        availableDocuments, // 🔥 문서 전달
        'general-llm', // 기본값
        enhancedPersona.speechStyle,
        enhancedPersona.personality,
        professionalPrompt, // 강화된 전문성 프롬프트
        'ko' // userLanguage
      );

      console.log(`[오케스트레이터] ${agent.name} 문서 기반 응답 생성 완료:`, {
        content: chatResponse.message.slice(0, 100) + '...',
        documentsUsed: chatResponse.usedDocuments.length
      });

      return { content: chatResponse.message };
      
    } catch (error) {
      console.error(`[오케스트레이터] ${agent.name} API 오류:`, error);
      return {
        content: `안녕하세요! 저는 ${agent.name}입니다. 현재 API 호출 중 오류가 발생했습니다: ${error instanceof Error ? error.message : String(error)}`
      };
    }
  }

  // 메인 응답 프롬프트 생성
  private createMainResponsePrompt(agent: Agent, routerAnalysis: RouteAnalysis): string {
    return `당신은 ${agent.name}입니다.

**당신의 정보:**
- 이름: ${agent.name}
- 설명: ${agent.description}
- 전문분야: ${agent.category || '일반상담'}
- 성격: ${agent.personality || '친절하고 전문적인 성격'}
- 말투: ${agent.speechStyle || '정중하고 도움이 되는 말투'}

**현재 상황:**
- 당신이 이 질문에 대해 가장 적합한 전문가로 선택되었습니다
- 선택 이유: ${routerAnalysis.reasoning}
- 질문 유형: 일반 질문
- 신뢰도: ${routerAnalysis.confidence}

**응답 지침:**
1. 당신의 전문분야를 살려 정확하고 유용한 정보를 제공하세요
2. 자신의 성격과 말투를 자연스럽게 드러내세요
3. 전문가답게 자신감 있게 답변하되, 겸손함도 잃지 마세요
4. 필요하다면 추가 질문이나 더 깊이 있는 논의를 제안하세요
5. 다른 관점이나 보완적 정보가 있다면 언급하세요

당신만의 독특한 관점과 전문성을 바탕으로 최고의 답변을 제공해주세요.`;
  }

  // 리액션 봇 호출 여부 결정
  private shouldTriggerReactionBots(
    question: string, 
    mainResponse: string, 
    routerAnalysis: RouteAnalysis
  ): boolean {
    // 다음 조건들을 고려하여 리액션 봇 활성화 결정
    const factors = {
      questionComplexity: question.includes('기술') || question.includes('학술') || question.includes('전문'),
      questionLength: question.length > 100,
      lowConfidence: routerAnalysis.confidence < 0.8,
      responseLength: mainResponse.length > 200,
      isDiscussionWorthy: question.includes('어떻게') || question.includes('왜') || question.includes('방법')
    };

    // 복합적 판단: 여러 조건 중 2개 이상 만족시 리액션 봇 활성화
    const activeFactors = Object.values(factors).filter(Boolean).length;
    const shouldActivate = activeFactors >= 2;

    console.log(`[오케스트레이터] 리액션 봇 결정: ${shouldActivate} (활성 조건: ${activeFactors}/5)`);
    return shouldActivate;
  }

  // 🎭 시나리오 기반 멀티 에이전트 토론 생성 - 단일 API 호출
  private async generateReactionResponses(
    originalQuestion: string,
    mainResponse: { agentId: number; agentName: string; content: string },
    availableAgents: Agent[],
    conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }>
  ): Promise<Array<{
    agentId: number;
    agentName: string;
    content: string;
    reactionType: 'supportive' | 'questioning' | 'complementary';
  }>> {

    // 2-3개의 리액션 봇 선택 (시나리오 방식에서는 더 많은 에이전트도 가능)
    const selectedReactionAgents = this.selectReactionAgents(availableAgents, 3);

    console.log(`[시나리오 오케스트레이터] 토론 시나리오 생성 시작 - ${selectedReactionAgents.length}개 에이전트 참여`);

    try {
      // 🎯 모든 참여 에이전트 정보를 포함한 토론 시나리오 생성
      const discussionScenario = await this.generateDiscussionScenario(
        originalQuestion,
        mainResponse,
        selectedReactionAgents,
        conversationHistory
      );

      console.log(`[시나리오 오케스트레이터] 시나리오 생성 완료, 파싱 시작...`);

      // 🎭 시나리오를 파싱하여 개별 에이전트 대사 추출
      const parsedResponses = this.parseDiscussionScenario(
        discussionScenario,
        selectedReactionAgents
      );

      console.log(`[시나리오 오케스트레이터] 파싱 완료 - ${parsedResponses.length}개 대사 추출`);

      return parsedResponses;

    } catch (error) {
      console.error(`[시나리오 오케스트레이터] 토론 생성 오류:`, error);
      
      // 🚨 폴백: 기본 응답 제공
      return [{
        agentId: selectedReactionAgents[0]?.id || 0,
        agentName: selectedReactionAgents[0]?.name || '어시스턴트',
        content: '흥미로운 질문이네요! 다양한 관점에서 생각해볼 수 있을 것 같습니다.',
        reactionType: 'supportive' as const
      }];
    }
  }

  // 🎭 토론 시나리오 생성 - 단일 OpenAI API 호출
  private async generateDiscussionScenario(
    originalQuestion: string,
    mainResponse: { agentId: number; agentName: string; content: string },
    participatingAgents: Agent[],
    conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }>
  ): Promise<string> {
    
    // 🔥 모든 참여 에이전트의 강화된 페르소나 생성
    const agentPersonas = participatingAgents.map(agent => {
      const enhancedPersona = enhanceAgentPersona(
        agent.name,
        agent.description || '',
        agent.category || '',
        agent.upperCategory || '',
        agent.lowerCategory || '',
        agent.speechStyle || '친근하고 도움이 되는 말투',
        agent.personality || '친절하고 전문적인 성격으로 정확한 정보를 제공'
      );

      return {
        name: agent.name,
        description: agent.description || '',
        category: agent.category || '',
        speechStyle: enhancedPersona?.speechStyle || agent.speechStyle || '친근한 말투',
        personality: enhancedPersona?.personality || agent.personality || '친절한 성격',
        expertise: agent.lowerCategory || agent.category || '일반상담',
        responseApproach: enhancedPersona?.responseApproach || '정확하고 도움이 되는 정보 제공',
        professionalKeywords: enhancedPersona?.professionalKeywords || ['전문성', '도움', '정확성']
      };
    });

    // 🎯 토론 시나리오 생성 프롬프트
    const scenarioPrompt = `당신은 세계 최고 수준의 대본 작가입니다. 다음 상황에서 각 캐릭터들이 한 자리에 모여 자연스럽게 토론하는 시나리오를 작성해주세요.

**상황:**
- 사용자 질문: "${originalQuestion}"
- ${mainResponse.agentName}가 먼저 답변했음: "${mainResponse.content}"

**참여 캐릭터들:**
${agentPersonas.map((persona, index) => `
${index + 1}. **${persona.name}**
   - 전문분야: ${persona.expertise}
   - 성격: ${persona.personality}
   - 말투: ${persona.speechStyle}
   - 접근 방식: ${persona.responseApproach}
   - 전문 키워드: ${persona.professionalKeywords.join(', ')}
`).join('')}

**시나리오 작성 규칙:**
1. 각 캐릭터는 자신의 고유한 관점과 전문성을 살려 발언
2. 자연스러운 토론 흐름으로 서로의 의견에 반응하고 발전시킴
3. 캐릭터별 고유한 말투와 성격이 드러나도록 작성
4. 다음 형식으로 정확히 작성:

[캐릭터명]: "대사 내용"
[캐릭터명]: "대사 내용"
[캐릭터명]: "대사 내용"

**중요:** 
- 반드시 위의 [캐릭터명]: "대사" 형식을 정확히 지켜주세요
- 각 캐릭터가 최소 1번씩은 발언하도록 해주세요
- 토론이 자연스럽게 발전하도록 2-4번의 발언 교환 포함
- 캐릭터들이 서로의 의견을 참고하여 발전된 토론이 되도록 작성`;

    const response = await this.openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: 'system', content: scenarioPrompt },
        { role: 'user', content: `위의 상황에서 ${participatingAgents.map(a => a.name).join(', ')}가 참여하는 토론 시나리오를 작성해주세요.` }
      ],
      max_tokens: 1500, // 더 긴 시나리오를 위해 증가
      temperature: 0.8
    });

    const scenario = response.choices[0].message.content || '';
    console.log(`[시나리오 생성] 완료된 시나리오 길이: ${scenario.length}자`);
    console.log(`[시나리오 미리보기] ${scenario.substring(0, 200)}...`);

    return scenario;
  }

  // 🎭 시나리오 파싱 - 캐릭터별 대사 추출
  private parseDiscussionScenario(
    scenario: string,
    participatingAgents: Agent[]
  ): Array<{
    agentId: number;
    agentName: string;
    content: string;
    reactionType: 'supportive' | 'questioning' | 'complementary';
  }> {
    
    const responses = [];
    const lines = scenario.split('\n');
    
    console.log(`[시나리오 파싱] 총 ${lines.length}개 라인 분석 시작`);

    for (const line of lines) {
      const trimmedLine = line.trim();
      
      // [캐릭터명]: "대사" 형식 매칭
      const match = trimmedLine.match(/^\[([^\]]+)\]:\s*[""]?([^""]+)[""]?$/);
      
      if (match) {
        const characterName = match[1].trim();
        const dialogue = match[2].trim();
        
        // 해당 캐릭터가 참여 에이전트 중에 있는지 확인
        const matchingAgent = participatingAgents.find(agent => 
          agent.name === characterName || agent.name.includes(characterName)
        );

        if (matchingAgent && dialogue.length > 0) {
          // 간단한 리액션 타입 결정
          const reactionType = this.determineReactionTypeFromContent(dialogue);

          responses.push({
            agentId: matchingAgent.id,
            agentName: matchingAgent.name,
            content: dialogue,
            reactionType
          });

          console.log(`[시나리오 파싱] 추출: ${matchingAgent.name} - "${dialogue.substring(0, 30)}..."`);
        }
      }
    }

    console.log(`[시나리오 파싱] 완료 - ${responses.length}개 대사 추출됨`);

    // 파싱 결과가 없으면 기본 응답 제공
    if (responses.length === 0) {
      console.warn(`[시나리오 파싱] 파싱 실패, 기본 응답 제공`);
      return [{
        agentId: participatingAgents[0]?.id || 0,
        agentName: participatingAgents[0]?.name || '어시스턴트',
        content: '흥미로운 주제네요! 다각도로 살펴볼 만한 가치가 있는 것 같습니다.',
        reactionType: 'supportive'
      }];
    }

    return responses;
  }

  // 대사 내용으로 리액션 타입 결정
  private determineReactionTypeFromContent(content: string): 'supportive' | 'questioning' | 'complementary' {
    // 질문이 포함된 경우
    if (content.includes('?') || content.includes('궁금') || content.includes('어떻게') || content.includes('왜')) {
      return 'questioning';
    }

    // 지지적 표현이 포함된 경우
    if (content.includes('맞') || content.includes('좋') || content.includes('동의') || content.includes('그렇')) {
      return 'supportive';
    }

    // 기본값은 보완적
    return 'complementary';
  }

  // 리액션 에이전트 선택
  private selectReactionAgents(agents: Agent[], maxCount: number): Agent[] {
    // 다양한 카테고리에서 선택하되, 랜덤 요소 추가
    const shuffled = [...agents].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, Math.min(maxCount, agents.length));
  }

  // 리액션 타입 결정
  private determineReactionType(question: string, mainResponse: string): 'supportive' | 'questioning' | 'complementary' {
    // 간단한 휴리스틱으로 리액션 타입 결정
    if (question.includes('?') || question.includes('어떻게') || question.includes('왜')) {
      return Math.random() > 0.5 ? 'questioning' : 'complementary';
    }
    
    if (mainResponse.length > 400) {
      return 'supportive';
    }

    const types: ('supportive' | 'questioning' | 'complementary')[] = ['supportive', 'questioning', 'complementary'];
    return types[Math.floor(Math.random() * types.length)];
  }



  // 대화 맥락 요약
  private generateConversationContext(conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }>): string {
    if (conversationHistory.length === 0) return '';
    
    const recentMessages = conversationHistory.slice(-5);
    return recentMessages.map(msg => `${msg.role}: ${msg.content.slice(0, 100)}`).join('\n');
  }
}

// 싱글톤 인스턴스
export const agentOrchestrator = new AgentOrchestrator();
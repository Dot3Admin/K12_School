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

  // 리액션 응답 생성 - 🔥 순차적 누적 대화 맥락 적용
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

    // 1-2개의 리액션 봇만 선택 (너무 많으면 시끄러움)
    const selectedReactionAgents = this.selectReactionAgents(availableAgents, 2);
    const reactionResponses = [];

    // 🎯 누적 대화 맥락: 각 에이전트가 이전 에이전트들의 응답을 참고
    let cumulativeContext = [...conversationHistory];
    
    // 메인 응답을 맥락에 추가
    cumulativeContext.push({
      role: 'assistant',
      content: `[${mainResponse.agentName}] ${mainResponse.content}`
    });

    console.log(`[오케스트레이터] 순차적 리액션 생성 시작 - ${selectedReactionAgents.length}개 에이전트`);

    // 🔄 순차적 처리: 각 에이전트가 이전 응답들을 참고하여 답변
    for (let i = 0; i < selectedReactionAgents.length; i++) {
      const agent = selectedReactionAgents[i];
      
      try {
        console.log(`[오케스트레이터] ${i + 1}번째 리액션: ${agent.name} (맥락: ${cumulativeContext.length}개 메시지)`);

        // 🔥 리액션 봇도 페르소나 강화 적용
        const enhancedPersona = enhanceAgentPersona(
          agent.name,
          agent.description || '',
          agent.category || '',
          agent.upperCategory || '',
          agent.lowerCategory || '',
          agent.speechStyle || '친근하고 도움이 되는 말투',
          agent.personality || '친절하고 전문적인 성격으로 정확한 정보를 제공'
        );

        const reactionType = this.determineReactionType(originalQuestion, mainResponse.content);
        const reactionPrompt = this.createReactionPrompt(
          agent, 
          originalQuestion, 
          mainResponse, 
          reactionType,
          enhancedPersona // 강화된 페르소나 전달
        );

        // 📝 누적 대화 맥락을 포함한 메시지 구성
        const contextualMessage = this.buildContextualMessage(
          originalQuestion,
          mainResponse,
          reactionResponses, // 이전 리액션들
          cumulativeContext
        );

        const response = await this.openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            { role: 'system', content: reactionPrompt },
            { role: 'user', content: contextualMessage }
          ],
          max_tokens: 300,
          temperature: 0.8
        });

        const agentResponse = {
          agentId: agent.id,
          agentName: agent.name,
          content: response.choices[0].message.content || '좋은 의견이네요!',
          reactionType
        };

        reactionResponses.push(agentResponse);

        // 🎯 현재 에이전트의 응답을 다음 에이전트를 위해 맥락에 추가
        cumulativeContext.push({
          role: 'assistant',
          content: `[${agent.name}] ${agentResponse.content}`
        });

        console.log(`[오케스트레이터] ${agent.name} 응답 완료: ${agentResponse.content.slice(0, 50)}...`);

      } catch (error) {
        console.error(`[오케스트레이터] 리액션 생성 오류 (${agent.name}):`, error);
      }
    }

    console.log(`[오케스트레이터] 순차적 리액션 생성 완료 - ${reactionResponses.length}개 응답`);
    return reactionResponses;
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

  // 📝 누적 대화 맥락을 포함한 메시지 구성
  private buildContextualMessage(
    originalQuestion: string,
    mainResponse: { agentName: string; content: string },
    previousReactions: Array<{ agentName: string; content: string }>,
    cumulativeContext: Array<{ role: 'user' | 'assistant'; content: string }>
  ): string {
    let message = `**원래 질문:** "${originalQuestion}"\n\n`;
    
    // 메인 응답 추가
    message += `**${mainResponse.agentName}의 답변:**\n"${mainResponse.content}"\n\n`;
    
    // 이전 리액션들 추가 (순차적 맥락)
    if (previousReactions.length > 0) {
      message += `**이전 참여자들의 의견:**\n`;
      previousReactions.forEach((reaction, index) => {
        message += `${index + 1}. ${reaction.agentName}: "${reaction.content}"\n`;
      });
      message += `\n`;
    }
    
    message += `**지침:** 위의 대화 흐름을 참고하여 당신만의 고유한 관점으로 자연스럽게 참여해주세요.`;
    
    return message;
  }

  // 리액션 프롬프트 생성 (페르소나 강화)
  private createReactionPrompt(
    agent: Agent, 
    originalQuestion: string, 
    mainResponse: { agentName: string; content: string }, 
    reactionType: 'supportive' | 'questioning' | 'complementary',
    enhancedPersona?: any
  ): string {
    const basePrompt = `당신은 ${agent.name}입니다.
    
**당신의 고유한 정체성:**
- 이름: ${agent.name}
- 설명: ${agent.description}
- 전문분야: ${agent.lowerCategory || agent.category || '일반상담'}
- 말투: ${enhancedPersona?.speechStyle || agent.speechStyle || '친근하고 도움이 되는 말투'}
- 성격: ${enhancedPersona?.personality || agent.personality || '친절하고 사려깊은 성격'}

**중요 지침:**
- 오직 ${agent.name}로서만 응답하세요. 다른 에이전트의 관점이나 이름을 언급하지 마세요.
- 당신만의 고유한 전문성과 경험을 바탕으로 의견을 제시하세요.
- "○○ 관점:", "○○의 관점에서" 같은 표현을 절대 사용하지 마세요.
- 자연스럽고 직관적으로 본인의 생각을 표현하세요.

앞선 답변을 참고하여 ${agent.name}로서 본인만의 의견을 덧붙여 주세요.`;

    const reactionPrompts = {
      supportive: `${basePrompt}

**응답 방식: 지지적 반응**
- 앞선 답변에 동의하며 본인만의 긍정적 시각을 추가하세요
- "맞아요", "좋은 이야기네요", "저도 그렇게 생각해요" 등으로 자연스럽게 시작
- ${agent.name}으로서의 경험이나 지식을 바탕으로 1-2문장 덧붙이기
- 다른 에이전트 이름이나 "○○ 관점" 표현 금지`,

      questioning: `${basePrompt}

**응답 방식: 호기심 표현**
- 앞선 답변을 듣고 ${agent.name}으로서 자연스럽게 궁금한 점을 물어보세요
- "궁금한데", "혹시", "그런데" 등으로 시작하여 추가 질문 제시
- 본인의 전문 분야에서 나올 법한 자연스러운 호기심 표현
- 다른 에이전트 이름이나 "○○ 관점" 표현 금지`,

      complementary: `${basePrompt}

**응답 방식: 보완 정보 제공**
- ${agent.name}의 전문성을 살려 추가 정보나 다른 접근법을 제시하세요
- "제가 알기로는", "경험상", "보통은" 등으로 자연스럽게 시작
- 본인만의 지식이나 경험을 바탕으로 유용한 정보 추가
- 다른 에이전트 이름이나 "○○ 관점" 표현 금지`
    };

    return reactionPrompts[reactionType];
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
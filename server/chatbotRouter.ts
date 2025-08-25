// 협업형 다중 에이전트 시스템 - 챗봇 라우터
// 사용자 질문을 분석하여 최적의 챗봇을 선택하는 시스템

import OpenAI from 'openai';

export interface Agent {
  id: number;
  name: string;
  description: string;
  category?: string;
  upperCategory?: string;
  lowerCategory?: string;
  detailCategory?: string;
  personality?: string;
  speechStyle?: string;
  expertise?: string;
}

export interface RouterAnalysis {
  selectedAgentId: number;
  selectedAgentName: string;
  confidence: number;
  reasoning: string;
  questionType: 'technical' | 'academic' | 'general' | 'social' | 'creative';
  urgency: 'high' | 'medium' | 'low';
}

class ChatbotRouter {
  private openai: OpenAI;

  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }

  // 메인 라우팅 함수: 질문을 분석하여 최적의 챗봇 선택
  async routeQuestion(
    question: string, 
    availableAgents: Agent[], 
    conversationContext?: string
  ): Promise<RouterAnalysis> {
    
    console.log(`[라우터] 질문 분석 시작: "${question.slice(0, 100)}..."`);
    console.log(`[라우터] 사용 가능한 에이전트: ${availableAgents.length}개`);

    try {
      // 에이전트 목록을 문자열로 변환
      const agentList = availableAgents.map((agent, index) => 
        `${index + 1}. ${agent.name} (ID: ${agent.id})
   - 설명: ${agent.description}
   - 카테고리: ${agent.category || '일반'}/${agent.upperCategory || ''}/${agent.lowerCategory || ''}
   - 전문분야: ${agent.expertise || agent.detailCategory || '일반상담'}
   - 성격: ${agent.personality || '친근함'}`
      ).join('\n\n');

      // 라우터 전용 프롬프트 생성
      const routerPrompt = this.createRouterPrompt(question, agentList, conversationContext);

      // the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
      const response = await this.openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "당신은 사용자 질문을 분석하여 가장 적합한 AI 어시스턴트를 선택하는 전문 라우터입니다. 질문의 주제, 복잡도, 전문성 요구사항을 분석하여 최적의 에이전트를 선택하세요."
          },
          {
            role: "user", 
            content: routerPrompt
          }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3 // 일관성을 위해 낮은 temperature 사용
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      // 결과 검증 및 기본값 설정
      const selectedAgent = availableAgents.find(agent => 
        agent.id === result.selectedAgentId || agent.name === result.selectedAgentName
      );

      if (!selectedAgent) {
        // 선택 실패 시 첫 번째 에이전트를 기본값으로 사용
        console.log('[라우터] 에이전트 선택 실패, 첫 번째 에이전트 사용');
        return {
          selectedAgentId: availableAgents[0].id,
          selectedAgentName: availableAgents[0].name,
          confidence: 0.5,
          reasoning: '라우터 분석 실패로 기본 에이전트 선택',
          questionType: 'general',
          urgency: 'medium'
        };
      }

      const analysis: RouterAnalysis = {
        selectedAgentId: selectedAgent.id,
        selectedAgentName: selectedAgent.name,
        confidence: Math.min(Math.max(result.confidence || 0.7, 0), 1),
        reasoning: result.reasoning || '전문성 기반 선택',
        questionType: result.questionType || 'general',
        urgency: result.urgency || 'medium'
      };

      console.log(`[라우터] 선택된 에이전트: ${analysis.selectedAgentName} (신뢰도: ${analysis.confidence})`);
      console.log(`[라우터] 선택 이유: ${analysis.reasoning}`);

      return analysis;

    } catch (error) {
      console.error('[라우터] 분석 중 오류:', error);
      
      // 오류 시 기본 에이전트 선택
      return {
        selectedAgentId: availableAgents[0].id,
        selectedAgentName: availableAgents[0].name,
        confidence: 0.5,
        reasoning: 'API 오류로 인한 기본 선택',
        questionType: 'general',
        urgency: 'medium'
      };
    }
  }

  // 라우터 전용 프롬프트 생성
  private createRouterPrompt(question: string, agentList: string, conversationContext?: string): string {
    return `
다음 사용자 질문을 분석하여 가장 적합한 AI 어시스턴트를 선택해주세요.

**사용자 질문:**
"${question}"

${conversationContext ? `**대화 맥락:**
${conversationContext}` : ''}

**사용 가능한 AI 어시스턴트 목록:**
${agentList}

**분석 기준:**
1. 질문의 주제와 에이전트의 전문분야 일치도
2. 질문의 복잡도와 에이전트의 전문성 수준
3. 질문 유형 (기술적/학술적/일반적/사회적/창의적)
4. 사용자가 필요로 하는 응답 스타일

**응답 형식 (JSON):**
{
  "selectedAgentId": 선택된_에이전트의_ID_번호,
  "selectedAgentName": "선택된_에이전트_이름",
  "confidence": 0.0-1.0_사이의_신뢰도_점수,
  "reasoning": "선택한 이유를 구체적으로 설명",
  "questionType": "technical|academic|general|social|creative",
  "urgency": "high|medium|low"
}

가장 적합한 에이전트를 신중하게 선택하고, 선택 이유를 명확하게 설명해주세요.`;
  }

  // 질문 유형 분석 (추가 분석용)
  async analyzeQuestionType(question: string): Promise<{
    type: string;
    complexity: 'simple' | 'moderate' | 'complex';
    domain: string;
    keywords: string[];
  }> {
    try {
      const analysisPrompt = `
다음 질문을 분석해주세요:
"${question}"

다음 형식으로 분석 결과를 JSON으로 반환해주세요:
{
  "type": "질문의 유형 (설명요청, 문제해결, 의견묻기, 정보검색 등)",
  "complexity": "simple|moderate|complex",
  "domain": "주제 도메인 (공학, 경영, 인문학, 일상생활 등)",
  "keywords": ["핵심", "키워드", "목록"]
}`;

      // the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
      const response = await this.openai.chat.completions.create({
        model: "gpt-5",
        messages: [{ role: "user", content: analysisPrompt }],
        response_format: { type: "json_object" },
        temperature: 0.2,
        max_completion_tokens: 500
      });

      return JSON.parse(response.choices[0].message.content || '{}');
    } catch (error) {
      console.error('[라우터] 질문 유형 분석 오류:', error);
      return {
        type: '일반질문',
        complexity: 'moderate',
        domain: '일반',
        keywords: []
      };
    }
  }
}

// 싱글톤 인스턴스
export const chatbotRouter = new ChatbotRouter();
// 메시지 큐 시스템 - 챗봇이 대화 맥락을 파악하여 대답할 수 있도록 함

interface QueuedMessage {
  id: string;
  groupChatId: number;
  content: string;
  senderId?: string;
  agentId?: number;
  timestamp: Date;
  processed: boolean;
}

interface ConversationContext {
  groupChatId: number;
  recentMessages: Array<{
    role: 'user' | 'assistant';
    content: string;
    agentName?: string;
    userName?: string;
    timestamp: Date;
  }>;
  conversationSummary: string;
  participants: Array<{
    userId?: string;
    agentId?: number;
    name: string;
  }>;
}

class MessageQueue {
  private queue: QueuedMessage[] = [];
  private processing = false;
  private conversationContexts = new Map<number, ConversationContext>();

  // 메시지를 큐에 추가
  enqueue(message: Omit<QueuedMessage, 'id' | 'timestamp' | 'processed'>) {
    const queuedMessage: QueuedMessage = {
      ...message,
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date(),
      processed: false
    };
    
    this.queue.push(queuedMessage);
    console.log(`메시지 큐에 추가: ${queuedMessage.content.slice(0, 50)}...`);
    
    // 큐 처리 시작
    this.processQueue();
    
    return queuedMessage.id;
  }

  // 큐 처리
  private async processQueue() {
    if (this.processing) return;
    this.processing = true;

    try {
      while (this.queue.length > 0) {
        const message = this.queue.shift();
        if (!message || message.processed) continue;

        await this.processMessage(message);
        message.processed = true;
      }
    } catch (error) {
      console.error('메시지 큐 처리 중 오류:', error);
    } finally {
      this.processing = false;
    }
  }

  // 개별 메시지 처리
  private async processMessage(message: QueuedMessage) {
    console.log(`메시지 처리 중: ${message.content.slice(0, 50)}...`);
    
    // 대화 맥락 업데이트
    await this.updateConversationContext(message);
  }

  // 대화 맥락 업데이트
  private async updateConversationContext(message: QueuedMessage) {
    const { storage } = await import('./storage');
    
    try {
      // 그룹 채팅의 모든 메시지 가져오기
      const allMessages = await storage.getGroupChatMessages(message.groupChatId);
      
      // 🔍 토픽 경계 찾기: 최신 @모두 멘션부터 시작 (단, 최소 3개 이전 메시지 포함)
      let topicStartIndex = -1;
      for (let i = allMessages.length - 1; i >= 0; i--) {
        const msg = allMessages[i];
        if (!msg.isBot && (msg.content.includes('@모두') || msg.content.includes('@all'))) {
          topicStartIndex = i;
          console.log(`[📍 토픽 경계] ${topicStartIndex}번째 메시지부터 현재 토픽 시작: "${msg.content.substring(0, 30)}..."`);
          break;
        }
      }
      
      // 🎯 토픽 시작점을 최소 3개 이전 메시지로 확장 (컨텍스트 확보)
      if (topicStartIndex !== -1) {
        topicStartIndex = Math.max(0, topicStartIndex - 3);
        console.log(`[📍 컨텍스트 확장] 토픽 시작을 ${topicStartIndex}번째로 확장하여 충분한 컨텍스트 확보`);
      }
      
      // 토픽 경계가 없으면 최근 15개 메시지 사용 (폴백)
      let recentMessages;
      if (topicStartIndex === -1) {
        recentMessages = allMessages.slice(-15);
        console.log(`[📍 폴백] @모두 토픽이 없어 최근 ${recentMessages.length}개 메시지 사용`);
      } else {
        const topicMessages = allMessages.slice(topicStartIndex);
        recentMessages = topicMessages.slice(-15);
        console.log(`[📍 토픽] ${topicMessages.length}개 메시지 중 최근 ${recentMessages.length}개 사용`);
      }
      
      // 메시지를 역할별로 변환
      const conversationHistory = await Promise.all(
        recentMessages.map(async (msg) => {
          let role: 'user' | 'assistant' = 'user';
          let name = '';
          
          if (msg.agentId) {
            role = 'assistant';
            const agent = await storage.getAgent(msg.agentId);
            name = agent?.name || 'AI 어시스턴트';
          } else if (msg.senderId) {
            const user = await storage.getUser(msg.senderId);
            name = user?.name || '사용자';
          }
          
          return {
            role,
            content: msg.content,
            agentName: role === 'assistant' ? name : undefined,
            userName: role === 'user' ? name : undefined,
            timestamp: msg.createdAt || new Date()
          };
        })
      );

      // 대화 요약 생성 (최근 대화가 길 경우)
      let conversationSummary = '';
      if (conversationHistory.length > 10) {
        conversationSummary = this.generateConversationSummary(conversationHistory.slice(0, -5));
      }

      // 참여자 목록 구성
      const participants = await this.getGroupChatParticipants(message.groupChatId);

      // 맥락 저장
      this.conversationContexts.set(message.groupChatId, {
        groupChatId: message.groupChatId,
        recentMessages: conversationHistory,
        conversationSummary,
        participants
      });

      console.log(`그룹 채팅 ${message.groupChatId} 대화 맥락 업데이트: ${conversationHistory.length}개 메시지`);
      
    } catch (error) {
      console.error('대화 맥락 업데이트 중 오류:', error);
    }
  }

  // 그룹 채팅 참여자 목록 가져오기
  private async getGroupChatParticipants(groupChatId: number) {
    const { storage } = await import('./storage');
    const participants = [];

    try {
      // 사용자 멤버들
      const members = await storage.getGroupChatMembers(groupChatId);
      for (const member of members) {
        const user = await storage.getUser(member.userId);
        if (user) {
          participants.push({
            userId: user.id,
            name: user.name || user.username
          });
        }
      }

      // 챗봇 에이전트들
      const agents = await storage.getGroupChatAgents(groupChatId);
      for (const groupAgent of agents) {
        const agent = await storage.getAgent(groupAgent.agentId);
        if (agent) {
          participants.push({
            agentId: agent.id,
            name: agent.name
          });
        }
      }
    } catch (error) {
      console.error('참여자 목록 가져오기 중 오류:', error);
    }

    return participants;
  }

  // 대화 요약 생성 (개선된 버전)
  private generateConversationSummary(messages: Array<{role: string, content: string, agentName?: string, userName?: string}>) {
    if (messages.length === 0) return '';

    const topics = new Set<string>();
    const speakers = new Set<string>();
    const recentQuestions: string[] = [];
    
    // 주요 키워드와 화자 추출
    messages.forEach(msg => {
      // 화자 정보
      if (msg.agentName) speakers.add(msg.agentName);
      if (msg.userName) speakers.add(msg.userName);
      
      // 질문 수집
      if (msg.content.includes('?') || msg.content.includes('？')) {
        recentQuestions.push(msg.content.slice(0, 100));
      }
      
      // 주요 키워드 추출 (한국어 특화)
      const keywords = msg.content
        .split(/\s+/)
        .filter(word => word.length > 2 && 
          !['있는', '하는', '그런', '이런', '같은', '또는', '그리고', '하지만', '그래서', '때문에'].includes(word))
        .slice(0, 3);
      
      keywords.forEach(keyword => topics.add(keyword));
    });

    const topicList = Array.from(topics).slice(0, 7);
    const speakerList = Array.from(speakers).slice(0, 5);
    const questionList = recentQuestions.slice(-2); // 최근 2개 질문
    
    let summary = `이전 대화 주제: ${topicList.join(', ')}`;
    if (speakerList.length > 0) summary += `. 참여자: ${speakerList.join(', ')}`;
    if (questionList.length > 0) summary += `. 최근 질문: ${questionList.join(' | ')}`;
    
    return summary;
  }

  // 특정 그룹 채팅의 대화 맥락 가져오기
  getConversationContext(groupChatId: number): ConversationContext | null {
    return this.conversationContexts.get(groupChatId) || null;
  }

  // 챗봇을 위한 향상된 대화 히스토리 생성
  generateEnhancedConversationHistory(groupChatId: number): Array<{role: 'user' | 'assistant', content: string}> {
    const context = this.getConversationContext(groupChatId);
    if (!context) return [];

    let conversationHistory = [];

    // 대화 요약이 있으면 먼저 추가
    if (context.conversationSummary) {
      conversationHistory.push({
        role: 'assistant' as const,
        content: `[이전 대화 요약] ${context.conversationSummary}`
      });
    }

    // 최근 메시지들 추가 (역할과 화자명 포함)
    const recentMessages = context.recentMessages.slice(-10);
    conversationHistory.push(...recentMessages.map(msg => ({
      role: msg.role,
      content: msg.role === 'assistant' 
        ? `[${msg.agentName}] ${msg.content}`
        : `[${msg.userName}] ${msg.content}`
    })));

    return conversationHistory;
  }

  // 큐 상태 확인
  getQueueStatus() {
    return {
      queueLength: this.queue.length,
      processing: this.processing,
      contextCount: this.conversationContexts.size
    };
  }
  
  // 메시지 큐 상태 정리 (메모리 최적화)
  cleanupOldContexts(maxAge: number = 1000 * 60 * 60 * 2) { // 2시간
    const now = Date.now();
    
    for (const [groupChatId, context] of Array.from(this.conversationContexts.entries())) {
      const lastMessageTime = context.recentMessages.length > 0 
        ? new Date(context.recentMessages[context.recentMessages.length - 1].timestamp).getTime()
        : 0;
        
      if (now - lastMessageTime > maxAge) {
        this.conversationContexts.delete(groupChatId);
        console.log(`대화 맥락 정리: ${groupChatId}`);
      }
    }
  }
}

// 싱글톤 인스턴스
export const messageQueue = new MessageQueue();
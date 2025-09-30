// AI 응답 생성 전용 큐 시스템
// 메시지 중복 처리와 순차 실행을 보장

import type { Agent } from '@db/schema';

interface AIResponseTask {
  id: string;
  groupChatId: number;
  content: string;
  availableAgents: Agent[];
  userId: string;
  userTurnId: string;
  detectedLanguage: string;
  timestamp: Date;
  processed: boolean;
}

class AIResponseQueue {
  private queue: AIResponseTask[] = [];
  private processing = false;

  // AI 응답 작업을 큐에 추가
  enqueue(task: Omit<AIResponseTask, 'id' | 'timestamp' | 'processed'>) {
    const queuedTask: AIResponseTask = {
      ...task,
      id: `ai_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      timestamp: new Date(),
      processed: false
    };
    
    this.queue.push(queuedTask);
    console.log(`[🎭 AI 큐 추가] ${queuedTask.content.slice(0, 50)}... (큐 크기: ${this.queue.length})`);
    
    // 큐 처리 시작 (비동기로 실행)
    this.processQueue();
    
    return queuedTask.id;
  }

  // 큐 순차 처리 (단일 소비자 패턴)
  private async processQueue() {
    if (this.processing) {
      console.log(`[🎭 AI 큐 대기] 이미 처리 중 - 현재 큐 크기: ${this.queue.length}`);
      return;
    }
    
    this.processing = true;

    try {
      while (this.queue.length > 0) {
        const task = this.queue.shift();
        if (!task || task.processed) continue;

        console.log(`[🎭 AI 큐 처리] ${task.content.slice(0, 50)}... (남은 작업: ${this.queue.length})`);
        
        await this.processAIResponse(task);
        task.processed = true;
      }
    } catch (error) {
      console.error('[🎭 AI 큐 오류]:', error);
    } finally {
      this.processing = false;
      console.log(`[🎭 AI 큐 완료] 모든 작업 처리 완료`);
    }
  }

  // 개별 AI 응답 생성 처리
  private async processAIResponse(task: AIResponseTask) {
    const { groupChatId, content, availableAgents, userId, userTurnId, detectedLanguage } = task;
    
    try {
      // orchestrator 임포트 및 싱글톤 가져오기
      const { AgentOrchestrator } = await import('./agentOrchestrator');
      const orchestrator = AgentOrchestrator.getInstance();

      console.log(`[🔥 AI 큐 워커] @모두 메시지 처리 시작 - ${availableAgents.length}개 에이전트`);

      // AI 응답 생성 (orchestrator가 내부에서 SSE 브로드캐스트 처리)
      const scenarioResponses = await orchestrator.generateScenarioBasedResponse(
        content,
        availableAgents,
        groupChatId,
        userId,
        userTurnId,
        detectedLanguage
      );

      console.log(`[✅ AI 큐 워커] ${scenarioResponses.length}개 응답 생성 완료`);

    } catch (error) {
      console.error(`[❌ AI 큐 워커 오류] groupChatId=${groupChatId}:`, error);
      
      // 오류 발생 시 typing_end 발송
      try {
        const { broadcastGroupChatStatus } = await import('./index');
        await broadcastGroupChatStatus(groupChatId, 'typing_end');
        console.log(`[🚨 AI 큐 복구] typing_end 발송으로 오류 복구`);
      } catch (broadcastError) {
        console.error(`[🚨 AI 큐 심각] typing_end 발송 실패:`, broadcastError);
      }
    }
  }

  // 큐 상태 확인
  getQueueStatus() {
    return {
      queueLength: this.queue.length,
      processing: this.processing
    };
  }

  // 특정 그룹 채팅의 대기 중인 작업 확인
  hasPendingTasks(groupChatId: number): boolean {
    return this.queue.some(task => task.groupChatId === groupChatId && !task.processed);
  }
}

// 싱글톤 인스턴스
export const aiResponseQueue = new AIResponseQueue();

import OpenAI from 'openai';
import { storage } from './storage';
import { CharacterState, ScenarioSummary } from '@shared/schema';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const TOKEN_LIMIT = 3000;
const SUMMARY_TOKEN_TARGET = 500;

export function estimateTokenCount(text: string): number {
  const koreanCharCount = (text.match(/[\u3131-\uD79D]/g) || []).length;
  const otherCharCount = text.length - koreanCharCount;
  
  // 🔧 더 정확한 토큰 계산 (OpenAI 실제 토큰과 유사하게)
  // 한글: 1글자 ≈ 2.5 토큰, 영문: 1글자 ≈ 0.4 토큰 (단어 기준)
  return Math.ceil(koreanCharCount * 2.5 + otherCharCount * 0.4);
}

export function countThreadTokens(messages: any[]): number {
  let totalTokens = 0;
  
  for (const msg of messages) {
    const senderPrefix = msg.senderId ? 'User: ' : (msg.agentId ? 'Agent: ' : 'System: ');
    totalTokens += estimateTokenCount(senderPrefix + msg.content);
  }
  
  return totalTokens;
}

// 🎯 구조화된 시나리오 요약 생성 (캐릭터 상태 + 스토리 요약)
export async function generateStructuredSummary(
  groupChatId: number,
  messages: any[]
): Promise<ScenarioSummary> {
  try {
    // 에이전트 정보 조회
    const groupAgents = await storage.getGroupChatAgents(groupChatId);
    const agentNames = groupAgents?.map(a => a.name) || [];
    
    // 대화 텍스트 생성
    const conversationText = messages.map(msg => {
      if (msg.senderId) {
        return `User: ${msg.content}`;
      } else if (msg.agentId) {
        const agentName = msg.agent?.name || `Agent ${msg.agentId}`;
        return `${agentName}: ${msg.content}`;
      } else {
        return `System: ${msg.content}`;
      }
    }).join('\n');

    // 구조화된 요약 생성 프롬프트
    const summaryPrompt = `다음 대화를 구조화된 형태로 요약해주세요. 반드시 JSON 형식으로 응답하세요.

참여 캐릭터: ${agentNames.join(', ')}

대화 내용:
${conversationText}

다음 JSON 형식으로 응답하세요:
{
  "storySummary": "전체 스토리 요약 (사건 전개, 주요 결론)",
  "characterStates": [
    {
      "name": "캐릭터 이름",
      "style": "말투/스타일 특징",
      "currentRelations": {"다른캐릭터": "관계변화"},
      "emotionalState": "현재 감정 상태"
    }
  ]
}`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: "당신은 대화를 구조화된 형태로 요약하는 전문가입니다. 캐릭터별 상태, 관계 변화, 감정을 추적하며 JSON 형식으로 요약합니다."
        },
        {
          role: "user",
          content: summaryPrompt
        }
      ],
      response_format: { type: "json_object" },
      max_tokens: 800,
      temperature: 0.3
    });

    const summaryData = JSON.parse(response.choices[0]?.message?.content || '{}');
    
    return {
      storySummary: summaryData.storySummary || "요약 생성 실패",
      characterStates: summaryData.characterStates || [],
      turnCount: messages.length,
      lastUpdatedAt: new Date()
    };
  } catch (error) {
    console.error('[🎯 STRUCTURED SUMMARY ERROR]:', error);
    // 폴백: 기본 구조 반환
    return {
      storySummary: "요약 생성 중 오류 발생",
      characterStates: [],
      turnCount: messages.length,
      lastUpdatedAt: new Date()
    };
  }
}

export async function summarizeThread(groupChatId: number): Promise<void> {
  try {
    console.log(`[🔄 THREAD SUMMARIZATION] Starting for group chat ${groupChatId}`);
    
    let messages = await storage.getGroupChatMessages(groupChatId);
    
    if (messages.length === 0) {
      console.log(`[🔄 THREAD SUMMARIZATION] No messages to summarize`);
      return;
    }
    
    let totalTokens = countThreadTokens(messages);
    console.log(`[🔄 THREAD SUMMARIZATION] Initial tokens: ${totalTokens}`);
    
    if (totalTokens <= TOKEN_LIMIT) {
      console.log(`[🔄 THREAD SUMMARIZATION] Token count ${totalTokens} is below limit ${TOKEN_LIMIT}, no summarization needed`);
      return;
    }
    
    let iterationCount = 0;
    const MAX_ITERATIONS = 5;
    
    while (totalTokens > TOKEN_LIMIT && iterationCount < MAX_ITERATIONS) {
      iterationCount++;
      console.log(`[🔄 THREAD SUMMARIZATION] Iteration ${iterationCount}: ${totalTokens} tokens`);
      
      const messagesNeededToDelete = Math.ceil(messages.length * 0.7);
      const messagesToSummarize = messages.slice(0, messagesNeededToDelete);
      const messagesToKeep = messages.slice(messagesNeededToDelete);
      
      if (messagesToSummarize.length === 0) {
        console.log(`[🔄 THREAD SUMMARIZATION] No more messages to summarize, stopping`);
        break;
      }
      
      const conversationText = messagesToSummarize.map(msg => {
        if (msg.senderId) {
          return `User: ${msg.content}`;
        } else if (msg.agentId) {
          const agentName = msg.agent?.name || `Agent ${msg.agentId}`;
          return `${agentName}: ${msg.content}`;
        } else {
          return `System: ${msg.content}`;
        }
      }).join('\n');
      
      // 🎯 구조화된 요약 생성
      const structuredSummary = await generateStructuredSummary(groupChatId, messagesToSummarize);
      
      console.log(`[🔄 THREAD SUMMARIZATION] Structured summary created: ${structuredSummary.storySummary.substring(0, 100)}...`);
      
      // DB에 시나리오 요약 저장
      await storage.saveScenarioSummary({
        groupChatId,
        storySummary: structuredSummary.storySummary,
        characterStates: structuredSummary.characterStates,
        turnCount: structuredSummary.turnCount
      });
      
      // 오래된 요약 정리 (최신 3개만 유지)
      await storage.deleteOldScenarioSummaries(groupChatId, 3);
      
      // 사용자에게 보여줄 요약 메시지 생성
      const characterSummaries = structuredSummary.characterStates.map(cs => 
        `  • ${cs.name}: ${cs.emotionalState || cs.style}`
      ).join('\n');
      
      const summaryMessage = `📝 **시나리오 요약** (${messagesToSummarize.length}개 메시지, ${structuredSummary.turnCount}턴)\n\n` +
        `**스토리:** ${structuredSummary.storySummary}\n\n` +
        (characterSummaries ? `**캐릭터 상태:**\n${characterSummaries}` : '');
      
      const createdSummary = await storage.createGroupChatMessage({
        groupChatId,
        senderId: null,
        agentId: null,
        content: summaryMessage,
        userTurnId: `summary_${Date.now()}_${iterationCount}`,
        replyOrder: 0,
        senderType: 'system'
      });
      
      console.log(`[🔄 THREAD SUMMARIZATION] Deleting ${messagesToSummarize.length} old messages`);
      const messageIdsToDelete = messagesToSummarize.map(m => m.id).filter(id => id !== undefined);
      if (messageIdsToDelete.length > 0) {
        await storage.deleteGroupChatMessages(messageIdsToDelete);
      }
      
      messages = [
        createdSummary,
        ...messagesToKeep
      ];
      
      totalTokens = countThreadTokens(messages);
      console.log(`[🔄 THREAD SUMMARIZATION] After iteration ${iterationCount}: ${totalTokens} tokens`);
    }
    
    if (totalTokens > TOKEN_LIMIT) {
      console.warn(`[🔄 THREAD SUMMARIZATION] Warning: Still ${totalTokens} tokens after ${iterationCount} iterations (limit: ${TOKEN_LIMIT})`);
    } else {
      console.log(`[🔄 THREAD SUMMARIZATION] Complete after ${iterationCount} iterations. Final token count: ${totalTokens}`);
    }
    
  } catch (error) {
    console.error('[🔄 THREAD SUMMARIZATION ERROR]:', error);
    throw error;
  }
}

export async function checkAndTrimThread(groupChatId: number): Promise<void> {
  try {
    const messages = await storage.getGroupChatMessages(groupChatId);
    const totalTokens = countThreadTokens(messages);
    
    if (totalTokens > TOKEN_LIMIT) {
      console.log(`[🔄 AUTO-TRIM] Thread ${groupChatId} exceeds ${TOKEN_LIMIT} tokens (${totalTokens}), triggering summarization`);
      await summarizeThread(groupChatId);
    }
  } catch (error) {
    console.error('[🔄 AUTO-TRIM ERROR]:', error);
  }
}

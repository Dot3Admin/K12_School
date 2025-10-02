import OpenAI from 'openai';
import { storage } from './storage';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const TOKEN_LIMIT = 3000;
const SUMMARY_TOKEN_TARGET = 500;

export function estimateTokenCount(text: string): number {
  const koreanCharCount = (text.match(/[\u3131-\uD79D]/g) || []).length;
  const otherCharCount = text.length - koreanCharCount;
  
  return Math.ceil(koreanCharCount / 2 + otherCharCount / 4);
}

export function countThreadTokens(messages: any[]): number {
  let totalTokens = 0;
  
  for (const msg of messages) {
    const senderPrefix = msg.senderId ? 'User: ' : (msg.agentId ? 'Agent: ' : 'System: ');
    totalTokens += estimateTokenCount(senderPrefix + msg.content);
  }
  
  return totalTokens;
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
      
      const summaryPrompt = `다음 대화 내용을 간결하게 요약해주세요. 요약에는 반드시 다음 정보를 포함해야 합니다:

1. 누가 무엇을 말했는지 (발화자별 주요 발언)
2. 핵심 주제와 결정사항
3. 감정적 톤이나 캐릭터의 특성 (관련 있는 경우)

요약은 한 단락으로 작성하되, 대화의 맥락과 연속성이 유지되도록 해주세요.

대화 내용:
${conversationText}`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content: "당신은 대화를 정확하고 간결하게 요약하는 전문가입니다. 발화자, 주요 내용, 감정적 톤을 보존하며 요약합니다."
          },
          {
            role: "user",
            content: summaryPrompt
          }
        ],
        max_tokens: SUMMARY_TOKEN_TARGET,
        temperature: 0.3
      });
      
      const summary = response.choices[0]?.message?.content || "이전 대화 요약을 생성할 수 없습니다.";
      
      console.log(`[🔄 THREAD SUMMARIZATION] Summary created: ${summary.substring(0, 100)}...`);
      
      const summaryMessage = `📝 **이전 대화 요약** (${messagesToSummarize.length}개 메시지)\n\n${summary}`;
      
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

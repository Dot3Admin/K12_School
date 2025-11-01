import { searchDocumentChunks } from './documentProcessor';

export async function getRAGContext(agentId: number, question: string): Promise<string> {
  try {
    console.log(`[RAG] Searching document chunks for agent ${agentId}...`);
    
    const chunks = await searchDocumentChunks(agentId, question, 5);
    
    if (chunks.length === 0) {
      console.log('[RAG] No relevant document chunks found');
      return '';
    }
    
    console.log(`[RAG] Found ${chunks.length} relevant chunks`);
    
    const contextParts = [
      '다음은 업로드된 문서에서 관련 정보입니다:',
      '',
      ...chunks.map((chunk: any, index: number) => {
        return `[문서 ${index + 1}]\n${chunk.content}\n`;
      }),
      '위 정보를 참고하여 답변해주세요.'
    ];
    
    return contextParts.join('\n');
    
  } catch (error) {
    console.error('[RAG] Error retrieving context:', error);
    return '';
  }
}

export async function enhancePromptWithRAG(
  agentId: number,
  question: string,
  existingPrompt: string
): Promise<string> {
  const ragContext = await getRAGContext(agentId, question);
  
  if (!ragContext) {
    return existingPrompt;
  }
  
  return `${existingPrompt}\n\n${ragContext}`;
}

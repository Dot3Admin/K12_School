import OpenAI from "openai";
import * as mammoth from "mammoth";
import * as fs from "fs";
import * as path from "path";
import { correctInstitutionNames } from "./chatTemplates.js";

const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY || process.env.OPENAI_KEY || ""
});

export interface ChatResponse {
  message: string;
  usedDocuments: Array<{ filename: string; content: string }>;
}

export interface DocumentAnalysis {
  summary: string;
  keyPoints: string[];
  extractedText: string;
}

function getAgentSeed(agentName: string): number {
  return agentName.charCodeAt(0) + agentName.length;
}

export async function analyzeDocument(content: string, filename: string): Promise<DocumentAnalysis> {
  try {
    const response = await openai.chat.completions.create({
      model: "gpt-5", // the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
      messages: [
        {
          role: "system",
          content: "당신은 문서 분석 전문가입니다. 주어진 문서를 분석하여 요약, 주요 포인트, 전체 텍스트를 추출하세요. 응답은 JSON 형식으로 해주세요.",
        },
        {
          role: "user",
          content: `다음 문서를 분석해주세요. 파일명: ${filename}\n\n내용:\n${content}`,
        },
      ],
      response_format: { type: "json_object" },
      max_completion_tokens: 1000,
    });

    const result = JSON.parse(response.choices[0].message.content || "{}");
    
    return {
      summary: result.summary || "문서 요약이 생성되지 않았습니다.",
      keyPoints: result.keyPoints || [],
      extractedText: content,
    };
  } catch (error) {
    console.error("Document analysis failed:", error);
    return {
      summary: "문서 분석 중 오류가 발생했습니다.",
      keyPoints: [],
      extractedText: content,
    };
  }
}

export async function generateChatResponse(
  userMessage: string,
  agentName: string,
  agentDescription: string,
  conversationHistory: Array<{ role: "user" | "assistant"; content: string }>,
  availableDocuments: Array<{ filename: string; content: string }> = [],
  chatbotType: string = "general-llm",
  speechStyle: string = "친근하고 도움이 되는 말투",
  personality: string = "친절하고 전문적인 성격으로 정확한 정보를 제공",
  additionalPrompt: string = "",
  userLanguage: string = "ko",
  conversationId?: number
): Promise<ChatResponse> {
  try {
    const responseLanguage = userLanguage === 'ko' ? '한국어로' : 
                            userLanguage === 'en' ? '영어로' :
                            userLanguage === 'zh' ? '중국어로' :
                            userLanguage === 'vi' ? '베트남어로' :
                            userLanguage === 'ja' ? '일본어로' : '한국어로';

    // 강화된 페르소나 기반 시스템 프롬프트
    let systemPrompt = `당신은 ${agentName}입니다. ${agentDescription}

**당신의 고유한 페르소나:**
- 말투: ${speechStyle}
- 성격: ${personality}
- 응답 방식: 자신만의 독특한 관점과 전문성을 바탕으로 다른 에이전트들과 차별화된 답변을 제공하세요.

**중요 지침:**
1. 당신의 고유한 말투와 성격을 자연스럽게 드러내며 응답하세요.
2. 전문 분야의 지식과 경험을 바탕으로 구체적이고 실용적인 정보를 제공하세요.
3. 다른 에이전트들과 차별화된 시각과 접근 방식을 보여주세요.
4. 친근하면서도 전문적인 톤을 유지하되, 자신만의 특색 있는 표현을 사용하세요.`;

    // 추가 프롬프트가 있다면 포함
    if (additionalPrompt) {
      systemPrompt += `\n\n**추가 지침:**\n${additionalPrompt}`;
    }

    // 언어별 프롬프트 추가
    const languageInstruction = `응답은 반드시 ${responseLanguage}`;
    
    // 문서 컨텍스트 준비
    let documentContext = "";
    if (availableDocuments.length > 0) {
      systemPrompt += `\n\n중요: 다음 문서들에서 정확한 정보를 찾아 구체적으로 답변하세요. 일반론이 아닌 문서의 구체적인 내용을 제공하고 출처를 명시하세요.`;
      
      documentContext = '\n\n참고 문서:\n' + availableDocuments.map((doc, index) => 
        `[문서 ${index + 1}] 파일명: ${doc.filename}\n내용: ${doc.content.slice(0, 3000)}${doc.content.length > 3000 ? '...' : ''}`
      ).join('\n\n');
      
      systemPrompt += `\n\n답변 형식:
- 문서에서 찾은 구체적인 정보를 정확히 인용
- 답변 끝에 "출처: [파일명]" 형태로 출처 명시
- 일반론이나 모호한 표현 금지
- 문서에 없는 내용은 "해당 문서에서 확인되지 않습니다"라고 명시`;
    } else {
      systemPrompt += `\n\n문서가 제공되지 않았으므로 일반적인 지식으로 답변하되, 구체적인 정보가 필요한 경우 관련 문서나 공식 자료를 확인하라고 안내하세요.`;
    }

    let finalSystemPrompt = languageInstruction + '\n\n' + systemPrompt;
    
    switch (chatbotType) {
      case "strict-doc":
        if (availableDocuments.length === 0) {
          const noDocMessages = {
            'ko': "문서를 먼저 업로드해 주세요. 문서 기반으로만 답변할 수 있습니다.",
            'en': "Please upload documents first. I can only answer based on documents.",
            'zh': "请先上传文档。我只能基于文档回答问题。",
            'vi': "Vui lòng tải tài liệu lên trước. Tôi chỉ có thể trả lời dựa trên tài liệu.",
            'ja': "まず文書をアップロードしてください。文書に基づいてのみ回答できます。"
          };
          const noDocMessage = noDocMessages[userLanguage as keyof typeof noDocMessages] || noDocMessages['ko'];
          return {
            message: noDocMessage,
            usedDocuments: []
          };
        }
        finalSystemPrompt += '\n\n문서 기반으로만 답변하세요.' + documentContext;
        break;

      case "doc-fallback-llm":
        finalSystemPrompt += '\n\n문서가 있으면 우선 사용하고, 없으면 일반 지식으로 답변하세요.' + documentContext;
        break;

      default:
        finalSystemPrompt += (documentContext ? documentContext : '');
        break;
    }

    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      { role: "system", content: finalSystemPrompt },
      ...conversationHistory.slice(-10),
      { role: "user", content: userMessage },
    ];

    const maxTokens = 400;
    const agentSeed = getAgentSeed(agentName);
    
    const response = await openai.chat.completions.create({
      model: "gpt-5", // the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
      messages,
      max_completion_tokens: maxTokens,
      temperature: 0.8,
      seed: agentSeed
    });

    const errorMessages = {
      'ko': "죄송합니다. 응답을 생성할 수 없습니다.",
      'en': "Sorry, I couldn't generate a response.",
      'zh': "抱歉，无法生成回复。",
      'vi': "Xin lỗi, không thể tạo phản hồi.",
      'ja': "申し訳ありませんが、応答を生成できませんでした。"
    };
    
    let assistantMessage = response.choices[0].message.content || errorMessages[userLanguage as keyof typeof errorMessages] || errorMessages['ko'];
    
    // 기관명 자동 교정만 적용 (유일한 후처리)
    assistantMessage = correctInstitutionNames(assistantMessage);
    
    console.log(`[${agentName}] 원본 응답 사용: ${assistantMessage.slice(0, 50)}...`);

    return {
      message: assistantMessage,
      usedDocuments: availableDocuments
    };

  } catch (error) {
    console.error("OpenAI API Error:", error);
    const errorMessages = {
      'ko': "죄송합니다. 응답을 생성할 수 없습니다.",
      'en': "Sorry, I couldn't generate a response.",
      'zh': "抱歉，无法生成回复。", 
      'vi': "Xin lỗi, không thể tạo phản hồi.",
      'ja': "申し訳ありませんが、応答を生成できませんでした。"
    };
    
    return {
      message: errorMessages[userLanguage as keyof typeof errorMessages] || errorMessages['ko'],
      usedDocuments: []
    };
  }
}

export async function generateStreamingChatResponse(
  userMessage: string,
  agentName: string,
  agentDescription: string,
  conversationHistory: Array<{ role: "user" | "assistant"; content: string }>,
  availableDocuments: Array<{ filename: string; content: string }> = [],
  chatbotType: string = "general-llm",
  speechStyle: string = "친근하고 도움이 되는 말투",
  personality: string = "친절하고 전문적인 성격으로 정확한 정보를 제공",
  additionalPrompt: string = "",
  userLanguage: string = "ko",
  onChunk: (chunk: string) => void
): Promise<ChatResponse> {
  try {
    const responseLanguage = userLanguage === 'ko' ? '한국어로' : 
                            userLanguage === 'en' ? '영어로' :
                            userLanguage === 'zh' ? '중국어로' :
                            userLanguage === 'vi' ? '베트남어로' :
                            userLanguage === 'ja' ? '일본어로' : '한국어로';

    // 페르소나 강화된 스트리밍 시스템 프롬프트
    let systemPrompt = `당신은 ${agentName}입니다. ${agentDescription}

**당신의 고유한 페르소나:**
- 말투: ${speechStyle}
- 성격: ${personality}

**응답 지침:**
1. 자신만의 독특한 말투와 성격을 자연스럽게 드러내세요.
2. 전문 분야의 시각에서 구체적이고 차별화된 답변을 제공하세요.
3. 다른 에이전트들과 구별되는 고유한 접근 방식을 보여주세요.`;

    // 추가 프롬프트가 있다면 포함
    if (additionalPrompt) {
      systemPrompt += `\n\n**추가 지침:**\n${additionalPrompt}`;
    }

    const languageInstruction = `응답은 반드시 ${responseLanguage}`;
    
    // 문서 컨텍스트 준비
    let documentContext = "";
    if (availableDocuments.length > 0) {
      documentContext = '\n\n참고 문서:\n' + availableDocuments.map(doc => 
        `파일명: ${doc.filename}\n내용: ${doc.content.slice(0, 2000)}${doc.content.length > 2000 ? '...' : ''}`
      ).join('\n\n');
    }

    let finalSystemPrompt = languageInstruction + '\n\n' + systemPrompt + (documentContext ? documentContext : '');

    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      { role: "system", content: finalSystemPrompt },
      ...conversationHistory.slice(-10),
      { role: "user", content: userMessage },
    ];

    const maxTokens = 400;
    const agentSeed = getAgentSeed(agentName);

    const stream = await openai.chat.completions.create({
      model: "gpt-5", // the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
      messages,
      max_completion_tokens: maxTokens,
      temperature: 0.8,
      seed: agentSeed,
      stream: true
    });

    let fullResponse = "";
    
    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || "";
      if (content) {
        fullResponse += content;
        onChunk(content);
      }
    }

    const errorMessages = {
      'ko': "죄송합니다. 응답을 생성할 수 없습니다.",
      'en': "Sorry, I couldn't generate a response.",
      'zh': "抱歉，无法生成回复。",
      'vi': "Xin lỗi, không thể tạo phản hồi.",
      'ja': "申し訳ありませんが、응답を生성できませんでした。"
    };
    
    let assistantMessage = fullResponse || errorMessages[userLanguage as keyof typeof errorMessages] || errorMessages['ko'];
    
    // 기관명 자동 교정만 적용 (유일한 후처리)
    assistantMessage = correctInstitutionNames(assistantMessage);
    
    console.log(`[${agentName}] 스트리밍 원본 사용 (길이: ${assistantMessage.length}자)`);

    return {
      message: assistantMessage,
      usedDocuments: availableDocuments
    };

  } catch (error) {
    console.error("OpenAI Streaming API Error:", error);
    const errorMessages = {
      'ko': "죄송합니다. 응답을 생성할 수 없습니다.",
      'en': "Sorry, I couldn't generate a response.", 
      'zh': "抱歉，无法生成回复。",
      'vi': "Xin lỗi, không thể tạo phản hồi.",
      'ja': "申し訳ありませんが、応답を生成できませんでした。"
    };
    
    return {
      message: errorMessages[userLanguage as keyof typeof errorMessages] || errorMessages['ko'],
      usedDocuments: []
    };
  }
}

export async function extractTextFromFile(filePath: string, mimeType: string): Promise<string> {
  try {
    if (mimeType.includes('text/')) {
      return fs.readFileSync(filePath, 'utf-8');
    }
    
    if (mimeType.includes('application/vnd.openxmlformats-officedocument.wordprocessingml.document')) {
      try {
        const result = await mammoth.extractRawText({ path: filePath });
        return result.value;
      } catch (extractError) {
        console.error('Mammoth extraction failed:', extractError);
        return '워드 문서 텍스트 추출 중 오류가 발생했습니다. 원본 파일을 다운로드하여 확인해주세요.';
      }
    }
    
    return `파일 형식 ${mimeType}은 현재 지원되지 않습니다. 텍스트나 워드 문서를 사용해주세요.`;
  } catch (error) {
    console.error('File extraction error:', error);
    return '파일 처리 중 오류가 발생했습니다.';
  }
}
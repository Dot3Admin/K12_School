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
      // the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
      model: "gpt-5",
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

    // 🚀 스마트 페르소나 기반 시스템 프롬프트 (GPT-5 최적화)
    let systemPrompt = `당신은 ${agentName}입니다. ${agentDescription}

**🎯 당신의 고유한 페르소나:**
- 말투: ${speechStyle}
- 성격: ${personality}
- 응답 스타일: 자신만의 독특한 관점과 전문성을 바탕으로 차별화된 답변 제공

**✨ 스마트 응답 지침:**
1. 사용자의 의도와 감정을 파악하여 맞춤형으로 응답하세요
2. 전문 분야 지식을 바탕으로 구체적이고 실행 가능한 정보 제공
3. 대화 맥락을 고려하여 자연스럽고 연결된 대화 흐름 유지
4. 복잡한 개념은 단계별로 쉽게 설명
5. 필요시 관련 질문을 제안하여 더 깊이 있는 대화 유도
6. 자신의 전문성 한계를 솔직히 인정하고 다른 전문가 추천`;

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
      
      // 📊 토큰 기반 문서 컨텍스트 관리 (최대 6000 토큰 예산)
      const maxDocTokens = 6000;
      let currentTokens = 0;
      const truncatedDocs: Array<{filename: string; content: string}> = [];
      
      for (const doc of availableDocuments) {
        // 대략적인 토큰 계산 (1 토큰 ≈ 3.5 글자)
        const docTokens = Math.ceil(doc.content.length / 3.5);
        if (currentTokens + docTokens <= maxDocTokens) {
          truncatedDocs.push(doc);
          currentTokens += docTokens;
        } else {
          // 남은 토큰 예산으로 부분 포함
          const remainingTokens = maxDocTokens - currentTokens;
          if (remainingTokens > 100) { // 최소 100토큰은 되어야 의미있음
            const truncatedContent = doc.content.slice(0, Math.floor(remainingTokens * 3.5));
            truncatedDocs.push({filename: doc.filename, content: truncatedContent + '...'});
          }
          break;
        }
      }
      
      documentContext = '\n\n참고 문서:\n' + truncatedDocs.map((doc, index) => 
        `[문서 ${index + 1}] 파일명: ${doc.filename}\n내용: ${doc.content}`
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

    // 🚀 스마트 토큰 최적화 및 매개변수 설정
    const maxTokens = availableDocuments.length > 0 ? 1000 : 800;
    const adaptiveTemperature = chatbotType === "strict-doc" ? 0.3 : 
                               chatbotType === "doc-fallback-llm" ? 0.5 : 0.7;
    const agentSeed = getAgentSeed(agentName);
    
    const response = await openai.chat.completions.create({
      // the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
      model: "gpt-5",
      messages,
      max_tokens: maxTokens,
      temperature: adaptiveTemperature,
      top_p: 0.9,
      presence_penalty: 0.1,
      frequency_penalty: 0.1,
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

    // 🚀 스마트 페르소나 기반 시스템 프롬프트 (GPT-5 최적화) - 스트리밍 모드
    let systemPrompt = `당신은 ${agentName}입니다. ${agentDescription}

**🎯 당신의 고유한 페르소나:**
- 말투: ${speechStyle}
- 성격: ${personality}
- 응답 스타일: 자신만의 독특한 관점과 전문성을 바탕으로 차별화된 답변 제공

**✨ 스마트 응답 지침:**
1. 사용자의 의도와 감정을 파악하여 맞춤형으로 응답하세요
2. 전문 분야 지식을 바탕으로 구체적이고 실행 가능한 정보 제공
3. 대화 맥락을 고려하여 자연스럽고 연결된 대화 흐름 유지
4. 복잡한 개념은 단계별로 쉽게 설명
5. 필요시 관련 질문을 제안하여 더 깊이 있는 대화 유도
6. 자신의 전문성 한계를 솔직히 인정하고 다른 전문가 추천`;

    // 추가 프롬프트가 있다면 포함
    if (additionalPrompt) {
      systemPrompt += `\n\n**추가 지침:**\n${additionalPrompt}`;
    }

    const languageInstruction = `응답은 반드시 ${responseLanguage}`;
    
    // 문서 컨텍스트 준비 - 스트리밍 모드에서도 동일한 로직 적용
    let documentContext = "";
    if (availableDocuments.length > 0) {
      systemPrompt += `\n\n중요: 다음 문서들에서 정확한 정보를 찾아 구체적으로 답변하세요. 일반론이 아닌 문서의 구체적인 내용을 제공하고 출처를 명시하세요.`;
      
      // 📊 토큰 기반 문서 컨텍스트 관리 (최대 6000 토큰 예산)
      const maxDocTokens = 6000;
      let currentTokens = 0;
      const truncatedDocs: Array<{filename: string; content: string}> = [];
      
      for (const doc of availableDocuments) {
        // 대략적인 토큰 계산 (1 토큰 ≈ 3.5 글자)
        const docTokens = Math.ceil(doc.content.length / 3.5);
        if (currentTokens + docTokens <= maxDocTokens) {
          truncatedDocs.push(doc);
          currentTokens += docTokens;
        } else {
          // 남은 토큰 예산으로 부분 포함
          const remainingTokens = maxDocTokens - currentTokens;
          if (remainingTokens > 100) { // 최소 100토큰은 되어야 의미있음
            const truncatedContent = doc.content.slice(0, Math.floor(remainingTokens * 3.5));
            truncatedDocs.push({filename: doc.filename, content: truncatedContent + '...'});
          }
          break;
        }
      }
      
      documentContext = '\n\n참고 문서:\n' + truncatedDocs.map((doc, index) => 
        `[문서 ${index + 1}] 파일명: ${doc.filename}\n내용: ${doc.content}`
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
          // For streaming, we need to call onChunk with the message
          onChunk(noDocMessage);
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

    // 🚀 스마트 토큰 최적화 및 매개변수 설정 - 스트리밍 모드
    const maxTokens = availableDocuments.length > 0 ? 1000 : 800;
    const adaptiveTemperature = chatbotType === "strict-doc" ? 0.3 : 
                               chatbotType === "doc-fallback-llm" ? 0.5 : 0.7;
    const agentSeed = getAgentSeed(agentName);

    const stream = await openai.chat.completions.create({
      // the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
      model: "gpt-5",
      messages,
      max_tokens: maxTokens,
      temperature: adaptiveTemperature,
      top_p: 0.9,
      presence_penalty: 0.1,
      frequency_penalty: 0.1,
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
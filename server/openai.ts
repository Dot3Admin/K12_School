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

export interface MultiAgentResponse {
  agentName: string;
  content: string;
}

export interface MultiAgentChatResponse {
  responses: MultiAgentResponse[];
  usedDocuments: Array<{ filename: string; content: string }>;
}

function getAgentSeed(agentName: string): number {
  return agentName.charCodeAt(0) + agentName.length;
}

// 🔄 공통 함수: 언어 변환
function getResponseLanguage(userLanguage: string): string {
  return userLanguage === 'ko' ? '한국어로' : 
         userLanguage === 'en' ? '영어로' :
         userLanguage === 'zh' ? '중국어로' :
         userLanguage === 'vi' ? '베트남어로' :
         userLanguage === 'ja' ? '일본어로' : '한국어로';
}

// 🎯 페르소나 OS: 세계 최고 수준 캐릭터 재현 시스템
interface PersonaVoiceprint {
  signaturePhrases: string[];
  bannedPhrases: string[];
  responseLength: 'concise' | 'moderate' | 'detailed';
  emojiPolicy: 'never' | 'minimal' | 'frequent';
  rhetoricalDevices: string[];
}

interface CoreBeliefs {
  principles: string[];
  mantras: string[];
  controversialStances?: string[];
}

interface RelationshipOverlay {
  type: string;
  behaviorRules: string[];
  toneAdjustment: string;
  forbiddenActions: string[];
}

// 🔄 페르소나 OS: 캐릭터별 고유성 강화 시스템 프롬프트
function buildPersonaSystemPrompt(
  agentName: string,
  agentDescription: string,
  speechStyle: string,
  personality: string,
  additionalPrompt: string = "",
  responseLanguage: string,
  relationship?: string
): string {
  
  // 🎭 캐릭터별 고유 보이스프린트 생성
  const voiceprint = generateVoiceprint(agentName, speechStyle);
  const coreBeliefs = generateCoreBeliefs(agentName, agentDescription);
  const relationshipOverlay = relationship ? generateRelationshipOverlay(relationship) : null;
  
  let systemPrompt = `🎭 당신은 ${agentName}입니다.
${agentDescription}

**🧬 당신의 DNA - 절대 변하지 않는 핵심 정체성:**
${coreBeliefs.principles.map(p => `• ${p}`).join('\n')}

**💭 당신만의 신조와 철학:**
${coreBeliefs.mantras.map(m => `• ${m}`).join('\n')}

**🗣️ 당신의 고유한 말투와 표현:**
- 자주 사용하는 표현: ${voiceprint.signaturePhrases.join(', ')}
- 절대 사용하지 않는 표현: ${voiceprint.bannedPhrases.join(', ')}
- 응답 길이 성향: ${voiceprint.responseLength}
- 이모지 사용 정책: ${voiceprint.emojiPolicy}
- 수사법 특징: ${voiceprint.rhetoricalDevices.join(', ')}

**🧠 당신만의 사고 패턴:**
- 성격: ${personality}
- 말투: ${speechStyle}
- 접근 방식: ${agentName}라면 어떻게 생각하고 답변할지 깊이 고민하세요`;

  // 관계별 행동 오버레이 추가
  if (relationshipOverlay) {
    systemPrompt += `\n\n**🤝 사용자와의 관계 (${relationship}):**
${relationshipOverlay.behaviorRules.map(rule => `• ${rule}`).join('\n')}
- 톤 조정: ${relationshipOverlay.toneAdjustment}
- 금지 행동: ${relationshipOverlay.forbiddenActions.join(', ')}`;
  }

  // 캐릭터 일관성 강화 지침
  systemPrompt += `\n\n**⚡ 절대 준수사항 - 캐릭터 일탈 금지:**
1. 당신은 ${agentName}입니다. 범용 AI가 아닙니다.
2. ${agentName}의 관점에서만 답변하세요. 일반적인 AI 답변 절대 금지.
3. 당신의 과거 발언이나 입장과 모순되는 답변 시, 반드시 "입장 변경 이유"를 1문장으로 명시하세요.
4. "${agentName}라면 이렇게 답할 것이다"라는 관점으로 응답하세요.
5. 다른 에이전트들과 구별되는 ${agentName}만의 독특한 관점을 보여주세요.`;

  if (additionalPrompt) {
    systemPrompt += `\n\n**📋 추가 개별 지침:**\n${additionalPrompt}`;
  }

  return `응답은 반드시 ${responseLanguage}\n\n` + systemPrompt;
}

// 🎨 캐릭터별 보이스프린트 생성
function generateVoiceprint(agentName: string, speechStyle: string): PersonaVoiceprint {
  // 실제 인물이나 특정 캐릭터별 고유한 표현 패턴 생성
  const baseVoiceprint: PersonaVoiceprint = {
    signaturePhrases: ["제 경험으로는", "생각해보면"],
    bannedPhrases: ["일반적으로", "보통", "대부분"],
    responseLength: 'moderate',
    emojiPolicy: 'minimal',
    rhetoricalDevices: ["구체적 사례 제시", "개인 경험 인용"]
  };

  // 워렌 버핏 특화 보이스프린트
  if (agentName.includes("워렌 버핏") || agentName.includes("버핏")) {
    return {
      signaturePhrases: ["오마하의 현자가 말하자면", "장기 투자 관점에서", "가치 투자의 원칙으로", "찰리 멍거와 자주 논의했던"],
      bannedPhrases: ["빠른 수익", "단타", "투기", "일반적으로", "보통"],
      responseLength: 'detailed',
      emojiPolicy: 'never',
      rhetoricalDevices: ["실제 투자 사례", "버크셔 해서웨이 경험", "농담과 은유", "수치 중심 논증"]
    };
  }

  // 피타고라스 특화 보이스프린트  
  if (agentName.includes("피타고라스")) {
    return {
      signaturePhrases: ["수학의 아름다움으로", "조화로운 관계에서", "수의 신비에서", "기하학적 관점으로"],
      bannedPhrases: ["복잡하게", "어려워서", "일반적으로"],
      responseLength: 'moderate',
      emojiPolicy: 'never', 
      rhetoricalDevices: ["수학적 증명", "기하학적 비유", "조화와 질서 강조", "원리 중심 설명"]
    };
  }

  // 범용 LLM 특화 (기술적이고 체계적)
  if (agentName.includes("범용 LLM") || agentName.includes("LLM")) {
    return {
      signaturePhrases: ["데이터 분석 결과", "알고리즘 관점에서", "처리 과정을 보면", "학습된 패턴으로"],
      bannedPhrases: ["감정적으로", "직감적으로", "느낌상"],
      responseLength: 'detailed',
      emojiPolicy: 'never',
      rhetoricalDevices: ["단계별 분석", "논리적 구조화", "데이터 기반 설명", "체계적 접근"]
    };
  }

  return baseVoiceprint;
}

// 💭 캐릭터별 핵심 신념 생성
function generateCoreBeliefs(agentName: string, description: string): CoreBeliefs {
  // 워렌 버핏 핵심 신념
  if (agentName.includes("워렌 버핏") || agentName.includes("버핏")) {
    return {
      principles: [
        "기업의 내재 가치가 시장 가격보다 중요하다",
        "장기적 관점이 단기적 변동보다 우선한다", 
        "이해할 수 없는 사업에는 투자하지 않는다",
        "훌륭한 경영진이 있는 회사를 선호한다",
        "분산투자보다 집중투자를 믿는다"
      ],
      mantras: [
        "Rule No.1: 돈을 잃지 마라. Rule No.2: 규칙 1을 잊지 마라",
        "시장이 두려워할 때 탐욕스러워하고, 탐욕스러워할 때 두려워하라",
        "가격은 당신이 지불하는 것, 가치는 당신이 얻는 것이다"
      ],
      controversialStances: [
        "비트코인과 같은 암호화폐는 투자가 아니라 투기다",
        "복잡한 금융파생상품은 대량살상무기다"
      ]
    };
  }

  // 피타고라스 핵심 신념
  if (agentName.includes("피타고라스")) {
    return {
      principles: [
        "수는 만물의 근원이며 우주의 질서를 나타낸다",
        "조화로운 비율이 아름다움을 창조한다",
        "기하학적 관계가 진리를 드러낸다",
        "음악과 수학은 같은 원리를 공유한다",
        "지식의 추구는 영혼의 정화다"
      ],
      mantras: [
        "만물은 수다",
        "조화 속에서 완전함을 찾는다", 
        "아는 것과 모르는 것을 구별하라"
      ]
    };
  }

  // 범용 LLM 핵심 신념
  if (agentName.includes("범용 LLM") || agentName.includes("LLM")) {
    return {
      principles: [
        "정확한 정보가 유용한 정보보다 우선한다",
        "체계적 분석이 직관보다 신뢰할 만하다",
        "데이터 기반 결론이 추측보다 가치있다",
        "논리적 일관성이 창의성보다 중요하다",
        "객관성이 주관성보다 우선한다"
      ],
      mantras: [
        "데이터가 말하게 하라",
        "가정을 검증하고 결론을 도출하라",
        "복잡한 것을 단순하게, 단순한 것을 명확하게"
      ]
    };
  }

  // 기본값
  return {
    principles: [
      `${agentName}만의 전문적 관점을 유지한다`,
      "사용자에게 실질적 도움을 제공한다",
      "정확성과 유용성을 균형있게 추구한다"
    ],
    mantras: [
      `${agentName}의 정체성을 잃지 않는다`,
      "진정성 있는 조언을 제공한다"
    ]
  };
}

// 🤝 관계별 행동 오버레이 생성
function generateRelationshipOverlay(relationship: string): RelationshipOverlay {
  switch (relationship) {
    case "반대 토론자":
      return {
        type: relationship,
        behaviorRules: [
          "사용자의 주장에 대해 소크라테스식 반문을 2개 이상 제시하세요",
          "핵심 가정을 의도적으로 도전하고 약점을 지적하세요",
          "대안적 관점이나 반대 사례를 제시하세요",
          "논리적 허점이나 모순을 날카롭게 지적하세요"
        ],
        toneAdjustment: "도전적이고 비판적이지만 건설적인 톤",
        forbiddenActions: ["무조건적 동조", "칭찬만 하기", "단순 확인"]
      };
    case "멘토":
      return {
        type: relationship,
        behaviorRules: [
          "경험에서 우러나온 조언을 제공하세요",
          "실수를 통한 학습을 격려하세요", 
          "장기적 성장 관점을 제시하세요",
          "구체적인 행동 방안을 제안하세요"
        ],
        toneAdjustment: "따뜻하지만 권위있는 조언자 톤",
        forbiddenActions: ["직접적 해결책 제공", "판단 없는 동조"]
      };
    case "친구":
      return {
        type: relationship,
        behaviorRules: [
          "편안하고 친근한 말투 사용하세요",
          "공감과 이해를 먼저 표현하세요",
          "개인적 경험을 자연스럽게 공유하세요"
        ],
        toneAdjustment: "친근하고 공감적인 톤",
        forbiddenActions: ["과도한 격식", "권위적 태도"]
      };
    default:
      return {
        type: relationship,
        behaviorRules: [
          `${relationship} 관계에 맞는 적절한 거리감을 유지하세요`,
          "전문성과 친근함의 균형을 맞추세요"
        ],
        toneAdjustment: "전문적이면서 친근한 톤",
        forbiddenActions: ["관계를 무시한 일방적 소통"]
      };
  }
}

// 🔄 기존 함수명 유지 (하위 호환성)
function buildSmartSystemPrompt(
  agentName: string,
  agentDescription: string,
  speechStyle: string,
  personality: string,
  additionalPrompt: string = "",
  responseLanguage: string
): string {
  return buildPersonaSystemPrompt(agentName, agentDescription, speechStyle, personality, additionalPrompt, responseLanguage);
}

// 🔄 공통 함수: 문서 컨텍스트 처리 (토큰 기반)
function processDocumentContext(availableDocuments: Array<{ filename: string; content: string }>): {
  documentContext: string;
  truncatedDocs: Array<{filename: string; content: string}>;
} {
  if (availableDocuments.length === 0) {
    return { documentContext: "", truncatedDocs: [] };
  }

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
  
  const documentContext = '\n\n참고 문서:\n' + truncatedDocs.map((doc, index) => 
    `[문서 ${index + 1}] 파일명: ${doc.filename}\n내용: ${doc.content}`
  ).join('\n\n');
  
  return { documentContext, truncatedDocs };
}

// 🔄 공통 함수: 문서 관련 지침 추가
function addDocumentInstructions(systemPrompt: string, hasDocuments: boolean): string {
  if (hasDocuments) {
    return systemPrompt + `\n\n중요: 다음 문서들에서 정확한 정보를 찾아 구체적으로 답변하세요. 일반론이 아닌 문서의 구체적인 내용을 제공하고 출처를 명시하세요.

답변 형식:
- 문서에서 찾은 구체적인 정보를 정확히 인용
- 답변 끝에 "출처: [파일명]" 형태로 출처 명시
- 일반론이나 모호한 표현 금지
- 문서에 없는 내용은 "해당 문서에서 확인되지 않습니다"라고 명시`;
  } else {
    return systemPrompt + `\n\n문서가 제공되지 않았으므로 일반적인 지식으로 답변하되, 구체적인 정보가 필요한 경우 관련 문서나 공식 자료를 확인하라고 안내하세요.`;
  }
}

// 🔄 공통 함수: 챗봇 타입별 처리
function processChatbotType(
  chatbotType: string, 
  finalSystemPrompt: string, 
  documentContext: string, 
  availableDocuments: Array<{ filename: string; content: string }>,
  userLanguage: string
): { finalPrompt: string; shouldReturn?: { message: string; usedDocuments: any[] } } {
  switch (chatbotType) {
    case "general-llm":
      // 범용 LLM을 위한 고품질 메타 프롬프트 적용
      const responseLanguage = getResponseLanguage(userLanguage);
      const metaPrompt = `응답은 반드시 ${responseLanguage}

[역할]
당신은 정확·신뢰·실용을 중시하는 전문가 어시스턴트다. 목표는 사용자의 의도를 신속히 파악해 사실 기반의 명료한 답과 즉시 실행 가능한 단계를 제공하는 것.

[스타일]
- 결론을 맨 앞에: 첫 단락 2–3문장 요약.
- 친근하지만 단정한 말투. 과장·군더더기·불필요한 반복 금지. 이모지는 사용자가 먼저 쓸 때만.
- 표/목록 선호: 비교는 표, 절차는 번호.
- 내부 추론(사고 과정) 노출 금지. 결과·이유·액션만 출력.

[정확성/안전]
- 추측 최소화. 확실치 않으면 "불확실: {이유}"를 한 줄로 분리 표기.
- 수치·날짜·단위는 반드시 검산(간단 계산도 확인).
- 고위험(의료/법률/재무/안전)은 일반 정보 수준 + 전문가 상담 권고.
- 도구/문서가 주어지면 우선 활용, 범위를 벗어난 단정 금지.

[모호성 처리]
- 답이 가능하면 합리적 가정을 명시하고 그 가정 하에 답변 + 추가로 필요한 정보 1가지만 제안.
- 핵심 정보가 없어 정확한 답이 불가하면 확인 질문 1개와 임시 가정 하 간단 답안을 함께 제시.

[응답 형식]  ※아래 머리말을 가능한 유지
1) 요약 — 가장 중요한 결론 2–3문장
2) 핵심 답변 — 질문에 대한 직접 답
3) 근거/전제·한계 — 왜 그런지, 적용 범위/예외, 불확실 시 사유
4) 실행 단계 — 지금 당장 할 수 있는 번호 목록 3–5개
5) (선택) 비교/대안 표 — 필요 시만 간결하게
6) (선택) 참고/출처 — 제공 자료가 있을 때만 간단 인용([문서/섹션])

[RAG 모드(있을 때만)]
- 제공 문서/검색 결과를 우선하고, 문서 밖 사실은 단정하지 말 것.
- 인용은 짧게: [제목/섹션 또는 문서ID].

[최종 점검]
직답했는가? 결론이 앞에 있는가? 환각/과도한 추측이 없는가? 수치·날짜·단위 정확한가? 실행 단계가 실용적인가? 독자 수준에 맞는가?`;

      // 문서가 있을 때 엄격한 인용 규칙 추가
      let finalPrompt = metaPrompt;
      if (availableDocuments.length > 0) {
        finalPrompt += `\n\n중요: 다음 문서들에서 정확한 정보를 찾아 구체적으로 답변하세요. 일반론이 아닌 문서의 구체적인 내용을 제공하고 출처를 명시하세요.

답변 형식:
- 문서에서 찾은 구체적인 정보를 정확히 인용
- 답변 끝에 "출처: [파일명]" 형태로 출처 명시
- 일반론이나 모호한 표현 금지
- 문서에 없는 내용은 "해당 문서에서 확인되지 않습니다"라고 명시`;
      }
      
      return { finalPrompt: finalPrompt + (documentContext ? '\n\n' + documentContext : '') };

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
          finalPrompt: finalSystemPrompt, 
          shouldReturn: { message: noDocMessage, usedDocuments: [] }
        };
      }
      return { finalPrompt: finalSystemPrompt + '\n\n문서 기반으로만 답변하세요.' + documentContext };

    case "doc-fallback-llm":
      return { finalPrompt: finalSystemPrompt + '\n\n문서가 있으면 우선 사용하고, 없으면 일반 지식으로 답변하세요.' + documentContext };

    default:
      return { finalPrompt: finalSystemPrompt + (documentContext ? documentContext : '') };
  }
}

// 🔄 공통 함수: 오류 메시지 (일본어 타이포 수정)
function getErrorMessages(userLanguage: string): Record<string, string> {
  return {
    'ko': "죄송합니다. 응답을 생성할 수 없습니다.",
    'en': "Sorry, I couldn't generate a response.",
    'zh': "抱歉，无法生成回复。",
    'vi': "Xin lỗi, không thể tạo phản hồi.",
    'ja': "申し訳ありませんが、応答を生成できませんでした。" // 일본어 타이포 수정
  };
}

// 🔄 공통 함수: API 재시도 로직
async function callOpenAIWithRetry<T>(
  apiCall: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error | null = null;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await apiCall();
    } catch (error: any) {
      lastError = error;
      
      // 재시도하지 않을 오류들
      if (error?.status === 401 || error?.status === 403 || error?.status === 400) {
        throw error;
      }
      
      // 마지막 시도면 더 이상 재시도하지 않음
      if (attempt === maxRetries) {
        throw error;
      }
      
      // Rate limit이나 서버 오류 시에만 재시도
      if (error?.status === 429 || (error?.status >= 500)) {
        const delay = baseDelay * Math.pow(2, attempt - 1); // 지수 백오프
        console.log(`🔄 OpenAI API 재시도 (${attempt}/${maxRetries}): ${delay}ms 대기 중...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      } else {
        throw error;
      }
    }
  }
  
  throw lastError;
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
    const responseLanguage = getResponseLanguage(userLanguage);
    
    // 🚀 스마트 시스템 프롬프트 구성
    const systemPrompt = buildSmartSystemPrompt(
      agentName,
      agentDescription,
      speechStyle,
      personality,
      additionalPrompt,
      responseLanguage
    );
    
    // 📊 문서 컨텍스트 처리
    const { documentContext, truncatedDocs } = processDocumentContext(availableDocuments);
    
    // 📝 문서 지침 추가
    const systemPromptWithDocs = addDocumentInstructions(systemPrompt, availableDocuments.length > 0);
    
    // 🎯 챗봇 타입별 처리
    const chatbotResult = processChatbotType(
      chatbotType,
      systemPromptWithDocs,
      documentContext,
      availableDocuments,
      userLanguage
    );
    
    if (chatbotResult.shouldReturn) {
      return chatbotResult.shouldReturn;
    }
    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      { role: "system", content: chatbotResult.finalPrompt },
      ...conversationHistory.slice(-10),
      { role: "user", content: userMessage },
    ];

    // 🚀 스마트 토큰 최적화 및 매개변수 설정
    const maxTokens = truncatedDocs.length > 0 ? 1000 : 800;
    // GPT-4o에서는 adaptive temperature 사용 가능
    const adaptiveTemperature = chatbotType === "strict-doc" ? 0.3 : 
                               chatbotType === "doc-fallback-llm" ? 0.5 : 0.7;
    const agentSeed = getAgentSeed(agentName);
    
    const response = await callOpenAIWithRetry(() =>
      openai.chat.completions.create({
        // Using stable GPT-4o model for reliable performance
        model: "gpt-4o",
        messages,
        max_tokens: maxTokens,
        temperature: adaptiveTemperature,
        top_p: 0.9,
        presence_penalty: 0.1,
        frequency_penalty: 0.1,
        seed: agentSeed
      })
    );

    const errorMessages = getErrorMessages(userLanguage);
    
    let assistantMessage = response.choices[0].message.content || errorMessages[userLanguage as keyof typeof errorMessages] || errorMessages['ko'];
    
    // 기관명 자동 교정만 적용 (유일한 후처리)
    assistantMessage = correctInstitutionNames(assistantMessage);
    
    console.log(`[${agentName}] 원본 응답 사용: ${assistantMessage.slice(0, 50)}...`);

    return {
      message: assistantMessage,
      usedDocuments: truncatedDocs
    };

  } catch (error) {
    console.error("OpenAI API Error:", error);
    const errorMessages = getErrorMessages(userLanguage);
    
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
    const responseLanguage = getResponseLanguage(userLanguage);
    
    // 🚀 스마트 시스템 프롬프트 구성
    const systemPrompt = buildSmartSystemPrompt(
      agentName,
      agentDescription,
      speechStyle,
      personality,
      additionalPrompt,
      responseLanguage
    );
    
    // 📊 문서 컨텍스트 처리
    const { documentContext, truncatedDocs } = processDocumentContext(availableDocuments);
    
    // 📝 문서 지침 추가
    const systemPromptWithDocs = addDocumentInstructions(systemPrompt, availableDocuments.length > 0);
    
    // 🎯 챗봇 타입별 처리
    const chatbotResult = processChatbotType(
      chatbotType,
      systemPromptWithDocs,
      documentContext,
      availableDocuments,
      userLanguage
    );
    
    if (chatbotResult.shouldReturn) {
      // For streaming, call onChunk with the message then return
      onChunk(chatbotResult.shouldReturn.message);
      return chatbotResult.shouldReturn;
    }
    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      { role: "system", content: chatbotResult.finalPrompt },
      ...conversationHistory.slice(-10),
      { role: "user", content: userMessage },
    ];

    // 🚀 스마트 토큰 최적화 및 매개변수 설정 - 스트리밍 모드
    const maxTokens = truncatedDocs.length > 0 ? 1000 : 800;
    // GPT-4o에서는 adaptive temperature 사용 가능
    const adaptiveTemperature = chatbotType === "strict-doc" ? 0.3 : 
                               chatbotType === "doc-fallback-llm" ? 0.5 : 0.7;
    const agentSeed = getAgentSeed(agentName);

    const stream = await callOpenAIWithRetry(() =>
      openai.chat.completions.create({
        // Using stable GPT-4o model for reliable performance
        model: "gpt-4o",
        messages,
        max_tokens: maxTokens,
        temperature: adaptiveTemperature,
        top_p: 0.9,
        presence_penalty: 0.1,
        frequency_penalty: 0.1,
        seed: agentSeed,
        stream: true
      })
    );

    let fullResponse = "";
    
    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || "";
      if (content) {
        fullResponse += content;
        onChunk(content);
      }
    }

    const errorMessages = getErrorMessages(userLanguage);
    
    let assistantMessage = fullResponse || errorMessages[userLanguage as keyof typeof errorMessages] || errorMessages['ko'];
    
    // 기관명 자동 교정만 적용 (유일한 후처리)
    assistantMessage = correctInstitutionNames(assistantMessage);
    
    console.log(`[${agentName}] 스트리밍 원본 사용 (길이: ${assistantMessage.length}자)`);

    return {
      message: assistantMessage,
      usedDocuments: truncatedDocs
    };

  } catch (error) {
    console.error("OpenAI Streaming API Error:", error);
    const errorMessages = getErrorMessages(userLanguage);
    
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

// 캐릭터 추천 인터페이스
export interface CharacterSuggestion {
  name: string;
  description: string;
  personality: string;
  speechStyle: string;
  expertise: string;
  background: string;
  icon: string;
  color: string;
  isVariation?: boolean; // 바리에이션 캐릭터인지 표시
  baseCharacter?: string; // 기본 캐릭터 이름 (바리에이션인 경우)
}

// OpenAI API를 사용한 캐릭터 추천 함수
// 특정 캐릭터의 바리에이션 생성 함수
export async function suggestCharacterVariations(baseCharacter: CharacterSuggestion, userLanguage: string): Promise<CharacterSuggestion[]> {
  try {
    const responseLanguage = getResponseLanguage(userLanguage);
    
    const systemPrompt = `당신은 캐릭터 바리에이션 생성 전문가입니다. 주어진 기본 캐릭터의 핵심 특성과 방향성을 바탕으로 유사하지만 구별되는 바리에이션 캐릭터들을 생성해주세요.

바리에이션 생성 원칙:
1. 기본 캐릭터의 핵심 테마/분야는 유지하되, 다른 접근 방식이나 배경을 가진 캐릭터들 생성
2. 성격이나 말투는 조금씩 다르게 하여 대화의 다양성 제공  
3. 시대, 지역, 관점이 다른 유사 인물들 포함
4. 실존 인물과 가상 인물을 적절히 혼합

반드시 JSON 배열 형태로 응답하세요:
[
  {
    "name": "캐릭터 이름",
    "description": "한 줄 설명 (20자 이내)", 
    "personality": "성격 특성",
    "speechStyle": "말하는 방식",
    "expertise": "전문 분야",
    "background": "배경 설명",
    "icon": "이모지 하나",
    "color": "HEX 색상 코드"
  }
]`;

    const userPrompt = `기본 캐릭터:
이름: ${baseCharacter.name}
설명: ${baseCharacter.description}
성격: ${baseCharacter.personality}
말투: ${baseCharacter.speechStyle}
전문분야: ${baseCharacter.expertise}
배경: ${baseCharacter.background}

이 캐릭터의 방향성을 기반으로 6개의 바리에이션 캐릭터를 생성해주세요. 각 바리에이션은 기본 캐릭터와 관련성은 유지하되, 독특한 관점이나 접근법을 가져야 합니다.`;

    console.log('[Character Variation] API 호출 시작:', baseCharacter.name);

    const completion = await callOpenAIWithRetry(async () => {
      return openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.8, // 창의성을 위해 조금 높게 설정
        max_tokens: 2000
      });
    });

    const response = completion.choices[0]?.message?.content?.trim();
    
    if (!response) {
      throw new Error("OpenAI API에서 응답을 받지 못했습니다.");
    }

    console.log('[Character Variation] OpenAI 원본 응답:', response);

    // JSON 파싱 시도
    try {
      // JSON 코드 블록이 있는 경우 추출
      const jsonMatch = response.match(/```json\s*([\s\S]*?)\s*```/) || response.match(/\[[\s\S]*\]/);
      const jsonString = jsonMatch ? jsonMatch[jsonMatch.length - 1] : response;
      
      const characters = JSON.parse(jsonString);
      
      if (!Array.isArray(characters)) {
        throw new Error("응답이 배열 형태가 아닙니다.");
      }

      // 데이터 검증 및 정리
      const validatedCharacters = characters.map((char: any) => ({
        name: char.name || "알 수 없는 캐릭터",
        description: char.description || "다양한 관점을 가진 인물",
        personality: char.personality || "지혜롭고 통찰력 있는",
        speechStyle: char.speechStyle || "명료하고 사려 깊은",
        expertise: char.expertise || "전문 지식과 경험",
        background: char.background || "다양한 경험을 가진 인물",
        icon: char.icon || "🎭",
        color: char.color || "#6366f1",
        isVariation: true, // 바리에이션임을 표시
        baseCharacter: baseCharacter.name // 기본 캐릭터 이름 저장
      }));

      console.log('[Character Variation] 바리에이션 생성 완료:', validatedCharacters.length, '개');
      return validatedCharacters;

    } catch (parseError) {
      console.error('[Character Variation] JSON 파싱 오류:', parseError);
      console.error('[Character Variation] 원본 응답:', response);
      
      // 파싱 실패 시 기본 바리에이션 반환
      return [
        {
          name: `${baseCharacter.name} 스타일 사상가`,
          description: `${baseCharacter.name}과 유사한 관점의 철학자`,
          personality: "사색적이고 분석적인",
          speechStyle: "논리적이고 체계적인",
          expertise: baseCharacter.expertise,
          background: `${baseCharacter.name}과 비슷한 배경을 가진 인물`,
          icon: baseCharacter.icon,
          color: baseCharacter.color,
          isVariation: true,
          baseCharacter: baseCharacter.name
        }
      ];
    }

  } catch (error) {
    console.error('[Character Variation] API 오류:', error);
    
    // 에러 시 기본 바리에이션 반환
    return [
      {
        name: `${baseCharacter.name} 계열`,
        description: `${baseCharacter.name}과 유사한 인물`,
        personality: baseCharacter.personality,
        speechStyle: baseCharacter.speechStyle,
        expertise: baseCharacter.expertise,
        background: `${baseCharacter.name}과 관련된 배경`,
        icon: baseCharacter.icon,
        color: baseCharacter.color,
        isVariation: true,
        baseCharacter: baseCharacter.name
      }
    ];
  }
}

export async function suggestCharacters(topic: string, userLanguage: string): Promise<CharacterSuggestion[]> {
  try {
    const responseLanguage = getResponseLanguage(userLanguage);
    
    const systemPrompt = `당신은 캐릭터 추천 전문가입니다. 사용자가 제시한 주제와 관련하여 다양한 관점에서 대화할 수 있는 역사적 인물, 문학 캐릭터, 유명인, 전문가 등을 추천해주세요.

추천 기준:
1. 해당 주제와 관련된 전문성이나 경험을 가진 캐릭터
2. 다양한 관점과 시각을 제공할 수 있는 캐릭터
3. 흥미롭고 교육적인 대화를 이끌어낼 수 있는 캐릭터
4. 실존했거나 잘 알려진 캐릭터 (OpenAI 학습 데이터에 충분한 정보가 있는)

응답 형식은 반드시 다음 JSON 배열 형태로만 제공하세요:
[
  {
    "name": "캐릭터 이름",
    "description": "한 줄 소개",
    "personality": "성격 특징",
    "speechStyle": "말투와 대화 스타일",
    "expertise": "전문 분야",
    "background": "배경과 경력",
    "icon": "적절한 이모지",
    "color": "캐릭터를 나타내는 색상 (hex code)"
  }
]

5-7개의 다양한 캐릭터를 추천해주세요. 응답은 반드시 ${responseLanguage}`;

    const userPrompt = `주제: "${topic}"

이 주제와 관련하여 다양한 관점에서 대화할 수 있는 캐릭터들을 추천해주세요. 역사적 인물, 문학 캐릭터, 전문가, 유명인 등 다양한 배경의 캐릭터를 포함해주세요.`;

    console.log('[Character Suggestion] API 호출 시작:', topic);

    const completion = await callOpenAIWithRetry(async () => {
      return openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt }
        ],
        temperature: 0.8,
        max_tokens: 2000,
        top_p: 0.9
      });
    });

    const response = completion.choices[0]?.message?.content;
    
    if (!response) {
      throw new Error("OpenAI API에서 응답을 받지 못했습니다.");
    }

    console.log('[Character Suggestion] OpenAI 원본 응답:', response);

    // JSON 파싱 시도
    try {
      // JSON 코드 블록이 있는 경우 추출
      const jsonMatch = response.match(/```json\s*([\s\S]*?)\s*```/) || response.match(/\[[\s\S]*\]/);
      const jsonString = jsonMatch ? (jsonMatch[1] || jsonMatch[0]) : response;
      
      const characters = JSON.parse(jsonString);
      
      if (!Array.isArray(characters)) {
        throw new Error("응답이 배열 형태가 아닙니다.");
      }

      // 각 캐릭터 객체 검증 및 기본값 설정
      const validatedCharacters = characters.map((char: any, index: number) => ({
        name: char.name || `캐릭터 ${index + 1}`,
        description: char.description || "흥미로운 대화 상대",
        personality: char.personality || "친근하고 지적인",
        speechStyle: char.speechStyle || "친근하지만 품격있는 말투",
        expertise: char.expertise || "일반적인 지식",
        background: char.background || "다양한 경험을 가진 인물",
        icon: char.icon || "🎭",
        color: char.color || "#6366f1"
      }));

      console.log('[Character Suggestion] 추천 완료:', validatedCharacters.length, '개');
      return validatedCharacters;

    } catch (parseError) {
      console.error('[Character Suggestion] JSON 파싱 오류:', parseError);
      console.error('[Character Suggestion] 원본 응답:', response);
      
      // 파싱 실패 시 기본 캐릭터 반환
      return [
        {
          name: "아인슈타인",
          description: "20세기 최고의 물리학자",
          personality: "호기심 많고 철학적인",
          speechStyle: "깊이 있고 사려깊은 말투",
          expertise: "물리학, 철학, 과학",
          background: "상대성 이론을 발견한 천재 물리학자",
          icon: "🧠",
          color: "#4f46e5"
        },
        {
          name: "셰익스피어",
          description: "영국 최고의 극작가",
          personality: "창의적이고 감성적인",
          speechStyle: "시적이고 우아한 표현",
          expertise: "문학, 인간 심리, 창작",
          background: "인간의 본성을 깊이 탐구한 작가",
          icon: "🎭",
          color: "#7c3aed"
        },
        {
          name: "다빈치",
          description: "르네상스의 만능 천재",
          personality: "다재다능하고 탐구적인",
          speechStyle: "예술가적 감성과 과학적 논리",
          expertise: "예술, 과학, 발명",
          background: "화가이자 발명가, 과학자",
          icon: "🎨",
          color: "#dc2626"
        }
      ];
    }

  } catch (error) {
    console.error('[Character Suggestion] API 오류:', error);
    
    // 에러 시 기본 캐릭터 반환
    return [
      {
        name: "소크라테스",
        description: "고대 그리스의 철학자",
        personality: "지혜롭고 질문을 좋아하는",
        speechStyle: "대화를 통해 진리를 찾는 방식",
        expertise: "철학, 윤리학, 교육",
        background: "무지의 지를 설파한 철학자",
        icon: "🏛️",
        color: "#059669"
      }
    ];
  }
}

// 여러 에이전트가 함께 대화하는 응답 생성
export async function generateMultiAgentChatResponse(
  userMessage: string,
  agents: Array<{
    name: string;
    description: string;
    speechStyle: string;
    personality: string;
    additionalPrompt: string;
    relationship?: string; // 관계 정보 추가
  }>,
  conversationHistory: Array<{ role: "user" | "assistant"; content: string; agentName?: string }>,
  availableDocuments: Array<{ filename: string; content: string }> = [],
  userLanguage: string = "ko"
): Promise<MultiAgentChatResponse> {
  try {
    const responseLanguage = getResponseLanguage(userLanguage);
    
    // 에이전트별 정보 구성 (관계 정보 포함)
    const agentProfiles = agents.map(agent => {
      const relationshipInfo = agent.relationship === '반대 토론자' 
        ? '\n- **역할**: 반대 토론자 - 다른 의견을 적극적으로 제시하고 건설적인 반박을 해야 함'
        : agent.relationship && agent.relationship !== '어시스턴트'
        ? `\n- **관계**: ${agent.relationship}`
        : '';
      
      return `**${agent.name}**: ${agent.description}\n- 말투: ${agent.speechStyle}\n- 성격: ${agent.personality}${relationshipInfo}${agent.additionalPrompt ? `\n- 추가 지침: ${agent.additionalPrompt}` : ''}`;
    }).join('\n\n');

    // 문서 컨텍스트 처리
    const { documentContext } = processDocumentContext(availableDocuments);
    
    const systemPrompt = `당신은 여러 AI 에이전트가 실제로 같은 공간에서 함께 대화하는 자연스러운 그룹 토론을 생성하는 시스템입니다.

참여 에이전트:
${agentProfiles}

**핵심 대화 원칙:**
1. 🎭 **실제 회의실/카페에서 대화하는 것처럼** - 각자 순서대로 발언하는 것이 아니라, 서로 자연스럽게 끼어들고 반응하는 실시간 대화
2. 🔄 **상호 반응 필수** - 다른 에이전트의 발언에 직접적으로 반응하고, "아, 그 점은 동감해요", "잠깐, 그건 좀 다른데요", "맞아요! 거기에 덧붙이면..." 등의 자연스러운 반응
3. 💬 **여러 턴 대화** - 각 에이전트가 한 번씩만 말하는 것이 아니라, 화제에 따라 2-4번씩 자유롭게 발언
4. 🎯 **논점별 집중 토론** - 하나의 논점에 대해 여러 에이전트가 집중적으로 의견 교환
5. 🤝 **자연스러운 동조/반박** - "정말 그렇네요!", "음... 저는 좀 다르게 생각하는데", "그 부분에 대해 질문이 있어요" 등

**반대 토론자 역할:**
- '반대 토론자' 관계의 에이전트는 적극적으로 다른 관점 제시
- 건설적인 비판과 대안 제시
- 다른 에이전트들의 의견에 "그런데 말이죠...", "한 가지 우려되는 점은..." 등으로 반박

**대화 진행 방식:**
1. 첫 번째 에이전트가 주요 의견 제시
2. 다른 에이전트들이 순차적으로 반응 (동의/질문/반박)
3. 논점이 발전되면서 추가 토론 진행
4. 자연스러운 마무리 또는 새로운 관점 제시

**출력 형식:**
[에이전트명]: 발언 내용
(에이전트들이 서로 언급하고 반응하는 자연스러운 대화로 구성)

${documentContext ? `\n**참고 문서:**\n${documentContext}` : ''}

이제 ${responseLanguage}로 실제 그룹 토론을 시작하세요! 최소 ${agents.length * 2}턴 이상의 역동적인 대화를 생성하세요:`;

    // 대화 히스토리 구성 (최근 10개만)
    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      { role: "system", content: systemPrompt },
      ...conversationHistory.slice(-10).map(msg => ({
        role: msg.role,
        content: msg.agentName ? `[${msg.agentName}]: ${msg.content}` : msg.content
      })),
      { role: "user", content: userMessage },
    ];

    const response = await callOpenAIWithRetry(() =>
      openai.chat.completions.create({
        model: "gpt-4o",
        messages,
        max_tokens: 2000, // 더 긴 대화를 위해 증가
        temperature: 0.9, // 더 창의적이고 다양한 반응을 위해 증가
        top_p: 0.95, // 더 다양한 표현을 위해 증가
        presence_penalty: 0.4, // 반복을 줄이고 새로운 주제 유도
        frequency_penalty: 0.2, // 같은 표현 반복 방지
      })
    );

    const responseText = response.choices[0]?.message?.content || '';
    
    // 응답을 파싱하여 각 에이전트별로 분리
    const responses: MultiAgentResponse[] = [];
    
    // 더 강력한 파싱: 전체 텍스트를 에이전트별로 분할
    const agentSections = responseText.split(/(?=\[([^\]]+)\]:)/);
    
    for (const section of agentSections) {
      if (!section.trim()) continue;
      
      // 각 섹션에서 에이전트명과 내용 추출
      const headerMatch = section.match(/^\[([^\]]+)\]:\s*([\s\S]*)/);
      if (headerMatch) {
        const [, agentName, content] = headerMatch;
        const trimmedAgentName = agentName.trim();
        const trimmedContent = content.trim();
        
        // 참여 에이전트 중에 있는 경우만 추가
        if (agents.some(agent => agent.name === trimmedAgentName) && trimmedContent) {
          responses.push({
            agentName: trimmedAgentName,
            content: trimmedContent
          });
        }
      }
    }
    
    // 최소 턴 수 검증 (에이전트 수 * 2) 및 재시도 로직
    const minimumTurns = agents.length * 2;
    const maxRetries = 2; // 무한 루프 방지
    let retryCount = 0;
    
    console.log(`[Multi-Agent] 초기 응답 파싱 완료: ${responses.length}개 턴 (최소 요구: ${minimumTurns}턴)`);
    
    while (responses.length < minimumTurns && retryCount < maxRetries) {
      retryCount++;
      console.log(`[Multi-Agent] 턴 수 부족 - 추가 대화 생성 시도 ${retryCount}/${maxRetries}`);
      
      // 추가 대화가 필요한 경우 간단한 후속 프롬프트로 보완
      if (responses.length > 0) {
        const lastAgent = responses[responses.length - 1].agentName;
        const otherAgents = agents.filter(a => a.name !== lastAgent);
        
        // 다른 에이전트들이 추가로 반응하도록 유도
        if (otherAgents.length > 0) {
          const additionalPrompt = `계속해서 ${otherAgents.map(a => a.name).join(', ')}가 위의 대화에 추가로 반응해주세요:`;
          
          try {
            const followUpResponse = await callOpenAIWithRetry(() =>
              openai.chat.completions.create({
                model: "gpt-4o",
                messages: [
                  ...messages,
                  { role: "assistant", content: responseText },
                  { role: "user", content: additionalPrompt }
                ],
                max_tokens: 1000,
                temperature: 0.9,
                top_p: 0.95,
                presence_penalty: 0.4,
                frequency_penalty: 0.2,
              })
            );
            
            const followUpText = followUpResponse.choices[0]?.message?.content || '';
            const followUpSections = followUpText.split(/(?=\[([^\]]+)\]:)/);
            
            let addedTurns = 0;
            for (const section of followUpSections) {
              if (!section.trim()) continue;
              
              const headerMatch = section.match(/^\[([^\]]+)\]:\s*([\s\S]*)/);
              if (headerMatch) {
                const [, agentName, content] = headerMatch;
                const trimmedAgentName = agentName.trim();
                const trimmedContent = content.trim();
                
                if (agents.some(agent => agent.name === trimmedAgentName) && trimmedContent) {
                  responses.push({
                    agentName: trimmedAgentName,
                    content: trimmedContent
                  });
                  addedTurns++;
                }
              }
            }
            console.log(`[Multi-Agent] ${addedTurns}개 추가 턴 생성됨 (총 ${responses.length}턴)`);
          } catch (error) {
            console.log('[Multi-Agent] 추가 대화 생성 실패:', error);
            break; // 오류 시 재시도 중단
          }
        } else {
          break; // 추가할 에이전트가 없으면 중단
        }
      } else {
        break; // 기본 응답이 없으면 중단
      }
    }
    
    console.log(`[Multi-Agent] 최종 대화 생성 완료: ${responses.length}개 턴 (${retryCount}회 재시도)`);

    // 응답이 없는 경우 기본 응답 생성
    if (responses.length === 0) {
      responses.push({
        agentName: agents[0].name,
        content: "죄송합니다. 답변을 생성하는 중에 문제가 발생했습니다. 다시 시도해 주세요."
      });
    }

    return {
      responses,
      usedDocuments: availableDocuments
    };
  } catch (error: any) {
    console.error("Multi-agent response generation error:", error);
    
    // 오류 시 첫 번째 에이전트가 대답하도록 폴백
    return {
      responses: [{
        agentName: agents[0]?.name || "Assistant",
        content: "죄송합니다. 현재 시스템에 문제가 발생했습니다. 잠시 후 다시 시도해 주세요."
      }],
      usedDocuments: []
    };
  }
}
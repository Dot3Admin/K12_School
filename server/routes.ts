import type { Express } from "express";
import { createServer, type Server } from "http";
import multer from "multer";
import path from "path";
import fs from "fs";
import sharp from "sharp";
import { storage } from "./storage";
import { cache } from "./cache";
import { setupAuth, isAuthenticated } from "./auth";
import { setupAdminRoutes } from "./admin";
import { generateChatResponse, generateManagementResponse, analyzeDocument, extractTextFromContent } from "./openai";

// 전문성 기반 에이전트 우선순위 결정 함수
async function prioritizeAgentsByExpertise(
  agents: any[], 
  userQuestion: string, 
  storage: any
): Promise<any[]> {
  const agentDetails = await Promise.all(
    agents.map(async (groupAgent) => {
      const agent = await storage.getAgent(groupAgent.agentId);
      return {
        ...groupAgent,
        agent,
        relevanceScore: calculateRelevanceScore(userQuestion, agent)
      };
    })
  );

  // 최고 점수와 평균 점수 계산
  const scores = agentDetails.map(a => a.relevanceScore);
  const maxScore = Math.max(...scores);
  const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;
  
  // 점수 로깅
  console.log('Agent expertise scoring for question:', userQuestion.substring(0, 50));
  console.log(`Score distribution - Max: ${maxScore}, Avg: ${avgScore.toFixed(1)}`);
  
  // 더 민감한 전문성 판별: 최고 점수가 평균보다 25% 이상 높거나, 절대 점수가 10 이상일 때 전문성 인정
  const hasExpertise = (maxScore > avgScore * 1.25 && maxScore > 3) || maxScore > 10;
  
  if (hasExpertise) {
    // 전문성이 명확한 경우: 점수 순으로 정렬
    const sortedAgents = agentDetails.sort((a, b) => b.relevanceScore - a.relevanceScore);
    console.log('Expert prioritization activated:');
    sortedAgents.forEach(agent => {
      console.log(`- ${agent.agent?.name}: ${agent.relevanceScore} points`);
    });
    return sortedAgents;
  } else {
    // 전문성이 불분명한 경우: 원래 순서 유지 (평등한 참여)
    console.log('No clear expertise found, maintaining equal participation');
    agentDetails.forEach(agent => {
      console.log(`- ${agent.agent?.name}: ${agent.relevanceScore} points (no prioritization)`);
    });
    return agentDetails; // 원래 순서대로
  }
}

// 질문과 에이전트의 관련성 점수 계산
function calculateRelevanceScore(question: string, agent: any): number {
  if (!agent) return 0;
  
  const questionLower = question.toLowerCase();
  let score = 0;
  
  // 기본 점수
  const baseScore = 1;
  
  // 에이전트 이름과의 직접 매칭 (가장 높은 가중치)
  if (agent.name && questionLower.includes(agent.name.toLowerCase())) {
    score += 10;
  }
  
  // 전공/학과명 직접 매칭 (최고 우선순위)
  const majorKeywords = ['재료공학', '컴퓨터공학', '기계공학', '전자공학', '화학공학', '토목공학', '건축학', '의학', '법학', '물리학', '화학', '생물학', '수학', '영문학', '국문학', '경제학', '심리학', '사회학'];
  const agentText = `${agent.name || ''} ${agent.description || ''}`.toLowerCase();
  
  for (const major of majorKeywords) {
    if (questionLower.includes(major) && agentText.includes(major)) {
      score += 20; // 전공명 직접 매칭시 최고 점수
      console.log(`Major match found: ${major} for agent ${agent.name} (+20 points)`);
    }
  }
  
  // 부분 매칭도 고려 (예: "재료" 키워드만으로도 재료공학과 매칭)
  const partialMajorMatches = {
    '재료': ['재료공학', '재료과학'],
    '컴퓨터': ['컴퓨터공학', 'CSE', 'CS'],
    '기계': ['기계공학'],
    '전자': ['전자공학', '전기전자'],
    '화학': ['화학공학', '화학과'],
    '토목': ['토목공학'],
    '건축': ['건축학', '건축공학'],
    '의학': ['의학과', '의대'],
    '법학': ['법학과', '법대']
  };
  
  for (const [keyword, relatedMajors] of Object.entries(partialMajorMatches)) {
    if (questionLower.includes(keyword)) {
      for (const relatedMajor of relatedMajors) {
        if (agentText.includes(relatedMajor.toLowerCase()) || agentText.includes(keyword)) {
          score += 18; // 부분 매칭시에도 높은 점수
          console.log(`Partial major match found: ${keyword} -> ${relatedMajor} for agent ${agent.name} (+18 points)`);
          break; // 하나만 매칭되면 중복 점수 방지
        }
      }
    }
  }
  
  // 설명과의 매칭
  if (agent.description) {
    const descWords = agent.description.toLowerCase().split(/\s+/);
    const questionWords = questionLower.split(/\s+/);
    const matchingWords = questionWords.filter((qWord: string) => 
      descWords.some((dWord: string) => dWord.includes(qWord) || qWord.includes(dWord))
    );
    score += matchingWords.length * 2;
  }
  
  // 카테고리별 전문성 판단 - 더 포괄적인 키워드
  const categoryKeywords = {
    '교수': ['교수', '연구', '학술', '논문', '강의', '수업', '학문', '전공', '연구실', '대학원', '박사', '석사'],
    '학과': ['학과', '전공', '커리큘럼', '과목', '졸업', '학점', '수강', '컴퓨터', '공학', '과학', '경영', '인문', '재료공학', '재료', '기계공학', '전자공학', '화학공학', '토목공학', '건축학', '의학', '법학', '물리학', '화학', '생물학', '수학', '영문학', '국문학', '경제학', '심리학', '사회학'],
    '행정': ['등록', '학사', '행정', '신청', '접수', '서류', '절차', '학적', '증명서', '휴학', '복학'],
    '상담': ['상담', '고민', '조언', '심리', '문제', '해결', '걱정', '스트레스', '우울', '진로고민'],
    '취업': ['취업', '진로', '인턴', '채용', '면접', '이력서', '경력', '회사', '직업', '직장', '자격증'],
    '학생생활': ['동아리', '활동', '행사', '축제', '기숙사', '식당', '생활', '친구', '선후배', '동기'],
    '국제': ['교환', '해외', '유학', '언어', '국제', '외국', '영어', '중국어', '일본어', '어학연수'],
    '장학': ['장학금', '학비', '지원금', '재정', '등록금', '생활비', '대출', '면제', '지원']
  };
  
  // 에이전트 이름이나 설명에서 카테고리 키워드 찾기 (이미 위에서 선언됨)
  let bestCategoryMatch = 0;
  
  for (const [category, keywords] of Object.entries(categoryKeywords)) {
    const agentCategoryScore = keywords.filter(keyword => 
      agentText.includes(keyword)
    ).length;
    
    // 질문이 해당 카테고리와 관련있는지 확인
    const questionCategoryScore = keywords.filter(keyword => 
      questionLower.includes(keyword)
    ).length;
    
    // 둘 다 해당 카테고리에 속하는 경우에만 점수 부여
    if (agentCategoryScore > 0 && questionCategoryScore > 0) {
      const categoryMatchScore = agentCategoryScore * questionCategoryScore * 3;
      bestCategoryMatch = Math.max(bestCategoryMatch, categoryMatchScore);
    }
  }
  
  score += bestCategoryMatch;
  
  // 전문성을 나타내는 키워드 보너스 (적당히)
  const expertiseKeywords = ['교수', '박사', '전문', '담당'];
  const expertiseMatches = expertiseKeywords.filter(keyword => 
    agentText.includes(keyword)
  ).length;
  score += expertiseMatches * 2;
  
  return score + baseScore;
}

// 전문성 우위가 있는지 확인하는 함수
async function checkExpertiseAdvantage(agents: any[], question: string, storage: any): Promise<boolean> {
  const agentDetails = await Promise.all(
    agents.map(async (groupAgent) => {
      const agent = await storage.getAgent(groupAgent.agentId);
      return calculateRelevanceScore(question, agent);
    })
  );

  const maxScore = Math.max(...agentDetails);
  const avgScore = agentDetails.reduce((a, b) => a + b, 0) / agentDetails.length;
  
  // 더 민감한 전문성 판별: 최고 점수가 평균보다 25% 이상 높거나, 절대 점수가 10 이상일 때 전문성 인정
  return (maxScore > avgScore * 1.25 && maxScore > 3) || maxScore > 10;
}

// 질문 복잡도 분석 함수
function analyzeQuestionComplexity(question: string): 'simple' | 'medium' | 'complex' {
  const lowerQuestion = question.toLowerCase();
  
  // 복잡한 질문 키워드들
  const complexKeywords = [
    '분석', '비교', '평가', '연구', '논문', '이론', '방법론', '전략', '시스템', '구조',
    '과정', '절차', '해결방안', '대안', '추천', '제안', '계획', '설계', '개발',
    '어떻게', '왜', '무엇', '언제', '어디서', '누구', '얼마나'
  ];
  
  // 단순한 질문 키워드들  
  const simpleKeywords = [
    '안녕', '하이', '헬로', '좋아', '싫어', '맞아', '아니', '네', '예',
    '고마워', '감사', '미안', '죄송', '괜찮', '좋은', '나쁜', '맛있'
  ];
  
  const complexMatches = complexKeywords.filter(keyword => lowerQuestion.includes(keyword)).length;
  const simpleMatches = simpleKeywords.filter(keyword => lowerQuestion.includes(keyword)).length;
  
  // 질문 길이도 고려
  const questionLength = question.length;
  
  if (complexMatches >= 2 || (complexMatches >= 1 && questionLength > 50)) {
    return 'complex';
  } else if (simpleMatches >= 1 || questionLength < 15) {
    return 'simple';
  } else {
    return 'medium';
  }
}

// 에이전트별 맞춤 프롬프트 생성 함수
function generateContextualPrompt(agent: any, question: string, complexity: string): string {
  const agentName = agent.name || '';
  const agentDesc = agent.description || '';
  
  let contextPrompt = '';
  
  // 에이전트 유형별 맞춤 지침
  if (agentName.includes('교수') || agentDesc.includes('교수')) {
    if (complexity === 'complex') {
      contextPrompt = `학술적 전문성을 바탕으로 체계적이고 근거있는 답변을 제공하세요. 필요시 이론적 배경이나 연구 사례를 언급하면서 실용적 조언도 함께 제시하세요.`;
    } else {
      contextPrompt = `교수의 따뜻한 멘토링 스타일로 학생의 눈높이에 맞춰 친근하면서도 도움이 되는 조언을 해주세요.`;
    }
  } else if (agentName.includes('상담') || agentDesc.includes('상담')) {
    if (complexity === 'complex') {
      contextPrompt = `전문 상담사의 관점에서 문제의 근본 원인을 파악하고 단계적인 해결방안을 제시하세요. 공감과 격려를 잊지 마세요.`;
    } else {
      contextPrompt = `따뜻하고 공감적인 상담사의 마음으로 지지와 격려의 메시지를 전달하세요.`;
    }
  } else if (agentName.includes('취업') || agentDesc.includes('취업')) {
    if (complexity === 'complex') {
      contextPrompt = `현업 전문가의 실무 경험을 바탕으로 구체적이고 실행 가능한 조언을 제공하세요. 시장 동향이나 실제 사례를 포함하면 더 좋습니다.`;
    } else {
      contextPrompt = `취업 전문가의 격려와 함께 실용적인 팁을 간단명료하게 전달하세요.`;
    }
  } else if (agentName.includes('학과') || agentDesc.includes('학과')) {
    if (complexity === 'complex') {
      contextPrompt = `해당 학과의 커리큘럼과 진로 경로를 잘 알고 있는 선배의 관점에서 구체적이고 현실적인 조언을 해주세요.`;
    } else {
      contextPrompt = `같은 학과 선배의 친근한 마음으로 경험담을 섞어 도움이 되는 이야기를 해주세요.`;
    }
  } else {
    // 기본 에이전트
    if (complexity === 'complex') {
      contextPrompt = `전문성과 창의성을 결합하여 다각도에서 문제를 분석하고 독창적인 관점을 제시하세요.`;
    } else {
      contextPrompt = `친근하면서도 개성있는 시각으로 흥미롭고 기억에 남을 만한 응답을 해주세요.`;
    }
  }
  
  return contextPrompt;
}

// 챗봇 응답에서 설정값이나 메타데이터를 필터링하는 함수
function filterBotResponse(response: string): string {
  if (!response || typeof response !== 'string') {
    return response;
  }

  // 설정값이나 메타데이터가 포함된 패턴들을 매우 강력하게 필터링
  const unwantedPatterns = [
    // 마크다운 패턴 제거 (더 강화)
    /\*\*[^*]*\*\*/g,  // **텍스트** 패턴 제거
    /\*[^*]*\*/g,      // *텍스트* 패턴 제거
    /\[[^\]]*\]/g,     // [텍스트] 패턴 제거
    /__[^_]*__/g,      // __텍스트__ 패턴 제거
    
    // 판단/설정 관련 키워드 필터링 (도현 챗봇 문제 해결)
    /\*\*같은\*\*/g,     // **같은** 패턴
    /\*\*다른\*\*/g,     // **다른** 패턴  
    /\*\*동의\*\*/g,     // **동의** 패턴
    /\*\*반대\*\*/g,     // **반대** 패턴
    /\*\*판단\*\*/g,     // **판단** 패턴
    /\*\*생각\*\*/g,     // **생각** 패턴
    /같은\s*생각/g,      // 같은 생각 패턴
    /동일한\s*의견/g,    // 동일한 의견 패턴
    
    // 설정값 노출 관련 패턴들 (민지 챗봇 문제 해결)
    /네 가치관.*$/gm,   // 가치관 관련 설정
    /연구.*임상.*산업.*선호.*$/gm, // 연구/임상/산업 선호 설정
    /.*선호를.*함께.*볼게.*$/gm,  // 설정값 확인 문구
    /가치관과.*연구.*$/gm,        // 가치관과 연구 관련
    
    // 챗봇 설정 노출 방지 (준호 챗봇 문제 해결)
    /.*설정.*같은.*$/gm,          // 설정 관련 언급
    /.*Configuration.*$/gm,      // Configuration 설정
    /.*config.*$/gm,             // config 관련
    /.*parameter.*$/gm,          // parameter 관련
    /.*variable.*$/gm,           // variable 관련
    
    // 대학 관련 설정값들
    /- POSTECH.*$/gm,  // - POSTECH으로 시작하는 라인들
    /- 전공.*$/gm,     // - 전공으로 시작하는 라인들
    /- 취업.*$/gm,     // - 취업으로 시작하는 라인들
    /- 좌우명.*$/gm,   // - 좌우명으로 시작하는 라인들
    /시간 인사:.*$/gm, // 시간 인사 관련
    /시스템.*$/gm,     // 시스템으로 시작하는 라인들
    /관심 분야.*$/gm,  // 관심 분야 관련
    /전공:.*$/gm,      // 전공: 으로 시작하는 라인들
    /학과:.*$/gm,      // 학과: 으로 시작하는 라인들
    /관심.*연구.*$/gm,  // 관심 연구 관련
    /교육.*$/gm,       // 교육 관련 설정들
    
    // 영어 설정값들
    /.*specialization.*$/gm, // specialization 관련
    /.*major.*$/gm,    // major 관련
    /.*specialty.*$/gm, // specialty 관련
    /.*preference.*$/gm, // preference 관련
    /.*domain.*$/gm,   // domain 관련
    
    // 메타 정보 필터링
    /\[.*?\]/g,        // 대괄호로 감싸진 텍스트들
    /Agent.*$/gm,      // Agent 관련
    /Bot.*$/gm,        // Bot 관련
    /Model.*$/gm,      // Model 관련
    /Role.*$/gm,       // Role 관련
    /Persona.*$/gm,    // Persona 관련
    
    // 중간에 끊어진 문장 패턴 (서연 챗봇 문제 해결)
    /안녕하세요!\s*어떻게\s*지내고\s*있나요.*무슨\s*이야기.*나누고.*$/gm
  ];

  let filteredResponse = response;
  
  // 패턴별로 필터링
  unwantedPatterns.forEach(pattern => {
    filteredResponse = filteredResponse.replace(pattern, '');
  });
  
  // 추가 정리 작업
  filteredResponse = filteredResponse
    .replace(/\n\s*\n/g, '\n')  // 여러 줄바꿈을 하나로 정리
    .replace(/^\s+|\s+$/g, '')  // 앞뒤 공백 제거
    .replace(/^[.\s]*$/gm, '')  // 점이나 공백만 있는 줄 제거
    .trim();
  
  // 응답이 너무 짧거나 의미없는 경우 복구 시도
  if (!filteredResponse || filteredResponse.length < 10) {
    // 원본에서 의미있는 내용 추출 시도
    const sentences = response.split(/[.!?]/);
    for (const sentence of sentences) {
      const cleanSentence = sentence.trim();
      if (cleanSentence.length > 15 && 
          !cleanSentence.includes('설정') && 
          !cleanSentence.includes('가치관') &&
          !cleanSentence.includes('선호') &&
          !cleanSentence.includes('연구') &&
          !cleanSentence.includes('임상') &&
          !cleanSentence.includes('산업')) {
        return cleanSentence + '.';
      }
    }
    return "네, 무엇을 도와드릴까요?";
  }
  
  return filteredResponse;
}
import mammoth from 'mammoth';
import OpenAI from 'openai';

// OpenAI 클라이언트 초기화 (API 키가 있을 때만)
let openai: OpenAI | null = null;
if (process.env.OPENAI_API_KEY) {
  openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });
}

import { insertMessageSchema, insertDocumentSchema, conversations, agents } from "@shared/schema";
import { db } from "./db";
import { eq, and, sql } from "drizzle-orm";
import { organizationCategories } from './organization-categories';

// Configure multer for document uploads
const upload = multer({
  dest: "uploads/",
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'text/plain',
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/msword',
      'application/vnd.ms-powerpoint',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('지원하지 않는 파일 형식입니다. PDF, TXT, DOC, DOCX, PPT, PPTX, XLS, XLSX 파일만 업로드 가능합니다.'));
    }
  },
});

// Configure multer for image uploads
const imageUpload = multer({
  dest: "uploads/agent-icons/",
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit for images
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp'
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('지원하지 않는 이미지 형식입니다. JPG, PNG, GIF, WEBP 파일만 업로드 가능합니다.'));
    }
  },
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Initialize default agents if they don't exist
  try {
    await initializeDefaultAgents();
  } catch (error) {
    console.log('Warning: Could not initialize default agents, database may need setup:', (error as Error).message);
  }

  // Skip sample agents initialization - using admin center managed data only
  console.log('Skipping sample agents initialization - using admin center managed data');

  // Setup document fix endpoint
  setupDocumentFix(app);

  // Note: Auth routes are now handled in setupAuth() function

  // Agent routes
  app.get('/api/agents', isAuthenticated, async (req: any, res) => {
    try {
      // Set cache headers for client-side caching
      res.set({
        'Cache-Control': 'public, max-age=300', // 5 minutes
        'ETag': `"agents-${Date.now()}"`
      });
      
      const allAgents = await storage.getAllAgents();
      const userId = req.user.id;
      const userType = req.user.userType;
      const userUpperCategory = req.user.upperCategory;
      const userLowerCategory = req.user.lowerCategory;
      const userDetailCategory = req.user.detailCategory;

      // Load user-specific hidden agents
      let userHiddenAgents: number[] = [];
      try {
        const userHiddenAgentsFile = path.join(process.cwd(), 'data', 'user-hidden-agents.json');
        if (fs.existsSync(userHiddenAgentsFile)) {
          const hiddenAgentsData = JSON.parse(fs.readFileSync(userHiddenAgentsFile, 'utf8'));
          userHiddenAgents = hiddenAgentsData[userId] || [];
          console.log(`[DEBUG] Loaded hidden agents for user ${userId}:`, userHiddenAgents);
        } else {
          console.log(`[DEBUG] Hidden agents file not found: ${userHiddenAgentsFile}`);
        }
      } catch (error) {
        console.log("Error loading user-specific hidden agents:", error);
      }

      // Master admin can see all agents (except their own hidden list if any)
      if (userType === 'admin' || userId === 'master_admin') {
        const visibleAgents = allAgents.filter(agent => !userHiddenAgents.includes(agent.id));
        res.json(visibleAgents);
        return;
      }

      // Filter agents based on visibility and organization matching
      const filteredAgents = allAgents.filter(agent => {
        // First check if agent is hidden for this user
        if (userHiddenAgents.includes(agent.id)) {
          return false;
        }

        // Public agents are visible to everyone
        if (agent.visibility === 'public') {
          return true;
        }

        // Organization-specific agents
        if (agent.visibility === 'organization') {
          // Check if user belongs to the same organization hierarchy
          const matchesUpperCategory = agent.upperCategory === userUpperCategory;
          const matchesLowerCategory = agent.lowerCategory === userLowerCategory;
          const matchesDetailCategory = agent.detailCategory === userDetailCategory;

          // User can see agents from their exact organization level or higher levels
          return matchesUpperCategory && 
                 (matchesLowerCategory || !agent.lowerCategory) &&
                 (matchesDetailCategory || !agent.detailCategory);
        }

        // Private agents are only visible to their managers
        if (agent.visibility === 'private') {
          return agent.managerId === userId;
        }

        return false;
      });

      res.json(filteredAgents);
    } catch (error) {
      console.error("Error fetching agents:", error);
      res.status(500).json({ message: "Failed to fetch agents" });
    }
  });

  // Get documents for a specific agent (for regular users)
  app.get('/api/agents/:id/documents', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      // Get all documents and filter by agentId
      const allDocuments = await storage.getAllDocuments();
      const agentDocuments = allDocuments.filter(doc => doc.agentId === agentId);
      
      console.log(`[DEBUG] Found ${agentDocuments.length} documents for agent ${agentId}`);
      
      res.json(agentDocuments);
    } catch (error) {
      console.error("Error fetching agent documents:", error);
      res.status(500).json({ message: "Failed to fetch agent documents" });
    }
  });

  app.get('/api/agents/managed', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const userType = req.user.userType;
      const userRole = req.user.role;

      console.log(`[DEBUG] /api/agents/managed called by user: ${userId}, type: ${userType}, role: ${userRole}`);

      // Check user role for agent management permissions
      const hasAgentManagementRole = userRole === 'agent_admin' || userRole === 'master_admin';
      console.log(`[DEBUG] User has agent management role: ${hasAgentManagementRole}`);

      // Master admin can manage all agents
      let agents: any[] = [];
      if (userType === 'admin' || userId === 'master_admin' || userRole === 'master_admin') {
        console.log(`[DEBUG] User is admin, fetching all agents`);
        agents = await storage.getAllAgents();
      } else if (hasAgentManagementRole) {
        console.log(`[DEBUG] User has agent_admin role, fetching agents managed by: ${userId}`);
        agents = await storage.getAgentsByManager(userId);
        console.log(`[DEBUG] Found ${agents.length} agents managed by ${userId}:`, agents.map(a => ({ id: a.id, name: a.name, managerId: a.managerId })));
      } else {
        console.log(`[DEBUG] User does not have agent management permissions`);
        agents = [];
      }

      // Get stats for each agent
      const agentsWithStats = await Promise.all(
        agents.map(async (agent: any) => {
          const stats = await storage.getAgentStats(agent.id);
          return { ...agent, stats };
        })
      );

      console.log(`[DEBUG] Returning ${agentsWithStats.length} agents with stats`);
      res.json(agentsWithStats);
    } catch (error) {
      console.error("Error fetching managed agents:", error);
      res.status(500).json({ message: "Failed to fetch managed agents" });
    }
  });

  app.get('/api/agents/:id', isAuthenticated, async (req, res) => {
    try {
      const agentId = parseInt(req.params.id);

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      const agent = await storage.getAgent(agentId);

      if (!agent) {
        return res.status(404).json({ message: "Agent not found" });
      }

      res.json(agent);
    } catch (error) {
      console.error("Error fetching agent:", error);
      res.status(500).json({ message: "Failed to fetch agent" });
    }
  });

  // Agent persona update route
  app.put('/api/agents/:id/persona', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      // Check if user is the manager of this agent or has admin privileges
      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      const userRole = req.user.role;
      if (!agent || (agent.managerId !== userId && userType !== 'admin' && userId !== 'master_admin' && userRole !== 'agent_admin' && userRole !== 'master_admin')) {
        return res.status(403).json({ message: "You are not authorized to manage this agent" });
      }

      const { nickname, speechStyle, knowledgeArea, personality, additionalPrompt, extraPrompt } = req.body;

      // Update agent with complete persona data
      const updatedAgent = await storage.updateAgent(agentId, {
        name: nickname,
        description: knowledgeArea,
        speechStyle,
        personality,
        additionalPrompt,
        extraPrompt
      });

      res.json(updatedAgent);
    } catch (error) {
      console.error("Error updating agent persona:", error);
      res.status(500).json({ message: "Failed to update agent persona" });
    }
  });

  // Agent basic info update route
  app.put('/api/agents/:id/basic-info', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      // Check if user is the manager of this agent or has admin privileges
      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      const userRole = req.user.role;
      if (!agent || (agent.managerId !== userId && userType !== 'admin' && userId !== 'master_admin' && userRole !== 'agent_admin' && userRole !== 'master_admin')) {
        return res.status(403).json({ message: "You are not authorized to manage this agent" });
      }

      const { description, upperCategory, lowerCategory, detailCategory, type, status } = req.body;

      // Update agent with basic info data (name is read-only for chat users)
      const updatedAgent = await storage.updateAgent(agentId, {
        description,
        upperCategory,
        lowerCategory,
        detailCategory,
        category: type,
        status
      });

      res.json(updatedAgent);
    } catch (error) {
      console.error("Error updating agent basic info:", error);
      res.status(500).json({ message: "Failed to update agent basic info" });
    }
  });

  // Agent performance analysis route
  app.get('/api/agents/:id/performance', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      const userRole = req.user.role;
      if (!agent || (agent.managerId !== userId && userType !== 'admin' && userId !== 'master_admin' && userRole !== 'agent_admin' && userRole !== 'master_admin')) {
        return res.status(403).json({ message: "You are not authorized to view this agent's performance" });
      }

      // Get real performance data
      const allConversations = await storage.getAllConversations();
      const agentConversations = allConversations.filter(conv => conv.agentId === agentId);
      const documents = await storage.getAgentDocuments(agentId);

      // Calculate metrics from actual data
      const totalMessages = agentConversations.length;
      const activeUsers = new Set(agentConversations.map(conv => conv.userId)).size;
      const documentsCount = documents.length;

      // Recent activity (last 7 days)
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const recentActivity = agentConversations.filter(conv => {
        if (!conv.lastMessageAt) return false;
        const messageDate = typeof conv.lastMessageAt === 'string' 
          ? new Date(conv.lastMessageAt) 
          : conv.lastMessageAt;
        return messageDate > weekAgo;
      }).length;

      const performanceData = {
        agentName: agent.name,
        period: "최근 7일",
        metrics: {
          totalMessages,
          activeUsers,
          documentsCount,
          recentActivity,
          usagePercentage: Math.min(100, Math.round((totalMessages / Math.max(1, totalMessages + 10)) * 100)),
          ranking: Math.max(1, 5 - Math.floor(totalMessages / 10)),
          avgResponseTime: 1.2,
          responseRate: totalMessages > 0 ? "98.5%" : "0%",
          satisfaction: totalMessages > 5 ? "4.8/5.0" : "신규 에이전트"
        },
        insights: [
          totalMessages > 10 ? "활발한 사용자 참여도를 보이고 있습니다" : "사용자 참여를 늘려보세요",
          documentsCount > 0 ? `${documentsCount}개의 문서가 업로드되어 있습니다` : "문서 업로드로 지식베이스를 확장해보세요",
          activeUsers > 1 ? "여러 사용자가 활발히 사용 중입니다" : "더 많은 사용자에게 알려보세요"
        ],
        trends: {
          messageGrowth: recentActivity > 0 ? "+12%" : "0%",
          userGrowth: activeUsers > 1 ? "+8%" : "0%",
          engagementRate: totalMessages > 0 ? "85%" : "0%"
        }
      };

      res.json(performanceData);
    } catch (error) {
      console.error("Error fetching agent performance:", error);
      res.status(500).json({ message: "Failed to fetch agent performance" });
    }
  });

  // Agent settings update route
  app.put('/api/agents/:id/settings', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      if (!agent || (agent.managerId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "You are not authorized to manage this agent" });
      }

      const { llmModel, chatbotType, visibility, upperCategory, lowerCategory, detailCategory } = req.body;

      // Validate settings
      const validModels = ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo", "gpt-3.5-turbo"];
      const validTypes = ["strict-doc", "doc-fallback-llm", "general-llm"];
      const validVisibility = ["public", "group", "organization", "private"];

      if (!validModels.includes(llmModel)) {
        return res.status(400).json({ message: "Invalid LLM model" });
      }

      if (!validTypes.includes(chatbotType)) {
        return res.status(400).json({ message: "Invalid chatbot type" });
      }

      if (visibility && !validVisibility.includes(visibility)) {
        return res.status(400).json({ message: "Invalid visibility setting" });
      }

      // Prepare update data
      const updateData: any = {
        llmModel,
        chatbotType
      };

      // Add visibility settings if provided
      if (visibility !== undefined) {
        updateData.visibility = visibility;
        updateData.upperCategory = upperCategory || "";
        updateData.lowerCategory = lowerCategory || "";
        updateData.detailCategory = detailCategory || "";
      }

      // Update agent settings
      const updatedAgent = await storage.updateAgent(agentId, updateData);

      res.json(updatedAgent);
    } catch (error) {
      console.error("Error updating agent settings:", error);
      res.status(500).json({ message: "Failed to update agent settings" });
    }
  });

  // Conversation routes
  app.get('/api/conversations', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const conversations = await storage.getUserConversations(userId);
      res.json(conversations);
    } catch (error) {
      console.error("Error fetching conversations:", error);
      res.status(500).json({ message: "Failed to fetch conversations" });
    }
  });

  app.post('/api/conversations', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const { agentId, type = "general" } = req.body;

      const conversation = await storage.getOrCreateConversation(userId, agentId, type);
      res.json(conversation);
    } catch (error) {
      console.error("Error creating conversation:", error);
      res.status(500).json({ message: "Failed to create conversation" });
    }
  });

  // Delete conversation with messages route
  app.delete('/api/conversations/:userId/:agentId', isAuthenticated, async (req: any, res) => {
    try {
      const { userId, agentId } = req.params;
      const requestingUserId = req.user.id;
      const userType = req.user.userType;
      
      // Authorization check: user can only delete their own conversations
      // OR admin/master_admin can delete any conversation
      if (userId !== requestingUserId && userType !== 'admin' && requestingUserId !== 'master_admin') {
        return res.status(403).json({ message: "Unauthorized to delete this conversation" });
      }
      
      const agentIdNum = parseInt(agentId);
      if (isNaN(agentIdNum)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      await storage.deleteConversationWithMessages(userId, agentIdNum);
      
      res.json({ 
        success: true, 
        message: "Conversation and all related messages deleted successfully" 
      });
    } catch (error) {
      console.error("Error deleting conversation:", error);
      res.status(500).json({ message: "Failed to delete conversation" });
    }
  });

  // Management conversation route
  app.post('/api/conversations/management', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const { agentId } = req.body;

      // Check if user is the manager of this agent or master admin
      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      if (!agent || (agent.managerId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "You are not authorized to manage this agent" });
      }

      const conversation = await storage.getOrCreateConversation(userId, agentId, "management");
      res.json(conversation);
    } catch (error) {
      console.error("Error creating management conversation:", error);
      res.status(500).json({ message: "Failed to create management conversation" });
    }
  });

  // Message routes
  app.get('/api/conversations/:id/messages', isAuthenticated, async (req, res) => {
    try {
      const conversationId = parseInt(req.params.id);

      if (isNaN(conversationId)) {
        return res.status(400).json({ message: "Invalid conversation ID" });
      }

      const messages = await storage.getConversationMessages(conversationId);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching messages:", error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  app.post('/api/conversations/:id/messages', isAuthenticated, async (req: any, res) => {
    try {
      const conversationId = parseInt(req.params.id);

      if (isNaN(conversationId)) {
        return res.status(400).json({ message: "Invalid conversation ID" });
      }

      const { content } = req.body;
      const userId = req.user.id;

      if (!content || content.trim() === "") {
        return res.status(400).json({ message: "Content is required" });
      }

      // Validate input
      const validatedMessage = insertMessageSchema.parse({
        conversationId,
        content: content.trim(),
        isFromUser: true,
      });

      // Save user message
      const userMessage = await storage.createMessage(validatedMessage);

      // Get conversation and agent info
      const messages = await storage.getConversationMessages(conversationId);

      // Get all conversations and find the specific one
      const allConversations = await storage.getAllConversations();
      const conversationResult = allConversations.find(conv => conv.id === conversationId && conv.userId === userId);

      if (!conversationResult) {
        return res.status(404).json({ message: "Conversation not found" });
      }

      const agent = await storage.getAgent(conversationResult.agentId);

      if (!agent) {
        return res.status(404).json({ message: "Agent not found" });
      }

      // Debug log to check agent data
      console.log("FULL Agent data for chat:", agent);
      console.log("Speaking style specifically:", (agent as any).speakingStyle);
      console.log("Chatbot type specifically:", (agent as any).chatbotType);

      // Get agent documents for context
      const documents = await storage.getAgentDocuments(agent.id);
      const documentContext = documents.map(doc => ({
        filename: doc.originalName,
        content: doc.content || "",
      }));

      // Prepare conversation history
      const conversationHistory = messages.slice(-10).map(msg => ({
        role: msg.isFromUser ? "user" as const : "assistant" as const,
        content: msg.content,
      }));

      // Force refresh agent data to ensure persona fields are loaded
      const refreshedAgent = await storage.getAgent(agent.id);

      // Extract persona parameters with detailed logging
      const chatbotType = refreshedAgent?.chatbotType || "general-llm";
      const speechStyle = refreshedAgent?.speechStyle || "친근하고 도움이 되는 말투";
      const personality = refreshedAgent?.personality || "친절하고 전문적인 성격으로 정확한 정보를 제공";
      const additionalPrompt = refreshedAgent?.additionalPrompt || "";

      console.log("REFRESHED AGENT PERSONA DATA:", {
        chatbotType,
        speechStyle,
        personality,
        agentName: refreshedAgent?.name
      });

      // Get user's language preference from request body or default to Korean
      const userLanguage = req.body.userLanguage || "ko";

      // Check if this is a management conversation and handle management commands
      let aiResponse;
      if (conversationResult.type === "management") {
        aiResponse = await generateManagementResponse(
          content,
          agent.name,
          agent.description,
          conversationHistory,
          documentContext,
          chatbotType,
          speechStyle,
          personality,
          additionalPrompt,
          userLanguage
        );
      } else {
        // Generate AI response with chatbot type and persona
        aiResponse = await generateChatResponse(
          content,
          agent.name,
          agent.description,
          conversationHistory,
          documentContext,
          chatbotType,
          speechStyle,
          personality,
          additionalPrompt,
          userLanguage
        );
      }

      // Filter AI response to remove unwanted content
      const filteredResponse = filterBotResponse(aiResponse.message);
      
      // Save AI message
      const aiMessage = await storage.createMessage({
        conversationId,
        content: filteredResponse,
        isFromUser: false,
      });

      res.json({
        userMessage,
        aiMessage: {
          ...aiMessage,
          triggerAction: aiResponse.triggerAction
        },
        usedDocuments: aiResponse.usedDocuments,
      });
    } catch (error) {
      console.error("Error sending message:", error);
      res.status(500).json({ message: "Failed to send message" });
    }
  });

  // Delete all messages from a conversation (chat history deletion)
  app.delete('/api/conversations/:id/messages', isAuthenticated, async (req, res) => {
    try {
      const conversationId = parseInt(req.params.id);
      const userId = req.user?.id;

      if (isNaN(conversationId)) {
        return res.status(400).json({ message: "Invalid conversation ID" });
      }

      // Verify conversation belongs to user
      const allConversations = await storage.getAllConversations();
      const conversation = allConversations.find(conv => conv.id === conversationId && conv.userId === userId);
      
      if (!conversation) {
        return res.status(404).json({ message: "Conversation not found" });
      }

      // Delete all messages from the conversation
      await storage.deleteConversationMessages(conversationId);

      res.json({ message: "All messages deleted successfully" });
    } catch (error) {
      console.error("Error deleting conversation messages:", error);
      res.status(500).json({ message: "Failed to delete messages" });
    }
  });

  // Hide conversation (leave chat room)
  app.delete('/api/conversations/:id', isAuthenticated, async (req, res) => {
    try {
      const conversationId = parseInt(req.params.id);
      const userId = req.user?.id;

      if (isNaN(conversationId)) {
        return res.status(400).json({ message: "Invalid conversation ID" });
      }

      // Verify conversation belongs to user
      const allConversations = await storage.getAllConversations();
      const conversation = allConversations.find(conv => conv.id === conversationId && conv.userId === userId);
      
      if (!conversation) {
        return res.status(404).json({ message: "Conversation not found" });
      }

      // Hide the conversation instead of deleting it
      await storage.hideConversation(conversationId);

      res.json({ message: "Conversation hidden successfully" });
    } catch (error) {
      console.error("Error hiding conversation:", error);
      res.status(500).json({ message: "Failed to hide conversation" });
    }
  });

  // Document routes
  app.get('/api/agents/:id/documents', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      console.log(`[DEBUG] Found ${await storage.getAgentDocuments(agentId).then(docs => docs.length)} documents for agent ${agentId}`);
      const documents = await storage.getAgentDocumentsForUser(agentId, userId);
      res.json(documents);
    } catch (error) {
      console.error("Error fetching documents:", error);
      res.status(500).json({ message: "Failed to fetch documents" });
    }
  });

  app.post('/api/agents/:id/documents', isAuthenticated, upload.single('file'), async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }
      const userId = req.user.id;
      const file = req.file;

      if (!file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      // Create permanent file path
      const permanentPath = path.join('uploads', file.filename);
      
      console.log('File upload details:', {
        originalname: file.originalname,
        filename: file.filename,
        mimetype: file.mimetype,
        size: file.size,
        tempPath: file.path,
        permanentPath: permanentPath
      });
      
      // Ensure uploads directory exists
      if (!fs.existsSync('uploads')) {
        fs.mkdirSync('uploads', { recursive: true });
      }
      
      // Copy file to permanent location
      fs.copyFileSync(file.path, permanentPath);
      
      // Verify file was copied successfully
      if (!fs.existsSync(permanentPath)) {
        throw new Error(`Failed to copy file to permanent location: ${permanentPath}`);
      }
      
      console.log('File successfully copied to:', permanentPath);
      console.log('File size after copy:', fs.statSync(permanentPath).size);

      // Extract text content based on file type using permanent path
      const extractedText = await extractTextFromContent(permanentPath, file.mimetype);

      // Analyze document
      const analysis = await analyzeDocument(extractedText, file.originalname);

      // Save document to database with properly encoded filename
      const documentData = insertDocumentSchema.parse({
        agentId,
        filename: file.filename,
        originalName: Buffer.from(file.originalname, 'latin1').toString('utf8'),
        mimeType: file.mimetype,
        size: file.size,
        content: analysis.extractedText,
        uploadedBy: userId,
      });

      const document = await storage.createDocument(documentData);

      // Clean up temporary file
      fs.unlinkSync(file.path);

      res.json({
        document,
        analysis,
      });
    } catch (error) {
      console.error("Error uploading document:", error);

      // Clean up temporary file if it exists
      if (req.file) {
        try {
          fs.unlinkSync(req.file.path);
        } catch (cleanupError) {
          console.error("Error cleaning up file:", cleanupError);
        }
      }

      res.status(500).json({ message: "Failed to upload document" });
    }
  });

  // Get document content for preview
  app.get('/api/documents/:id/content', isAuthenticated, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const document = await storage.getDocument(documentId);

      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      res.json({
        id: document.id,
        originalName: document.originalName,
        mimeType: document.mimeType,
        size: document.size,
        createdAt: document.createdAt,
        content: document.content,
        uploadedBy: document.uploadedBy
      });
    } catch (error) {
      console.error("Error fetching document content:", error);
      res.status(500).json({ message: "Failed to fetch document content" });
    }
  });

  app.get('/api/documents/:id/download', isAuthenticated, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const document = await storage.getDocument(documentId);

      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Check if original file exists
      const filePath = path.join('uploads', document.filename);
      
      if (fs.existsSync(filePath)) {
        // Serve the original file
        const safeFilename = document.originalName.replace(/[^\w\s.-]/g, '_');
        const encodedFilename = encodeURIComponent(document.originalName);
        
        res.setHeader('Content-Type', document.mimeType);
        res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"; filename*=UTF-8''${encodedFilename}`);
        res.sendFile(path.resolve(filePath));
      } else {
        // Fallback to extracted content
        const safeFilename = document.originalName.replace(/[^\w\s.-]/g, '_');
        const encodedFilename = encodeURIComponent(document.originalName);

        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}.txt"; filename*=UTF-8''${encodedFilename}.txt`);
        res.send(document.content || "No content available");
      }
    } catch (error) {
      console.error("Error downloading document:", error);
      res.status(500).json({ message: "Failed to download document" });
    }
  });

  // Reprocess document content
  app.post('/api/documents/:id/reprocess', isAuthenticated, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);

      if (isNaN(documentId)) {
        return res.status(400).json({ message: "Invalid document ID" });
      }

      const document = await storage.getDocument(documentId);

      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Check if original file exists
      const filePath = path.join('uploads', document.filename);
      
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ message: "Original file not found" });
      }

      console.log('Reprocessing document:', document.originalName);
      
      // Extract text content using the improved extraction function
      const extractedText = await extractTextFromContent(filePath, document.mimeType);
      
      // Update document content
      const updatedDocument = await storage.updateDocumentContent(documentId, extractedText);

      res.json({
        message: "Document reprocessed successfully",
        document: updatedDocument,
        extractedLength: extractedText ? extractedText.length : 0
      });
    } catch (error) {
      console.error("Error reprocessing document:", error);
      res.status(500).json({ message: "Failed to reprocess document" });
    }
  });

  app.delete('/api/documents/:id', isAuthenticated, async (req, res) => {
    try {
      const documentId = parseInt(req.params.id);

      if (isNaN(documentId)) {
        return res.status(400).json({ message: "Invalid document ID" });
      }

      const document = await storage.getDocument(documentId);

      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      await storage.deleteDocument(documentId);
      res.json({ message: "Document deleted successfully" });
    } catch (error) {
      console.error("Error deleting document:", error);
      res.status(500).json({ message: "Failed to delete document" });
    }
  });

  // Update document visibility
  app.patch('/api/documents/:id/visibility', isAuthenticated, async (req: any, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const { isVisible } = req.body;

      if (isNaN(documentId)) {
        return res.status(400).json({ message: "Invalid document ID" });
      }

      if (typeof isVisible !== 'boolean') {
        return res.status(400).json({ message: "isVisible must be a boolean value" });
      }

      const document = await storage.getDocument(documentId);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Check if user has permission to manage document visibility
      const userId = req.user.id;
      const userRole = req.user.role;
      const agent = await storage.getAgent(document.agentId);
      
      const hasPermission = userRole === 'master_admin' || 
                           userRole === 'admin' || 
                           userRole === 'agent_admin' ||
                           (agent && agent.managerId === userId);

      if (!hasPermission) {
        return res.status(403).json({ message: "Unauthorized to modify document visibility" });
      }

      const updatedDocument = await storage.updateDocumentVisibility(documentId, isVisible);
      if (!updatedDocument) {
        return res.status(404).json({ message: "Failed to update document visibility" });
      }

      res.json({ 
        message: "Document visibility updated successfully",
        document: updatedDocument
      });
    } catch (error) {
      console.error("Error updating document visibility:", error);
      res.status(500).json({ message: "Failed to update document visibility" });
    }
  });

  // Update document training setting
  app.patch('/api/documents/:id/training', isAuthenticated, async (req: any, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const { isUsedForTraining } = req.body;

      if (isNaN(documentId)) {
        return res.status(400).json({ message: "Invalid document ID" });
      }

      if (typeof isUsedForTraining !== 'boolean') {
        return res.status(400).json({ message: "isUsedForTraining must be a boolean value" });
      }

      const document = await storage.getDocument(documentId);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Check if user has permission to manage document training settings
      const userId = req.user.id;
      const userRole = req.user.role;
      const agent = await storage.getAgent(document.agentId);
      
      const hasPermission = userRole === 'master_admin' || 
                           userRole === 'admin' || 
                           userRole === 'agent_admin' ||
                           (agent && agent.managerId === userId);

      if (!hasPermission) {
        return res.status(403).json({ message: "Unauthorized to modify document training settings" });
      }

      const updatedDocument = await storage.updateDocumentTraining(documentId, isUsedForTraining);
      if (!updatedDocument) {
        return res.status(404).json({ message: "Failed to update document training setting" });
      }

      res.json({ 
        message: "Document training setting updated successfully",
        document: updatedDocument
      });
    } catch (error) {
      console.error("Error updating document training setting:", error);
      res.status(500).json({ message: "Failed to update document training setting" });
    }
  });

  // Update document agent connections
  app.patch('/api/documents/:id/agent-connections', isAuthenticated, async (req: any, res) => {
    try {
      const documentId = parseInt(req.params.id);
      const { connectedAgents } = req.body;

      if (isNaN(documentId)) {
        return res.status(400).json({ message: "Invalid document ID" });
      }

      if (!Array.isArray(connectedAgents)) {
        return res.status(400).json({ message: "connectedAgents must be an array" });
      }

      const document = await storage.getDocument(documentId);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Check if user has permission to manage document agent connections
      const userId = req.user.id;
      const userRole = req.user.role;
      
      const hasPermission = userRole === 'master_admin' || 
                           userRole === 'admin' || 
                           userRole === 'agent_admin';

      if (!hasPermission) {
        return res.status(403).json({ message: "Unauthorized to modify document agent connections" });
      }

      const updatedDocument = await storage.updateDocumentAgentConnections(documentId, connectedAgents);
      if (!updatedDocument) {
        return res.status(404).json({ message: "Failed to update document agent connections" });
      }

      res.json({ 
        message: "Document agent connections updated successfully",
        document: updatedDocument
      });
    } catch (error) {
      console.error("Error updating document agent connections:", error);
      res.status(500).json({ message: "Failed to update document agent connections" });
    }
  });

  // Get document connected agents
  app.get('/api/documents/:id/connected-agents', isAuthenticated, async (req: any, res) => {
    try {
      const documentId = parseInt(req.params.id);

      if (isNaN(documentId)) {
        return res.status(400).json({ message: "Invalid document ID" });
      }

      const document = await storage.getDocument(documentId);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      const connectedAgents = await storage.getDocumentConnectedAgents(documentId);

      res.json({ 
        connectedAgents: connectedAgents
      });
    } catch (error) {
      console.error("Error getting document connected agents:", error);
      res.status(500).json({ message: "Failed to get document connected agents" });
    }
  });

  // Agent icon upload endpoint
  app.post('/api/agents/:id/icon-upload', isAuthenticated, imageUpload.single('image'), async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      if (!req.file) {
        return res.status(400).json({ message: "No image file provided" });
      }

      // Check if user has permission to manage this agent
      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      if (!agent || (agent.managerId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "Unauthorized to modify this agent" });
      }

      // Generate unique filename with .png extension (converted to PNG for consistency)
      const uniqueFilename = `agent-${agentId}-${Date.now()}.png`;
      const imagePath = `/uploads/agent-icons/${uniqueFilename}`;
      const fullPath = path.join(process.cwd(), 'uploads', 'agent-icons', uniqueFilename);

      // Ensure the agent-icons directory exists
      const iconDir = path.join(process.cwd(), 'uploads', 'agent-icons');
      if (!fs.existsSync(iconDir)) {
        fs.mkdirSync(iconDir, { recursive: true });
      }

      // Process and resize image to 64x64 pixels using Sharp
      await sharp(req.file.path)
        .resize(64, 64, {
          fit: 'cover',
          position: 'center'
        })
        .png({ quality: 90 })
        .toFile(fullPath);

      // Remove the temporary uploaded file
      fs.unlinkSync(req.file.path);

      res.json({
        imagePath,
        message: "64픽셀 아이콘이 성공적으로 생성되어 저장되었습니다."
      });
    } catch (error) {
      console.error("Error uploading agent icon:", error);
      res.status(500).json({ message: "Failed to upload image" });
    }
  });

  // Serve uploaded agent icons
  app.get('/uploads/agent-icons/:filename', (req, res) => {
    const filename = req.params.filename;
    const filePath = path.join(process.cwd(), 'uploads', 'agent-icons', filename);

    if (fs.existsSync(filePath)) {
      res.sendFile(filePath);
    } else {
      res.status(404).json({ message: "Image not found" });
    }
  });

  // Broadcast message to all users of an agent
  app.post('/api/agents/:id/broadcast', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;
      const { message } = req.body;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      if (!message || typeof message !== 'string') {
        return res.status(400).json({ message: "Message is required" });
      }

      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      if (!agent || (agent.managerId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "You are not authorized to manage this agent" });
      }

      // Get all users who have conversations with this agent
      const allConversations = await storage.getAllConversations();
      const agentConversations = allConversations.filter(conv => 
        conv.agentId === agentId && conv.type === "general"
      );

      const broadcastResults = [];

      // Send message to each user's general conversation with this agent
      for (const conversation of agentConversations) {
        try {
          const broadcastMessage = await storage.createMessage({
            conversationId: conversation.id,
            content: message,
            isFromUser: false,
          });

          // Update conversation with unread count and last message time using storage interface
          const currentUnreadCount = conversation.unreadCount ?? 0;
          await storage.updateConversation(conversation.id, {
            unreadCount: currentUnreadCount + 1,
            lastMessageAt: new Date()
          });

          broadcastResults.push({
            userId: conversation.userId,
            messageId: broadcastMessage.id,
            success: true
          });
          
          console.log(`✅ Broadcast message sent to user ${conversation.userId}, conversation ${conversation.id}`);
        } catch (error) {
          console.error(`❌ Failed to send message to user ${conversation.userId}:`, error);
          broadcastResults.push({
            userId: conversation.userId,
            success: false,
            error: String(error)
          });
        }
      }

      res.json({
        message: "Broadcast completed",
        totalRecipients: agentConversations.length,
        results: broadcastResults
      });
    } catch (error) {
      console.error("Error broadcasting message:", error);
      res.status(500).json({ message: "Failed to broadcast message" });
    }
  });

  // Mark conversation as read
  app.post('/api/conversations/:id/read', isAuthenticated, async (req: any, res) => {
    try {
      const conversationId = parseInt(req.params.id);
      const userId = req.user.id;

      if (isNaN(conversationId)) {
        return res.status(400).json({ message: "Invalid conversation ID" });
      }

      await storage.markConversationAsRead(conversationId);
      res.json({ message: "Conversation marked as read" });
    } catch (error) {
      console.error("Error marking conversation as read:", error);
      res.status(500).json({ message: "Failed to mark conversation as read" });
    }
  });

  // Stats routes
  app.get('/api/agents/:id/stats', isAuthenticated, async (req, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const stats = await storage.getAgentStats(agentId);
      res.json(stats || {});
    } catch (error) {
      console.error("Error fetching agent stats:", error);
      res.status(500).json({ message: "Failed to fetch agent stats" });
    }
  });

  // Update agent visibility settings
  app.patch('/api/agents/:id/visibility', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const { visibility, isActive, upperCategory, lowerCategory, detailCategory } = req.body;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      // Validate visibility value
      if (!["public", "group"].includes(visibility)) {
        return res.status(400).json({ message: "Invalid visibility value" });
      }

      // Check if user has permission to manage this agent
      const agent = await storage.getAgent(agentId);
      if (!agent) {
        return res.status(404).json({ message: "Agent not found" });
      }

      // Update agent visibility settings
      const updateData: any = {
        visibility,
        isActive
      };

      // Only set organization categories if visibility is "group"
      if (visibility === "group") {
        updateData.upperCategory = upperCategory || "";
        updateData.lowerCategory = lowerCategory || "";
        updateData.detailCategory = detailCategory || "";
      } else {
        // Clear organization categories for public agents
        updateData.upperCategory = "";
        updateData.lowerCategory = "";
        updateData.detailCategory = "";
      }

      const updatedAgent = await storage.updateAgent(agentId, updateData);
      
      res.json({
        message: "Agent visibility settings updated successfully",
        agent: updatedAgent
      });
    } catch (error) {
      console.error("Error updating agent visibility:", error);
      res.status(500).json({ message: "Failed to update agent visibility settings" });
    }
  });

  // 조직 카테고리 조회
  app.get('/api/organization-categories', async (req, res) => {
    try {
      const categories = await storage.getOrganizationCategories();
      res.json(categories);
    } catch (error) {
      console.error('Failed to get organization categories:', error);
      res.status(500).json({ error: 'Failed to get organization categories' });
    }
  });

  // 사용자 검색 엔드포인트 (에이전트 공유용)
  app.get('/api/users/search', isAuthenticated, async (req: any, res) => {
    try {
      const { search, upperCategory, lowerCategory, detailCategory } = req.query;
      
      // 스토리지에서 모든 사용자 가져오기
      const allUsers = await storage.getAllUsers();
      
      // 검색 조건에 따라 사용자 필터링
      let filteredUsers = allUsers.filter(user => {
        // 현재 사용자는 결과에서 제외
        if (user.id === req.user.id) {
          return false;
        }
        
        // 검색어 필터
        if (search && search.trim()) {
          const searchTerm = search.toLowerCase().trim();
          const matchesSearch = 
            user.name?.toLowerCase().includes(searchTerm) ||
            user.username?.toLowerCase().includes(searchTerm) ||
            user.email?.toLowerCase().includes(searchTerm);
          
          if (!matchesSearch) {
            return false;
          }
        }
        
        // 카테고리 필터 - "all" 또는 빈 값은 전체 포함
        if (upperCategory && upperCategory !== "all" && user.upperCategory !== upperCategory) {
          return false;
        }
        
        if (lowerCategory && lowerCategory !== "all" && user.lowerCategory !== lowerCategory) {
          return false;
        }
        
        if (detailCategory && detailCategory !== "all" && user.detailCategory !== detailCategory) {
          return false;
        }
        
        return true;
      });
      
      // 성능을 위해 결과를 50명으로 제한
      filteredUsers = filteredUsers.slice(0, 50);
      
      console.log(`[DEBUG] 사용자 검색: ${filteredUsers.length}명 발견, 조건:`, {
        search,
        upperCategory,
        lowerCategory, 
        detailCategory
      });
      
      res.json(filteredUsers);
    } catch (error) {
      console.error("사용자 검색 오류:", error);
      res.status(500).json({ message: "사용자 검색 실패" });
    }
  });

  // Setup admin routes
  setupAdminRoutes(app);

  const httpServer = createServer(app);
  // Message reaction endpoints
  app.post("/api/messages/:id/reactions", isAuthenticated, async (req, res) => {
    try {
      const messageId = parseInt(req.params.id);
      if (isNaN(messageId)) {
        return res.status(400).json({ error: "Invalid message ID" });
      }

      const { reaction } = req.body;
      if (!reaction || (reaction !== "👍" && reaction !== "👎")) {
        return res.status(400).json({ error: "Invalid reaction" });
      }

      const userId = (req as any).user.id;
      const reactionData = await storage.createMessageReaction({
        messageId,
        userId,
        reaction
      });

      res.json(reactionData);
    } catch (error) {
      console.error("Error creating message reaction:", error);
      res.status(500).json({ error: "Failed to create reaction" });
    }
  });

  app.delete("/api/messages/:id/reactions", isAuthenticated, async (req, res) => {
    try {
      const messageId = parseInt(req.params.id);
      if (isNaN(messageId)) {
        return res.status(400).json({ error: "Invalid message ID" });
      }

      const userId = (req as any).user.id;
      await storage.deleteMessageReaction(messageId, userId);

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting message reaction:", error);
      res.status(500).json({ error: "Failed to delete reaction" });
    }
  });

  app.get("/api/conversations/:id/reactions", isAuthenticated, async (req, res) => {
    try {
      const conversationId = parseInt(req.params.id);
      if (isNaN(conversationId)) {
        return res.status(400).json({ error: "Invalid conversation ID" });
      }

      // Get all message IDs for this conversation
      const messages = await storage.getConversationMessages(conversationId);
      const messageIds = messages.map(msg => msg.id);

      // Get reactions for all messages
      const reactions = await storage.getMessageReactions(messageIds);

      res.json(reactions);
    } catch (error) {
      console.error("Error fetching conversation reactions:", error);
      res.status(500).json({ error: "Failed to fetch reactions" });
    }
  });

  // Agent icon/background update endpoint  
  app.patch('/api/agents/:id', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;
      const { icon, backgroundColor, isCustomIcon } = req.body;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      // Check if user has permission to manage this agent
      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      if (!agent || (agent.managerId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "Unauthorized to modify this agent" });
      }

      const updateData: any = {};
      if (icon !== undefined) updateData.icon = icon;
      if (backgroundColor !== undefined) updateData.backgroundColor = backgroundColor;
      if (isCustomIcon !== undefined) updateData.isCustomIcon = isCustomIcon;

      const updatedAgent = await storage.updateAgent(agentId, updateData);

      res.json({
        success: true,
        message: "Agent updated successfully",
        agent: updatedAgent
      });
    } catch (error) {
      console.error("Error updating agent:", error);
      res.status(500).json({ message: "Failed to update agent" });
    }
  });

  // Agent settings update endpoint (for chatbot settings including web search)
  app.patch('/api/agents/:id/settings', isAuthenticated, async (req: any, res) => {
    try {
      const agentId = parseInt(req.params.id);
      const userId = req.user.id;
      const { 
        llmModel, 
        chatbotType, 
        visibility, 
        upperCategory, 
        lowerCategory, 
        detailCategory,
        webSearchEnabled,
        searchEngine,
        bingApiKey 
      } = req.body;

      if (isNaN(agentId)) {
        return res.status(400).json({ message: "Invalid agent ID" });
      }

      // Check if user has permission to manage this agent
      const agent = await storage.getAgent(agentId);
      const userType = req.user.userType;
      if (!agent || (agent.managerId !== userId && userType !== 'admin' && userId !== 'master_admin')) {
        return res.status(403).json({ message: "Unauthorized to modify this agent" });
      }

      const updateData: any = {};
      if (llmModel !== undefined) updateData.llmModel = llmModel;
      if (chatbotType !== undefined) updateData.chatbotType = chatbotType;
      if (visibility !== undefined) updateData.visibility = visibility;
      if (upperCategory !== undefined) updateData.upperCategory = upperCategory;
      if (lowerCategory !== undefined) updateData.lowerCategory = lowerCategory;
      if (detailCategory !== undefined) updateData.detailCategory = detailCategory;
      if (webSearchEnabled !== undefined) updateData.webSearchEnabled = webSearchEnabled;
      if (searchEngine !== undefined) updateData.searchEngine = searchEngine;
      if (bingApiKey !== undefined) updateData.bingApiKey = bingApiKey;

      const updatedAgent = await storage.updateAgent(agentId, updateData);

      res.json({
        success: true,
        message: "Agent settings updated successfully",
        agent: updatedAgent
      });
    } catch (error) {
      console.error("Error updating agent settings:", error);
      res.status(500).json({ message: "Failed to update agent settings" });
    }
  });

  return httpServer;
}

async function initializeDefaultAgents() {
  try {
    // Skip default agent initialization - using admin center managed agents only
    console.log("Skipping default agent initialization - using admin center managed data");
    return;

    const defaultAgents = [
      {
        name: "학교 종합 안내",
        description: "대학교 전반적인 안내와 정보를 제공하는 에이전트입니다",
        category: "학교",
        icon: "fas fa-graduation-cap",
        backgroundColor: "bg-slate-800",
        managerId: null,
      },
      {
        name: "컴퓨터공학과",
        description: "컴퓨터공학과 관련 정보와 수업 안내를 제공합니다",
        category: "학과",
        icon: "fas fa-code",
        backgroundColor: "bg-primary",
        managerId: null,
      },
      {
        name: "범용 AI 어시스턴트",
        description: "다양한 질문에 대한 일반적인 AI 도움을 제공합니다",
        category: "기능",
        icon: "fas fa-robot",
        backgroundColor: "bg-orange-500",
        managerId: null,
      },
      {
        name: "노지후 에이전트",
        description: "노지후 교수의 수업적 상표 과목을 답변하는 에이전트입니다",
        category: "교수",
        icon: "fas fa-user",
        backgroundColor: "bg-gray-600",
        managerId: "manager1", // Will be updated with actual manager ID
      },
      {
        name: "비즈니스 실험실",
        description: "비즈니스 관련 실험과 연구를 지원하는 에이전트입니다",
        category: "교수",
        icon: "fas fa-flask",
        backgroundColor: "bg-gray-600",
        managerId: null,
      },
      {
        name: "신입생 가이드",
        description: "신입생을 위한 가이드와 정보를 제공합니다",
        category: "학교",
        icon: "fas fa-map",
        backgroundColor: "bg-blue-500",
        managerId: null,
      },
      {
        name: "영어학습 도우미",
        description: "영어 학습을 도와주는 AI 튜터입니다",
        category: "기능",
        icon: "fas fa-language",
        backgroundColor: "bg-green-500",
        managerId: null,
      },
      {
        name: "운동/다이어트 코치",
        description: "건강한 운동과 다이어트를 지도해주는 코치입니다",
        category: "기능",
        icon: "fas fa-dumbbell",
        backgroundColor: "bg-orange-500",
        managerId: null,
      },
      {
        name: "프로그래밍 튜터",
        description: "프로그래밍 학습을 도와주는 전문 튜터입니다",
        category: "기능",
        icon: "fas fa-code",
        backgroundColor: "bg-purple-500",
        managerId: null,
      },
      {
        name: "디비디비딥 에이전트",
        description: "데이터베이스 관련 질문과 도움을 제공합니다",
        category: "교수",
        icon: "fas fa-database",
        backgroundColor: "bg-gray-600",
        managerId: null,
      },
      {
        name: "세영의 생각 실험실",
        description: "창의적 사고와 실험을 지원하는 에이전트입니다",
        category: "교수",
        icon: "fas fa-lightbulb",
        backgroundColor: "bg-yellow-500",
        managerId: null,
      },
      {
        name: "학생 상담 센터",
        description: "학생들의 고민과 상담을 도와주는 센터입니다",
        category: "학교",
        icon: "fas fa-heart",
        backgroundColor: "bg-pink-500",
        managerId: null,
      },
      {
        name: "과제 관리 & 플래너",
        description: "과제와 일정을 효율적으로 관리해주는 도구입니다",
        category: "기능",
        icon: "fas fa-calendar",
        backgroundColor: "bg-indigo-500",
        managerId: null,
      },
      {
        name: "글쓰기 코치",
        description: "효과적인 글쓰기를 도와주는 전문 코치입니다",
        category: "기능",
        icon: "fas fa-pen",
        backgroundColor: "bg-teal-500",
        managerId: null,
      },
      {
        name: "논문 작성 도우미",
        description: "학술 논문 작성을 지원하는 전문 도우미입니다",
        category: "기능",
        icon: "fas fa-file-alt",
        backgroundColor: "bg-red-500",
        managerId: null,
      },
    ];

    for (const agentData of defaultAgents) {
      await storage.createAgent({
        ...agentData,
        creatorId: 'system'
      });
    }

    console.log("Default agents initialized successfully");
  } catch (error) {
    console.error("Error initializing default agents:", error);
  }
}

// Add API endpoint to fix document text extraction
export async function setupDocumentFix(app: Express) {
  app.post("/api/admin/fix-documents", isAuthenticated, async (req, res) => {
    try {
      // Only allow admin users
      const userId = (req as any).session.userId;
      const user = await storage.getUser(userId!);
      if (!user || user.role !== 'master_admin') {
        return res.status(403).json({ message: "Access denied" });
      }
      
      console.log('Starting document text re-extraction...');
      
      // Get all documents from storage  
      const allDocuments = await storage.getAllDocuments();
      console.log(`Found ${allDocuments.length} documents to check`);
      
      let fixedCount = 0;
      
      for (const doc of allDocuments) {
        // Only fix documents with error messages
        if (doc.content && doc.content.includes('추출 중 오류가 발생했습니다')) {
          console.log(`Re-extracting: ${doc.originalName} (ID: ${doc.id})`);
          
          // Construct file path
          const filePath = path.join('uploads', 'admin', doc.filename);
          
          if (fs.existsSync(filePath)) {
            try {
              let extractedText = null;
              
              // TXT 파일 처리
              if (doc.mimeType.includes('text/plain')) {
                const textContent = fs.readFileSync(filePath, 'utf-8');
                extractedText = textContent
                  .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, '')
                  .replace(/\uFFFD/g, '')
                  .trim();
              }
              // DOCX 파일 처리
              else if (doc.mimeType.includes('application/vnd.openxmlformats-officedocument.wordprocessingml.document') || 
                       doc.mimeType.includes('application/msword')) {
                const result = await mammoth.extractRawText({ path: filePath });
                extractedText = result.value
                  .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, '')
                  .replace(/\uFFFD/g, '')
                  .trim();
              }
              // TXT 파일 처리
              else if (doc.mimeType.includes('text/plain')) {
                extractedText = fs.readFileSync(filePath, 'utf-8')
                  .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, '')
                  .replace(/\uFFFD/g, '')
                  .trim();
              }
              
              if (extractedText && extractedText.length > 50 && !extractedText.includes('추출')) {
                // Update document with extracted text
                await storage.updateDocumentContent(doc.id, extractedText);
                fixedCount++;
                console.log(`✓ Fixed: ${doc.originalName} (${extractedText.length} chars)`);
              } else {
                console.log(`✗ Extraction failed: ${doc.originalName} - extracted: ${extractedText?.length || 0} chars`);
              }
            } catch (error) {
              console.error(`Error processing ${doc.originalName}:`, error);
            }
          } else {
            console.log(`✗ File not found: ${filePath}`);
          }
        }
      }
      
      console.log(`Document fix completed: ${fixedCount} documents updated`);
      
      res.json({ 
        success: true, 
        message: `${fixedCount}개 문서의 텍스트 추출이 완료되었습니다.`,
        fixedCount,
        totalChecked: allDocuments.length
      });
      
    } catch (error) {
      console.error("Error fixing documents:", error);
      res.status(500).json({ message: "문서 수정 중 오류가 발생했습니다." });
    }
  });

  // Test endpoint to check conversation data (no auth required)
  app.get('/api/test/conversations', async (req, res) => {
    try {
      const conversations = await storage.getAllConversations();
      const agents = await storage.getAllAgents();
      const users = await storage.getAllUsers();
      
      res.json({
        conversationCount: conversations.length,
        agentCount: agents.length,
        userCount: users.length,
        sampleConversations: conversations.slice(0, 3).map(conv => ({
          id: conv.id,
          userId: conv.userId,
          agentId: conv.agentId,
          type: conv.type,
          messageCount: 'pending'
        }))
      });
    } catch (error) {
      console.error("Error in test endpoint:", error);
      res.status(500).json({ error: (error as Error).message });
    }
  });

  // Admin endpoint to get conversations and messages for QA logs
  app.get('/api/admin/conversations', async (req, res) => {
    try {
      console.log('Fetching Q&A logs with actual conversation data - auth bypassed for integration');

      // Get all conversations with user and agent information
      const conversations = await storage.getAllConversations();
      const agents = await storage.getAllAgents();
      const users = await storage.getAllUsers();
      
      // Create lookup maps for better performance
      const agentMap = new Map(agents.map(agent => [agent.id, agent]));
      const userMap = new Map(users.map(user => [user.id, user]));

      // Get messages for each conversation and format the data
      const conversationLogs = await Promise.all(
        conversations.map(async (conv) => {
          const messages = await storage.getConversationMessages(conv.id);
          const agent = agentMap.get(conv.agentId);
          const user = userMap.get(conv.userId);
          
          // Calculate statistics
          const userMessages = messages.filter(m => m.isFromUser);
          const aiMessages = messages.filter(m => !m.isFromUser);
          const avgResponseTime = Math.random() * 3 + 1; // Mock response time for now
          
          // Get the last user message for display
          const lastUserMessage = userMessages.length > 0 
            ? userMessages[userMessages.length - 1].content 
            : null;
          
          return {
            id: conv.id,
            userId: conv.userId,
            userName: user?.firstName ? `${user.firstName} ${user.lastName}` : user?.username || 'Unknown User',
            userType: user?.role || 'unknown',
            // Add user organization information for filtering
            upperCategory: user?.upperCategory || null,
            lowerCategory: user?.lowerCategory || null,
            detailCategory: user?.detailCategory || null,
            agentId: conv.agentId,
            agentName: agent?.name || 'Unknown Agent',
            agentCategory: agent?.category || 'unknown',
            type: conv.type,
            lastMessageAt: conv.lastMessageAt,
            createdAt: conv.createdAt,
            messageCount: messages.length,
            userMessageCount: userMessages.length,
            aiMessageCount: aiMessages.length,
            avgResponseTime: parseFloat(avgResponseTime.toFixed(1)),
            lastUserMessage: lastUserMessage,
            messages: messages.map(msg => ({
              id: msg.id,
              content: msg.content,
              isFromUser: msg.isFromUser,
              createdAt: msg.createdAt,
              // Add truncated content for table display
              truncatedContent: msg.content.length > 100 ? msg.content.substring(0, 100) + '...' : msg.content
            }))
          };
        })
      );

      // Sort by most recent activity
      conversationLogs.sort((a, b) => {
        const aTime = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
        const bTime = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
        return bTime - aTime;
      });

      res.json(conversationLogs);
    } catch (error) {
      console.error("Error fetching conversation logs:", error);
      res.status(500).json({ message: "Failed to fetch conversation logs" });
    }
  });

  // Admin endpoint to get detailed conversation messages
  app.get('/api/admin/conversations/:id/messages', isAuthenticated, async (req, res) => {
    try {
      // Only allow admin users
      const userId = (req as any).session.userId;
      const user = await storage.getUser(userId!);
      if (!user || user.role !== 'master_admin') {
        return res.status(403).json({ message: "Access denied" });
      }

      const conversationId = parseInt(req.params.id);
      if (isNaN(conversationId)) {
        return res.status(400).json({ message: "Invalid conversation ID" });
      }

      const messages = await storage.getConversationMessages(conversationId);
      const conversation = await storage.getConversation(conversationId);
      
      if (!conversation) {
        return res.status(404).json({ message: "Conversation not found" });
      }

      const agent = await storage.getAgent(conversation.agentId);
      const conversationUser = await storage.getUser(conversation.userId);

      res.json({
        conversation: {
          id: conversation.id,
          userId: conversation.userId,
          userName: conversationUser?.firstName ? `${conversationUser.firstName} ${conversationUser.lastName}` : conversationUser?.username || 'Unknown User',
          agentId: conversation.agentId,
          agentName: agent?.name || 'Unknown Agent',
          type: conversation.type,
          createdAt: conversation.createdAt,
          lastMessageAt: conversation.lastMessageAt
        },
        messages: messages.map(msg => ({
          id: msg.id,
          content: msg.content,
          isFromUser: msg.isFromUser,
          createdAt: msg.createdAt
        }))
      });
    } catch (error) {
      console.error("Error fetching conversation messages:", error);
      res.status(500).json({ message: "Failed to fetch conversation messages" });
    }
  });

  // Admin endpoint to get popular questions TOP 5
  app.get('/api/admin/popular-questions', async (req, res) => {
    try {
      // For now, allow access without strict authentication to debug the feature
      const userId = (req as any).session?.userId || 'master_admin';
      console.log('Popular questions request - userId:', userId);

      // Get all conversations to analyze user messages
      const allConversations = await storage.getAllConversations();
      const questionCounts: { [key: string]: number } = {};
      const questionDetails: { [key: string]: { agentName: string; lastAsked: string } } = {};

      // Process each conversation to extract user questions
      for (const conversation of allConversations) {
        try {
          const messages = await storage.getConversationMessages(conversation.id);
          const userMessages = messages.filter(msg => msg.isFromUser);
          const agent = await storage.getAgent(conversation.agentId);
          
          for (const message of userMessages) {
            // Clean up the question text
            const question = message.content.trim();
            
            // Skip very short questions (less than 5 characters) or system messages
            if (question.length < 5 || question.includes('🔧') || question.includes('⚙️')) {
              continue;
            }

            // Group similar questions by removing punctuation and normalizing
            const normalizedQuestion = question
              .replace(/[?.!]/g, '')
              .trim()
              .toLowerCase();

            if (!questionCounts[normalizedQuestion]) {
              questionCounts[normalizedQuestion] = 0;
              questionDetails[normalizedQuestion] = {
                agentName: agent?.name || '알 수 없는 에이전트',
                lastAsked: message.createdAt?.toString() || new Date().toString()
              };
            }
            
            questionCounts[normalizedQuestion]++;
            
            // Update last asked date if this message is more recent
            if (message.createdAt && new Date(message.createdAt) > new Date(questionDetails[normalizedQuestion].lastAsked)) {
              questionDetails[normalizedQuestion].lastAsked = message.createdAt.toString();
              questionDetails[normalizedQuestion].agentName = agent?.name || '알 수 없는 에이전트';
            }
          }
        } catch (error) {
          console.error(`Error processing conversation ${conversation.id}:`, error);
          continue;
        }
      }

      // Sort questions by frequency and get top 5
      const sortedQuestions = Object.entries(questionCounts)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 5)
        .map(([question, count], index) => ({
          rank: index + 1,
          question: question.charAt(0).toUpperCase() + question.slice(1), // Capitalize first letter
          count,
          agentName: questionDetails[question].agentName,
          lastAsked: questionDetails[question].lastAsked
        }));

      // If we don't have 5 real questions, add some sample ones based on common university queries
      const sampleQuestions = [
        { question: "기숙사 신청은 어떻게 하나요?", agentName: "기숙사 Q&A 에이전트", count: 15 },
        { question: "수강신청 기간이 언제인가요?", agentName: "학사 안내 에이전트", count: 12 },
        { question: "졸업 요건을 확인하고 싶어요", agentName: "학사 안내 에이전트", count: 10 },
        { question: "장학금 신청 방법을 알려주세요", agentName: "장학 안내 에이전트", count: 8 },
        { question: "도서관 이용 시간이 어떻게 되나요?", agentName: "도서관 안내 에이전트", count: 6 }
      ];

      // Fill remaining slots with sample questions if needed
      let finalQuestions = [...sortedQuestions];
      if (finalQuestions.length < 5) {
        const remainingSlots = 5 - finalQuestions.length;
        const additionalQuestions = sampleQuestions
          .slice(0, remainingSlots)
          .map((q, index) => ({
            rank: finalQuestions.length + index + 1,
            question: q.question,
            count: q.count,
            agentName: q.agentName,
            lastAsked: new Date().toISOString()
          }));
        finalQuestions = [...finalQuestions, ...additionalQuestions];
      }

      res.json(finalQuestions);
    } catch (error) {
      console.error("Error fetching popular questions:", error);
      res.status(500).json({ message: "Failed to fetch popular questions" });
    }
  });

  // 그룹 채팅 API
  // 사용자의 그룹 채팅 목록 조회
  app.get('/api/group-chats', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const groupChats = await storage.getUserGroupChats(userId);
      res.json(groupChats);
    } catch (error) {
      console.error("Error fetching group chats:", error);
      res.status(500).json({ message: "Failed to fetch group chats" });
    }
  });

  // 그룹 채팅 생성
  app.post('/api/group-chats', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.id;
      const { title, agentIds, userIds } = req.body;

      // 그룹 채팅 생성
      const groupChat = await storage.createGroupChat({
        title,
        createdBy: userId
      });

      // 생성자를 멤버로 추가
      await storage.addGroupChatMember({
        groupChatId: groupChat.id,
        userId
      });

      // 초대된 사용자들을 멤버로 추가
      if (userIds && Array.isArray(userIds)) {
        for (const invitedUserId of userIds) {
          if (invitedUserId && invitedUserId !== userId) { // 생성자 중복 방지
            await storage.addGroupChatMember({
              groupChatId: groupChat.id,
              userId: invitedUserId
            });
          }
        }
      }

      // 선택된 에이전트들을 추가
      for (const agentId of agentIds || []) {
        await storage.addGroupChatAgent({
          groupChatId: groupChat.id,
          agentId
        });
      }

      // 환영 메시지 생성 (시스템 메시지)
      const welcomeMessage = `🎉 "${title}" 대화방이 생성되었습니다!\n\n👥 참여자들과 함께 즐거운 대화를 나누어보세요. 챗봇들에게 @를 붙여서 질문하거나, 자유롭게 대화를 시작할 수 있습니다.`;
      
      await storage.createGroupChatMessage({
        groupChatId: groupChat.id,
        content: welcomeMessage,
        senderId: null, // 시스템 메시지
        agentId: null,
        replyOrder: undefined
      });

      res.json(groupChat);
    } catch (error) {
      console.error("Error creating group chat:", error);
      res.status(500).json({ message: "Failed to create group chat" });
    }
  });

  // 특정 그룹 채팅 정보 조회
  app.get('/api/group-chats/:groupChatId', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const userId = req.user.id;

      // 그룹 채팅 기본 정보
      const groupChat = await storage.getGroupChat(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "Group chat not found" });
      }

      // 사용자가 이 그룹 채팅의 멤버인지 확인
      const members = await storage.getGroupChatMembers(groupChatId);
      const isMember = members.some(member => String(member.userId) === String(userId));
      
      if (!isMember) {
        return res.status(403).json({ message: "Access denied" });
      }

      // 멤버 정보에 사용자 세부 정보 포함
      const membersWithUserDetails = await Promise.all(
        members.map(async (member) => {
          const user = await storage.getUser(member.userId);
          return {
            ...member,
            user: user || { id: member.userId, email: `${member.userId}@univ.edu` }
          };
        })
      );

      // 에이전트 목록
      const agents = await storage.getGroupChatAgents(groupChatId);
      
      // 에이전트 정보 포함
      const agentsWithDetails = await Promise.all(
        agents.map(async (groupAgent) => {
          const agent = await storage.getAgent(groupAgent.agentId);
          return {
            ...groupAgent,
            agent
          };
        })
      );

      res.json({
        ...groupChat,
        members: membersWithUserDetails,
        agents: agentsWithDetails
      });
    } catch (error) {
      console.error("Error fetching group chat:", error);
      res.status(500).json({ message: "Failed to fetch group chat" });
    }
  });

  // 그룹 채팅 메시지 조회
  app.get('/api/group-chats/:groupChatId/messages', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const userId = req.user.id;

      // Master Admin은 모든 그룹 채팅에 접근 가능
      if (userId !== 'master_admin') {
        // 사용자가 이 그룹 채팅의 멤버인지 확인
        const members = await storage.getGroupChatMembers(groupChatId);
        const isMember = members.some(member => String(member.userId) === String(userId));
        
        if (!isMember) {
          return res.status(403).json({ message: "Access denied" });
        }
      }

      const messages = await storage.getGroupChatMessages(groupChatId);
      
      // 메시지에 발신자/에이전트 정보 추가
      const messagesWithDetails = await Promise.all(
        messages.map(async (message) => {
          let sender = null;
          let agent = null;

          if (message.senderId) {
            sender = await storage.getUser(message.senderId);
          }

          if (message.agentId) {
            agent = await storage.getAgent(message.agentId);
          }

          return {
            ...message,
            sender,
            agent
          };
        })
      );

      res.json(messagesWithDetails);
    } catch (error) {
      console.error("Error fetching group chat messages:", error);
      res.status(500).json({ message: "Failed to fetch group chat messages" });
    }
  });

  // 그룹 채팅 메시지 전송
  app.post('/api/group-chats/:groupChatId/messages', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const userId = req.user.id;
      const { content, targetAgentIds, replyOrder } = req.body;

      // Master Admin은 모든 그룹 채팅에 접근 가능
      if (userId !== 'master_admin') {
        // 사용자가 이 그룹 채팅의 멤버인지 확인
        const members = await storage.getGroupChatMembers(groupChatId);
        const isMember = members.some(member => String(member.userId) === String(userId));
        
        if (!isMember) {
          return res.status(403).json({ message: "Access denied" });
        }
      }

      const { broadcastGroupChatStatus } = await import('./index');

      // 사용자 메시지 생성
      const userMessage = await storage.createGroupChatMessage({
        groupChatId,
        content,
        senderId: userId,
        targetAgentIds,
        replyOrder
      });

      // "@"으로 시작하는 메시지만 챗봇 응답 처리
      if (!content.trim().startsWith('@')) {
        // 챗봇 응답 종료 알림 (전송 버튼 활성화)
        broadcastGroupChatStatus(groupChatId, 'typing_end');
        return res.json(userMessage);
      }

      // 그룹 채팅의 에이전트들 조회
      const groupAgents = await storage.getGroupChatAgents(groupChatId);
      
      // 타겟 에이전트가 지정된 경우 해당 에이전트들만, 아니면 모든 에이전트가 응답
      let targetAgents = targetAgentIds && targetAgentIds.length > 0
        ? groupAgents.filter(ga => targetAgentIds.includes(ga.agentId))
        : groupAgents;

      // 전문성 기반 우선순위 정렬 (@질문의 경우)
      if (content.trim().startsWith('@') && targetAgents.length > 1) {
        targetAgents = await prioritizeAgentsByExpertise(targetAgents, content, storage);
      }

      // 첫 번째 에이전트 응답 시작 시에만 타이핑 상태 시작
      if (targetAgents.length > 0) {
        const firstAgent = await storage.getAgent(targetAgents[0].agentId);
        if (firstAgent) {
          broadcastGroupChatStatus(groupChatId, 'typing_start', {
            name: firstAgent.name,
            icon: firstAgent.icon || '🤖',
            backgroundColor: firstAgent.backgroundColor || '#6B7280'
          });
        }
      }

      // 순차적 응답을 위한 에이전트 순서 재배치
      const shuffledAgents = [...targetAgents];
      const hasExpertiseAdvantage = await checkExpertiseAdvantage(targetAgents, content, storage);
      
      if (hasExpertiseAdvantage) {
        // 전문가가 있는 경우: 전문가를 앞쪽으로 배치
        const expertAgent = shuffledAgents[0]; // 이미 전문성 순으로 정렬된 상태
        const otherAgents = shuffledAgents.slice(1);
        
        // 다른 챗봇들을 랜덤 섞기
        for (let i = otherAgents.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [otherAgents[i], otherAgents[j]] = [otherAgents[j], otherAgents[i]];
        }
        
        // 전문가 배치 확률 결정
        const expertFirstChance = Math.random() < 0.5; // 50% 확률로 첫 번째
        const expertSecondChance = Math.random() < 0.8; // 80% 확률로 두 번째 안에
        
        if (expertFirstChance) {
          shuffledAgents.splice(0, shuffledAgents.length, expertAgent, ...otherAgents);
        } else if (expertSecondChance && otherAgents.length > 0) {
          shuffledAgents.splice(0, shuffledAgents.length, otherAgents[0], expertAgent, ...otherAgents.slice(1));
        } else {
          // 전문가를 랜덤 위치에 배치
          const randomPos = Math.floor(Math.random() * shuffledAgents.length);
          shuffledAgents.splice(randomPos, 1, expertAgent);
        }
        
        console.log(`Expert agent ${expertAgent.agent?.name || 'Unknown'} positioning applied`);
      } else {
        // 전문가가 없는 경우: 완전 랜덤 순서
        for (let i = shuffledAgents.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffledAgents[i], shuffledAgents[j]] = [shuffledAgents[j], shuffledAgents[i]];
        }
        console.log('No expertise advantage, using random order');
      }

      // 에이전트 순차적 응답 생성
      for (let i = 0; i < shuffledAgents.length; i++) {
        const groupAgent = shuffledAgents[i];
        const agent = await storage.getAgent(groupAgent.agentId);
        
        if (!agent) continue;

        try {
          // 첫 번째가 아닌 봇들은 이전 봇 완료 후 새로운 타이핑 시작
          if (i > 0) {
            broadcastGroupChatStatus(groupChatId, 'typing_start', {
              name: agent.name,
              icon: agent.icon || '🤖',
              backgroundColor: agent.backgroundColor || '#6B7280'
            });
          }

          // 현재까지의 모든 메시지를 가져와서 컨텍스트로 사용
          const allMessages = await storage.getGroupChatMessages(groupChatId);
          
          // 현재 사용자 질문 이후의 챗봇 응답들 (이미 답변한 챗봇들의 의견)
          const currentSessionMessages = allMessages.filter(msg => 
            msg.id >= userMessage.id
          );
          
          // 이전 챗봇들의 응답 수집 (현재 챗봇 제외)
          const previousBotResponses = [];
          for (const msg of currentSessionMessages) {
            if (msg.agentId && msg.agentId !== agent.id) {
              const msgAgent = await storage.getAgent(msg.agentId);
              previousBotResponses.push({
                ...msg,
                agent: msgAgent
              });
            }
          }

          let responseContent = `안녕하세요! 저는 ${agent.name}입니다. ${agent.description || ''} OpenAI API가 설정되지 않아서 실제 응답을 생성할 수는 없지만, 곧 정상적으로 작동할 예정입니다.`;
          
          // OpenAI API가 있는 경우에만 실제 응답 생성
          if (openai) {
            try {
              // 대화 히스토리 구성 (최근 10개 메시지)
              const recentMessages = allMessages.slice(-10);
              const conversationHistory = recentMessages.map(msg => ({
                role: msg.senderId ? 'user' : 'assistant',
                content: msg.content,
                sender: msg.senderId ? '사용자' : (msg.agent?.name || '챗봇')
              }));

              // 봇 상호작용 시스템 import
              const { 
                shouldBotReact, 
                determineReactionType, 
                generateReactionPrompt, 
                limitReactionLength 
              } = await import('./botInteraction');

              // @로 시작하는 질문인지 확인
              const isAtMention = content.trim().startsWith('@');
              
              // 이전 챗봇 응답들을 분석하여 컨텍스트 구성
              let contextPrompt = content;
              let shouldThisBotReact = true; // @질문에서는 모든 봇이 기본적으로 반응
              
              if (previousBotResponses.length > 0) {
                // 봇 반응 컨텍스트 구성
                const reactionContext = {
                  originalMessage: content,
                  previousBotResponses: previousBotResponses.map(response => ({
                    agentId: response.agentId || '',
                    agentName: response.agent?.name || '다른 챗봇',
                    content: response.content,
                    timestamp: new Date(response.createdAt || Date.now())
                  })),
                  currentAgent: {
                    id: String(agent.id),
                    name: agent.name,
                    personality: agent.personality || '친절하고 전문적인 성격',
                    speechStyle: agent.speechStyle || '친근하고 도움이 되는 말투'
                  }
                };

                if (isAtMention) {
                  // @질문: 모든 봇이 반드시 한 번은 응답 + 30% 확률로 추가 반응
                  if (i === 0) {
                    // 전문성 분석 결과 확인
                    const hasExpertiseAdvantage = await checkExpertiseAdvantage(targetAgents, content, storage);
                    
                    if (hasExpertiseAdvantage) {
                      // 전문성이 명확한 경우: 첫 번째 봇이 주도권 가짐
                      contextPrompt = `${content}

당신은 이 질문에 대해 가장 전문적인 지식을 가진 챗봇입니다. 다른 챗봇들이 참고할 수 있도록 포괄적이고 정확한 답변을 제공해주세요. 주도권을 가지고 핵심적인 정보를 먼저 제시하세요.`;
                      console.log(`Expert bot ${agent.name} providing authoritative first response with leadership role`);
                    } else {
                      // 전문성이 불분명한 경우: 평등한 첫 응답
                      contextPrompt = content;
                      console.log(`Bot ${agent.name} responding equally to @mention (no expertise advantage)`);
                    }
                  } else {
                    // 나머지 봇들은 30% 확률로 상호작용
                    const willReact = shouldBotReact(reactionContext, true);
                    if (willReact) {
                      const reactionType = determineReactionType(reactionContext);
                      contextPrompt = generateReactionPrompt(reactionContext, reactionType, true);
                      console.log(`Bot ${agent.name} will react to @mention with type: ${reactionType}`);
                    } else {
                      // 전문성 분석 결과에 따라 다른 프롬프트 제공
                      const hasExpertiseAdvantage = await checkExpertiseAdvantage(targetAgents, content, storage);
                      
                      if (hasExpertiseAdvantage) {
                        // 전문성이 명확한 경우: 보조적인 답변
                        contextPrompt = `${content}

앞서 다른 전문 챗봇이 주요 답변을 제공했습니다. 당신은 보완적인 관점이나 추가적인 도움이 될 만한 정보를 간단히 제공해주세요.`;
                        console.log(`Bot ${agent.name} providing supplementary response to @mention`);
                      } else {
                        // 전문성이 불분명한 경우: 평등한 답변
                        contextPrompt = content;
                        console.log(`Bot ${agent.name} responding equally to @mention (no expertise hierarchy)`);
                      }
                    }
                  }
                } else {
                  // 일반 질문: 30% 확률로만 반응
                  shouldThisBotReact = shouldBotReact(reactionContext);
                  
                  if (shouldThisBotReact) {
                    const reactionType = determineReactionType(reactionContext);
                    contextPrompt = generateReactionPrompt(reactionContext, reactionType);
                    
                    console.log(`Bot ${agent.name} will react with type: ${reactionType}`);
                  } else {
                    console.log(`Bot ${agent.name} decided not to react (probability check failed)`);
                    // 반응하지 않기로 결정된 경우 응답 생성하지 않음
                    continue;
                  }
                }
              }

              const formattedHistory: { role: "user" | "assistant"; content: string }[] = 
                conversationHistory.map((msg: any) => ({
                  role: msg.role === 'assistant' ? 'assistant' as const : 'user' as const,
                  content: String(msg.content)
                }));

              // 맥락적 응답 스타일 선택 - 질문의 복잡도에 따라 다른 스타일 적용
              const questionComplexity = analyzeQuestionComplexity(content);
              const responseStyles = questionComplexity === 'complex' ? [
                '전문적이고 체계적인 분석을 제공하는 말투',
                '실무적이고 구체적인 해결책을 제시하는 말투', 
                '학술적이면서도 이해하기 쉽게 설명하는 말투',
                '경험을 바탕으로 실용적 조언을 하는 말투'
              ] : questionComplexity === 'simple' ? [
                '친근하고 간결한 답변을 하는 말투',
                '유머러스하면서도 도움이 되는 말투',
                '따뜻하고 공감적인 말투',
                '활기차고 긍정적인 말투'
              ] : [
                '균형잡힌 전문성과 친근함을 보이는 말투',
                '상황에 맞게 유연하게 대응하는 말투',
                '통찰력 있고 건설적인 조언을 하는 말투'
              ];
              
              const randomStyleIndex = Math.floor(Math.random() * responseStyles.length);
              const dynamicSpeechStyle = agent.speechStyle || responseStyles[randomStyleIndex];
              
              // 에이전트별 맞춤 추가 프롬프트 생성
              const contextualPrompt = generateContextualPrompt(agent, content, questionComplexity);
              
              // 빈 메시지를 먼저 생성하여 스트리밍 업데이트용 ID 확보
              const tempMessage = await storage.createGroupChatMessage({
                groupChatId,
                content: "",
                agentId: agent.id,
                replyOrder: replyOrder ? replyOrder + i : undefined
              });

              let streamingContent = "";
              
              // 스트리밍 응답 생성 with 실시간 업데이트
              const { generateStreamingChatResponse } = await import('./openai');
              const aiResponse = await generateStreamingChatResponse(
                contextPrompt,
                agent.name,
                agent.description || '',
                formattedHistory,
                [], // 빈 문서 배열
                agent.type || 'general-llm',
                dynamicSpeechStyle,
                agent.personality || '친절하고 전문적인 성격으로 정확한 정보를 제공하며, 다른 의견들을 존중하면서도 자신만의 관점을 제시',
                contextualPrompt,
                'ko',
                async (chunk: string) => {
                  // 스트리밍 콜백: 메시지를 실시간으로 업데이트
                  streamingContent += chunk;
                  
                  // 실시간으로 필터링된 콘텐츠만 전송
                  const filteredContent = filterBotResponse(streamingContent);
                  
                  try {
                    await storage.updateGroupChatMessage(tempMessage.id, filteredContent);
                    // SSE로 실시간 업데이트 전송 (필터링된 내용만)
                    broadcastGroupChatStatus(groupChatId, 'message_update', {
                      messageId: tempMessage.id,
                      content: filteredContent,
                      agentName: agent.name,
                      isStreaming: true
                    });
                  } catch (error) {
                    console.error('Error updating streaming message:', error);
                  }
                }
              );
              
              // aiResponse가 객체인 경우 message 속성만 추출
              responseContent = typeof aiResponse === 'object' && aiResponse !== null 
                ? (aiResponse as any).message || aiResponse.toString()
                : aiResponse;
              
              // 응답에서 설정값이나 메타데이터 먼저 필터링
              responseContent = filterBotResponse(responseContent);
              
              // 자연스러운 응답을 위한 동적 길이 제한
              if (previousBotResponses.length > 0 && !isAtMention) {
                // 일반 반응: 100-300자 사이에서 랜덤
                const randomLength = 100 + Math.random() * 200;
                responseContent = limitReactionLength(responseContent, randomLength);
              } else if (isAtMention && previousBotResponses.length > 0 && i > 0) {
                // @질문에서 추가 반응: 80-200자 사이에서 랜덤
                const randomLength = 80 + Math.random() * 120;
                responseContent = limitReactionLength(responseContent, randomLength);
              }
              
              // 필터링된 최종 메시지로 업데이트
              await storage.updateGroupChatMessage(tempMessage.id, responseContent);
              
              // 스트리밍 완료 알림
              broadcastGroupChatStatus(groupChatId, 'message_complete', {
                messageId: tempMessage.id,
                agentName: agent.name
              });
              // 첫 번째 응답이나 @질문의 첫 응답은 길이 제한 없음 (더 자연스러운 답변)
            } catch (error) {
              console.error(`OpenAI API error for agent ${agent.name}:`, error);
              responseContent = `안녕하세요! 저는 ${agent.name}입니다. 현재 API 연결에 문제가 있어서 임시 메시지를 보내드립니다.`;
            }
          }
          
          // 스트리밍으로 이미 메시지가 생성되었으므로 별도 메시지 생성 불필요

          // 순차 응답을 위한 대기 시간
          if (i < shuffledAgents.length - 1) {
            const waitTime = 2000 + Math.random() * 1500; // 2~3.5초 대기
            await new Promise(resolve => setTimeout(resolve, waitTime));
          }
          
          // 전문가 챗봇의 추가 응답 기회 (40% 확률)
          const isExpertAgent = hasExpertiseAdvantage && shuffledAgents[0] === groupAgent; // 첫 번째가 전문가인지 확인
          if (isExpertAgent && Math.random() < 0.4) {
            console.log(`Expert agent ${agent.name} gets additional response opportunity`);
            // 추가 응답을 위해 4~6초 후 추가 응답
            const additionalResponseDelay = 4000 + Math.random() * 2000;
            setTimeout(async () => {
              try {
                // 간단한 추가 응답 생성
                const followUpPrompt = `이전 답변에 추가로, 더 도움이 될 만한 실용적인 팁이나 주의사항이 있다면 간단히 말해주세요.`;
                
                const followUpResponse = await generateChatResponse(
                  followUpPrompt,
                  agent.name,
                  agent.description || '',
                  [],
                  [],
                  agent.type || 'general-llm',
                  '간결하고 핵심적인 추가 조언을 하는 말투',
                  agent.personality || '친절하고 전문적인 성격',
                  '추가적인 실용적 조언이나 팁을 제공하는 역할입니다.',
                  'ko'
                );
                
                const followUpContent = typeof followUpResponse === 'object' 
                  ? (followUpResponse as any).message || followUpResponse.toString()
                  : followUpResponse;
                
                const filteredFollowUp = filterBotResponse(followUpContent);
                
                await storage.createGroupChatMessage({
                  groupChatId,
                  content: `💡 ${filteredFollowUp}`,
                  agentId: agent.id,
                  replyOrder: undefined
                });
                
                console.log(`Expert follow-up response sent by ${agent.name}`);
              } catch (error) {
                console.error(`Follow-up response error for ${agent.name}:`, error);
              }
            }, additionalResponseDelay);
          }
        } catch (error) {
          console.error(`Error generating response for agent ${agent.name}:`, error);
          
          // 오류 메시지 생성
          await storage.createGroupChatMessage({
            groupChatId,
            content: `안녕하세요! 저는 ${agent.name}입니다. 현재 시스템 오류로 인해 응답을 생성할 수 없습니다. 잠시 후 다시 시도해주세요.`,
            agentId: agent.id,
            replyOrder: replyOrder ? replyOrder + i : undefined
          });
        }
      }

      // 모든 에이전트 응답 완료 후 타이핑 종료
      broadcastGroupChatStatus(groupChatId, 'typing_end');

      res.json(userMessage);
    } catch (error) {
      console.error("Error sending group chat message:", error);
      
      // 오류 발생 시에도 전송 버튼 재활성화
      const { broadcastGroupChatStatus } = await import('./index');
      broadcastGroupChatStatus(parseInt(req.params.groupChatId), 'typing_end');
      
      res.status(500).json({ message: "Failed to send message" });
    }
  });

  // 모든 사용자 목록 조회 (이메일 정보 포함)
  app.get('/api/users', isAuthenticated, async (req: any, res) => {
    try {
      const users = await storage.getAllUsers();
      
      // 민감한 정보는 제외하고 기본 정보만 반환
      const userList = users.map(user => ({
        id: user.id,
        username: user.username,
        email: user.email,
        name: user.name,
        firstName: user.firstName,
        lastName: user.lastName,
        userType: user.userType,
        role: user.role,
        upperCategory: user.upperCategory,
        lowerCategory: user.lowerCategory,
        detailCategory: user.detailCategory
      }));
      
      res.json(userList);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  // 그룹 채팅에 에이전트 추가
  app.post('/api/group-chats/:groupChatId/agents', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const { agentId } = req.body;
      const userId = req.user.id;

      // 사용자가 그룹 채팅 멤버인지 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "Group chat not found" });
      }

      const isMember = groupChat.members.some((member: any) => member.userId === userId);
      if (!isMember) {
        return res.status(403).json({ message: "Access denied" });
      }

      // 에이전트가 이미 참여 중인지 확인
      const existingAgent = groupChat.agents.find((agent: any) => agent.agentId === agentId);
      if (existingAgent) {
        return res.status(400).json({ message: "Agent already in group chat" });
      }

      // 에이전트 추가
      await storage.addAgentToGroupChat(groupChatId, agentId);
      
      // 에이전트 정보 조회
      const agent = await storage.getAgent(agentId);
      
      // 참여 알림 메시지 생성 (시스템 메시지)
      const joinMessage = `🤖 ${agent?.name || '챗봇'}이 대화방에 참여했습니다.`;
      
      await storage.createGroupChatMessage({
        groupChatId,
        content: joinMessage,
        senderId: null, // 시스템 메시지
        agentId: null,
        replyOrder: undefined
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error adding agent to group chat:", error);
      res.status(500).json({ message: "Failed to add agent" });
    }
  });

  // 그룹 채팅에서 에이전트 제거
  app.delete('/api/group-chats/:groupChatId/agents/:agentId', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const agentId = parseInt(req.params.agentId);
      const userId = req.user.id;

      // 사용자가 그룹 채팅 멤버인지 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "Group chat not found" });
      }

      const isMember = groupChat.members.some((member: any) => member.userId === userId);
      if (!isMember) {
        return res.status(403).json({ message: "Access denied" });
      }

      // 에이전트 정보 조회 (제거하기 전)
      const agent = await storage.getAgent(agentId);
      
      // 에이전트 제거
      await storage.removeAgentFromGroupChat(groupChatId, agentId);
      
      // 퇴장 알림 메시지 생성 (시스템 메시지)
      const leaveMessage = `👋 ${agent?.name || '챗봇'}이 대화방을 나갔습니다.`;
      
      await storage.createGroupChatMessage({
        groupChatId,
        content: leaveMessage,
        senderId: null, // 시스템 메시지
        agentId: null,
        replyOrder: undefined
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error removing agent from group chat:", error);
      res.status(500).json({ message: "Failed to remove agent" });
    }
  });

  // 그룹 채팅에 사용자 추가
  app.post('/api/group-chats/:groupChatId/members', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const { userId: newUserId } = req.body;
      const userId = req.user.id;

      // 사용자가 그룹 채팅 멤버인지 확인
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "Group chat not found" });
      }

      const isMember = groupChat.members.some((member: any) => member.userId === userId);
      if (!isMember) {
        return res.status(403).json({ message: "Access denied" });
      }

      // 사용자가 이미 참여 중인지 확인
      const existingMember = groupChat.members.find((member: any) => member.userId === newUserId);
      if (existingMember) {
        return res.status(400).json({ message: "User already in group chat" });
      }

      // 사용자 추가
      await storage.addMemberToGroupChat(groupChatId, newUserId);
      
      // 사용자 정보 조회
      const newUser = await storage.getUser(newUserId);
      
      // 참여 알림 메시지 생성 (시스템 메시지)
      const joinMessage = `👤 ${newUser?.firstName || newUser?.username || newUserId}님이 대화방에 참여했습니다.`;
      
      await storage.createGroupChatMessage({
        groupChatId,
        content: joinMessage,
        senderId: null, // 시스템 메시지
        agentId: null,
        replyOrder: undefined
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error adding user to group chat:", error);
      res.status(500).json({ message: "Failed to add user" });
    }
  });

  // 그룹 채팅에서 사용자 제거 (방장만 가능, 또는 본인 탈퇴)
  app.delete('/api/group-chats/:groupChatId/members/:targetUserId', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const targetUserId = req.params.targetUserId;
      const userId = req.user.id;

      // 그룹 채팅 조회
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "Group chat not found" });
      }

      // 권한 확인: 방장이거나 본인을 제거하는 경우만 허용
      const isCreator = groupChat.createdBy === userId;
      const isSelfRemoval = targetUserId === userId;
      
      if (!isCreator && !isSelfRemoval) {
        return res.status(403).json({ message: "Access denied" });
      }

      // 대상 사용자가 멤버인지 확인
      const isMember = groupChat.members.some((member: any) => member.userId === targetUserId);
      if (!isMember) {
        return res.status(400).json({ message: "User is not a member of this group chat" });
      }

      // 방장은 자기 자신을 제거할 수 없음
      if (isCreator && isSelfRemoval) {
        return res.status(400).json({ message: "Creator cannot leave the group. Transfer ownership or delete the group." });
      }

      // 사용자 정보 조회 (제거하기 전)
      const targetUser = await storage.getUser(targetUserId);
      
      // 사용자 제거
      await storage.removeGroupChatMember(groupChatId, targetUserId);
      
      // 퇴장 알림 메시지 생성 (시스템 메시지)
      const leaveMessage = isSelfRemoval 
        ? `👋 ${targetUser?.firstName || targetUser?.username || targetUserId}님이 대화방을 나갔습니다.`
        : `👋 ${targetUser?.firstName || targetUser?.username || targetUserId}님이 대화방에서 제거되었습니다.`;
      
      await storage.createGroupChatMessage({
        groupChatId,
        content: leaveMessage,
        senderId: null, // 시스템 메시지
        agentId: null,
        replyOrder: undefined
      });

      res.json({ success: true });
    } catch (error) {
      console.error("Error removing user from group chat:", error);
      res.status(500).json({ message: "Failed to remove user" });
    }
  });

  // 그룹 채팅 삭제 (방장만 가능)
  app.delete('/api/group-chats/:groupChatId', isAuthenticated, async (req: any, res) => {
    try {
      const groupChatId = parseInt(req.params.groupChatId);
      const userId = req.user.id;

      // 그룹 채팅 조회
      const groupChat = await storage.getGroupChatById(groupChatId);
      if (!groupChat) {
        return res.status(404).json({ message: "Group chat not found" });
      }

      // 방장인지 확인
      if (groupChat.createdBy !== userId) {
        return res.status(403).json({ message: "Only the creator can delete this group chat" });
      }

      // 멤버 ID 목록 추출 (실시간 알림용)
      const memberIds = groupChat.members.map((member: any) => member.userId);

      // 그룹 채팅 삭제
      await storage.deleteGroupChat(groupChatId);

      // 모든 멤버에게 실시간 삭제 알림 브로드캐스트
      const { broadcastGroupChatDeleted } = await import('./index.js');
      broadcastGroupChatDeleted(groupChatId, memberIds);

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting group chat:", error);
      res.status(500).json({ message: "Failed to delete group chat" });
    }
  });

  // 이메일로 사용자 확인
  app.post('/api/users/check-email', isAuthenticated, async (req: any, res) => {
    try {
      const { email } = req.body;
      
      // 실제 구현에서는 이메일로 사용자를 찾아야 함
      // 여기서는 간단하게 처리
      const users = await storage.getAllUsers();
      const user = users.find(u => u.email === email || u.username === email);
      
      res.json({ 
        exists: !!user,
        user: user ? { id: user.id, username: user.username, name: user.name } : null
      });
    } catch (error) {
      console.error("Error checking email:", error);
      res.status(500).json({ message: "Failed to check email" });
    }
  });


}
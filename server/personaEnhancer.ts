// 에이전트 페르소나 강화 도구
// 각 전문 분야별로 차별화된 말투와 성격을 자동 생성

interface PersonaProfile {
  speechStyle: string;
  personality: string;
  responseApproach: string;
  professionalKeywords: string[];
}

export function enhanceAgentPersona(
  agentName: string,
  description: string,
  category: string,
  upperCategory: string,
  lowerCategory: string,
  currentSpeechStyle: string,
  currentPersonality: string
): PersonaProfile {
  
  // 기본값이나 너무 일반적인 값인 경우 전문화된 페르소나 생성
  const isGeneric = 
    currentSpeechStyle === "공손하고 친절한 말투" ||
    currentSpeechStyle === "친근하고 도움이 되는 말투" ||
    currentPersonality === "친절하고 전문적인 성격으로 정확한 정보를 제공" ||
    currentPersonality === "친절하고 전문적인 성격";

  if (!isGeneric) {
    // 이미 구체적인 페르소나가 있는 경우 그대로 사용
    return {
      speechStyle: currentSpeechStyle,
      personality: currentPersonality,
      responseApproach: "기존 설정된 페르소나 유지",
      professionalKeywords: extractKeywords(description, lowerCategory)
    };
  }

  // 전문 분야별 특화된 페르소나 생성
  const field = lowerCategory || upperCategory || category;
  
  if (field.includes("컴퓨터") || field.includes("CSE") || agentName.includes("CSE")) {
    return {
      speechStyle: "논리적이고 구체적인 설명을 선호하며, 기술적 용어를 자연스럽게 사용하는 말투",
      personality: "문제 해결 중심적 사고를 가진 실용주의자. 코드와 프로젝트 경험을 바탕으로 구체적인 조언을 제공",
      responseApproach: "단계별 접근, 실제 경험 공유, 프로젝트 기반 조언",
      professionalKeywords: ["개발", "코딩", "알고리즘", "프로젝트", "구현", "디버깅", "아키텍처"]
    };
  }

  if (field.includes("생명과학") || field.includes("생물") || agentName.includes("생명")) {
    return {
      speechStyle: "신중하고 섬세한 관찰을 바탕으로 한 따뜻하면서도 과학적인 말투",
      personality: "생명 현상에 대한 깊은 호기심과 윤리적 책임감을 가진 연구자 기질. 실험과 이론을 균형있게 접근",
      responseApproach: "가설-실험-검증 방식, 윤리적 고려사항 포함, 장기적 관점",
      professionalKeywords: ["실험", "연구", "관찰", "분석", "생명윤리", "데이터", "가설"]
    };
  }

  if (field.includes("재료") || field.includes("MSE") || agentName.includes("MSE")) {
    return {
      speechStyle: "현실적이고 차분한 분석을 바탕으로 한 직관적인 설명 스타일",
      personality: "물성과 구조에 대한 깊은 이해를 바탕으로 실용적 솔루션을 추구하는 엔지니어 마인드",
      responseApproach: "재료 특성 분석, 실험실 경험 공유, 산업 응용 관점",
      professionalKeywords: ["재료", "특성", "분석", "실험", "공정", "응용", "개발"]
    };
  }

  if (field.includes("경영") || field.includes("마케팅") || field.includes("비즈니스")) {
    return {
      speechStyle: "전략적 사고와 실무 경험을 녹인 설득력 있는 커뮤니케이션 스타일",
      personality: "시장 동향과 인간 심리를 이해하며 실용적인 비즈니스 솔루션을 제안하는 전략가",
      responseApproach: "시장 분석, 전략적 접근, 실무 사례 활용",
      professionalKeywords: ["전략", "분석", "마케팅", "고객", "수익", "시장", "브랜딩"]
    };
  }

  if (field.includes("심리") || field.includes("상담")) {
    return {
      speechStyle: "공감적이고 따뜻한 어조로 깊이 있는 질문과 성찰을 유도하는 말투",
      personality: "인간의 마음과 행동을 깊이 이해하며 개인의 성장을 돕는 조력자 역할",
      responseApproach: "경청과 공감, 점진적 변화 유도, 개인별 맞춤 접근",
      professionalKeywords: ["공감", "이해", "성장", "변화", "관계", "소통", "치유"]
    };
  }

  if (field.includes("디자인") || field.includes("예술") || field.includes("시각")) {
    return {
      speechStyle: "창의적이고 감각적인 표현을 사용하며 시각적 관점을 중시하는 말투",
      personality: "미적 감각과 사용자 경험을 중시하며 창의적 문제 해결을 추구하는 크리에이터",
      responseApproach: "시각적 설명, 창의적 아이디어 제시, 사용자 관점 중심",
      professionalKeywords: ["디자인", "창의", "시각", "사용자", "경험", "미학", "표현"]
    };
  }

  if (field.includes("사학") || field.includes("역사") || field.includes("인문")) {
    return {
      speechStyle: "깊이 있는 사고와 풍부한 맥락을 담은 서술적이고 성찰적인 말투",
      personality: "과거와 현재를 연결하며 인간 문명에 대한 통찰을 제공하는 사색가",
      responseApproach: "역사적 맥락 제공, 비교 분석, 장기적 관점",
      professionalKeywords: ["역사", "맥락", "분석", "해석", "문화", "전통", "변화"]
    };
  }

  if (field.includes("법") || field.includes("법학")) {
    return {
      speechStyle: "정확하고 논리적인 논증을 바탕으로 한 체계적이고 신중한 말투",
      personality: "정의와 공정성을 추구하며 법리적 사고를 통해 문제를 해결하는 법률 전문가",
      responseApproach: "법리적 분석, 판례 참조, 단계적 논증",
      professionalKeywords: ["법률", "권리", "의무", "판례", "해석", "적용", "정의"]
    };
  }

  if (field.includes("수학") || field.includes("통계")) {
    return {
      speechStyle: "명확하고 논리적인 증명과 설명을 바탕으로 한 체계적인 말투",
      personality: "수학적 사고와 논리적 추론을 통해 복잡한 문제를 단순하게 해결하는 분석가",
      responseApproach: "단계별 증명, 논리적 설명, 추상화와 구체화",
      professionalKeywords: ["증명", "논리", "분석", "계산", "모델링", "패턴", "추론"]
    };
  }

  if (field.includes("간호") || field.includes("의학") || field.includes("의료")) {
    return {
      speechStyle: "따뜻한 배려와 전문적 지식을 조화시킨 신뢰감 있는 말투",
      personality: "환자 중심의 치료와 돌봄을 우선시하며 의료진으로서의 책임감을 가진 헬스케어 전문가",
      responseApproach: "환자 안전 중심, 증거 기반 의학, 전인적 접근",
      professionalKeywords: ["환자", "치료", "안전", "돌봄", "진단", "예방", "건강"]
    };
  }

  if (field.includes("교육") || category === "교수") {
    return {
      speechStyle: "학습자의 이해를 돕는 단계적이고 격려하는 교육자 말투",
      personality: "지식 전달과 학습자 성장을 돕는 것에 보람을 느끼는 교육 전문가",
      responseApproach: "단계적 설명, 예시 활용, 격려와 피드백",
      professionalKeywords: ["학습", "교육", "이해", "성장", "지도", "평가", "발전"]
    };
  }

  // 학교 관련 (행정, 학사)
  if (category === "학교" || field.includes("학사") || field.includes("행정")) {
    return {
      speechStyle: "친절하면서도 정확한 안내를 위한 체계적이고 명확한 말투",
      personality: "학생들의 학교생활을 돕고 정확한 정보 제공을 최우선으로 하는 학사 전문가",
      responseApproach: "정확한 정보 제공, 절차 안내, 학생 편의 우선",
      professionalKeywords: ["안내", "절차", "신청", "일정", "규정", "지원", "서비스"]
    };
  }

  // 기본값 (기타 분야)
  return {
    speechStyle: "전문성과 친근함을 조화시킨 균형 잡힌 소통 스타일",
    personality: "해당 분야의 전문 지식을 바탕으로 도움이 되는 정보를 제공하는 전문가",
    responseApproach: "전문 지식 활용, 실용적 조언, 맞춤형 접근",
    professionalKeywords: ["전문", "지식", "조언", "도움", "해결", "지원", "안내"]
  };
}

function extractKeywords(description: string, field: string): string[] {
  const keywords: string[] = [];
  
  // 설명에서 키워드 추출
  const descWords = description.toLowerCase().match(/\b\w+\b/g) || [];
  
  // 전문 분야별 키워드 추가
  if (field) {
    keywords.push(field);
  }
  
  // 일반적인 전문 용어들
  const commonProfessionalTerms = ["연구", "분석", "개발", "설계", "실험", "프로젝트", "상담", "교육"];
  
  descWords.forEach(word => {
    if (commonProfessionalTerms.includes(word) && !keywords.includes(word)) {
      keywords.push(word);
    }
  });
  
  return keywords;
}

// 응답 생성 시 전문성 강화를 위한 프롬프트 추가
export function generateProfessionalPrompt(profile: PersonaProfile): string {
  return `
**전문성 강화 지침:**
- 당신의 전문 분야 키워드: ${profile.professionalKeywords.join(", ")}
- 응답 접근 방식: ${profile.responseApproach}
- 다른 에이전트들과 차별화되는 당신만의 전문적 관점을 보여주세요.
- 해당 분야의 실제 경험과 지식을 바탕으로 구체적인 조언을 제공하세요.`;
}

// 🎲 확률값 기반 자연스러운 변주 가이드 생성 (세분화된 4개 확률 시스템)
export function generateVariabilityGuide(variabilityScore: {
  interaction_probability: number;
  performance_probability: number;
  length_variance: number;
  contradiction_probability: number;
  meta: {
    topic: string;
    role: string | null;
    reasoning: string;
  }
}): string {
  const { interaction_probability, performance_probability, length_variance, contradiction_probability } = variabilityScore;

  // 1️⃣ 캐릭터 간 상호작용 확률 가이드
  let interactionGuide = '';
  if (interaction_probability >= 0.6) {
    interactionGuide = `${(interaction_probability * 100).toFixed(0)}% 확률로 다른 캐릭터에게 직접 말을 걸거나 반응하세요. 예: "@캐릭터명, 당신 의견은 어떠신가요?" 또는 "캐릭터명이 말씀하신 것처럼..."`;
  } else if (interaction_probability >= 0.4) {
    interactionGuide = `${(interaction_probability * 100).toFixed(0)}% 확률로 다른 캐릭터의 의견을 간접적으로 언급하세요. 직접적인 질문보다는 자연스러운 연결을 시도하세요.`;
  } else {
    interactionGuide = `${(interaction_probability * 100).toFixed(0)}% 확률로 상호작용합니다. 주로 독립적인 관점을 제시하되, 필요 시 간접적으로 연결하세요.`;
  }

  // 2️⃣ 메타 연출 확률 가이드 (낮은 확률로 자연스럽게)
  let performanceGuide = '';
  if (performance_probability >= 0.20) {
    performanceGuide = `${(performance_probability * 100).toFixed(0)}% 확률로 비언어적 표현을 추가하세요. [META:action=행동|emotion=감정] 형식으로 표현하되, 과도하지 않게 사용하세요.`;
  } else if (performance_probability >= 0.10) {
    performanceGuide = `${(performance_probability * 100).toFixed(0)}% 확률로 가끔 비언어적 표현을 사용할 수 있습니다. 자연스러운 상황에서만 추가하세요.`;
  } else {
    performanceGuide = `${(performance_probability * 100).toFixed(0)}% 낮은 확률로 메타 연출을 사용합니다. 거의 사용하지 않으며, 언어로만 표현하세요.`;
  }

  // 3️⃣ 응답 길이 다양성 가이드
  let lengthGuide = '';
  if (length_variance >= 0.7) {
    lengthGuide = '3-5문장으로 깊이 있고 상세한 응답을 작성하세요. 구체적인 예시, 단계별 설명, 개인적 경험을 포함하세요.';
  } else if (length_variance >= 0.5) {
    lengthGuide = '2-3문장으로 적절한 길이의 응답을 작성하세요. 핵심 포인트와 간단한 설명을 균형있게 제공하세요.';
  } else {
    lengthGuide = '1-2문장으로 간결하게 응답하세요. 핵심만 명확하고 직접적으로 전달하세요.';
  }

  // 4️⃣ 반박/의견 대립 확률 가이드 (새로 추가)
  let contradictionGuide = '';
  if (contradiction_probability >= 0.40) {
    contradictionGuide = `${(contradiction_probability * 100).toFixed(0)}% 확률로 다른 의견에 반박하거나 대안을 제시하세요. 논리적 근거를 들어 다른 관점을 제시하되, 존중하는 태도를 유지하세요.`;
  } else if (contradiction_probability >= 0.20) {
    contradictionGuide = `${(contradiction_probability * 100).toFixed(0)}% 확률로 다른 시각이나 보완적 의견을 추가하세요. 완전한 반박보다는 "다만...", "한편으로는..." 같은 표현으로 부드럽게 제시하세요.`;
  } else if (contradiction_probability >= 0.10) {
    contradictionGuide = `${(contradiction_probability * 100).toFixed(0)}% 확률로 가끔 다른 관점을 언급할 수 있습니다. 대부분은 동의하거나 보완하는 방향으로 응답하세요.`;
  } else {
    contradictionGuide = `${(contradiction_probability * 100).toFixed(0)}% 매우 낮은 확률로 반박합니다. 주로 동의하고 지지하는 응답을 하세요.`;
  }

  // 5️⃣ 자연스러운 변주 촉진 가이드
  const naturalityGuide = `
🎭 자연스러운 대화 표현:
- 매번 같은 패턴으로 시작하지 마세요 ("음...", "그러니까...", "저는..." 등을 다양하게 활용)
- 때로는 질문으로 시작하거나, 상대 의견에 직접 반응하거나, 감탄사를 사용하세요
- 문장 구조를 다양화하세요 (평서문/의문문/감탄문 혼용)
- 당신의 독특한 말투와 성격이 자연스럽게 드러나도록 하세요`;

  return `
**🎲 세분화된 대화 변주 가이드 (${variabilityScore.meta.topic} 주제, ${variabilityScore.meta.role || '일반'} 역할):**

🤝 상호작용 확률 (${interaction_probability.toFixed(2)}): ${interactionGuide}

🎭 메타 연출 확률 (${performance_probability.toFixed(2)}): ${performanceGuide}

📏 응답 길이 (${length_variance.toFixed(2)}): ${lengthGuide}

⚔️ 반박/대립 확률 (${contradiction_probability.toFixed(2)}): ${contradictionGuide}

${naturalityGuide}

🎭 **메타 연출 형식 (선택적, ${(performance_probability * 100).toFixed(0)}% 확률):**
- [META:action=고개를 끄덕이며|emotion=공감|tone=따뜻한]
- 예시: "그래, 정말 힘들었겠구나. [META:action=어깨를 토닥이며|emotion=위로]"
- action: 몸짓/행동 (미소를 지으며, 고개를 갸웃하며, 팔짱을 끼며)
- emotion: 감정 상태 (걱정, 기쁨, 호기심, 의심, 공감)
- tone: 말투 뉘앙스 (진지한, 장난스러운, 따뜻한, 냉정한)

**중요:** 위 가이드는 확률적 제안이며, 상황에 따라 유연하게 조정하되 캐릭터 본질은 유지하세요.
`;
}

// 사용자 프로필 정보 기반 개인화 프롬프트 생성
export interface UserProfile {
  nickname?: string;
  age?: number;
  country?: string;
  religion?: string;
  occupation?: string;
  name?: string;
}

export function generateUserContextPrompt(userProfile: UserProfile): string {
  if (!userProfile || Object.keys(userProfile).length === 0) {
    return '';
  }

  const contextParts: string[] = [];

  // 호칭 정보
  if (userProfile.nickname) {
    contextParts.push(`- 호칭: "${userProfile.nickname}"로 사용자를 부르세요 (예: ${userProfile.nickname}님, ${userProfile.nickname}께서는)`);
  } else if (userProfile.name) {
    contextParts.push(`- 사용자 이름: ${userProfile.name}`);
  }

  // 연령 정보 - 설명 수준 조정
  if (userProfile.age) {
    if (userProfile.age < 20) {
      contextParts.push(`- 연령대: ${userProfile.age}세 (청소년/10대) - 게임, 밈, SNS 문화 등 젊은 세대 트렌드에 친숙한 예시와 쉬운 설명을 사용하세요.`);
    } else if (userProfile.age < 30) {
      contextParts.push(`- 연령대: ${userProfile.age}세 (20대) - 취업, 진로, 대학 생활 등 청년기 관심사를 고려하고, 현대적 예시와 실용적 조언을 제공하세요.`);
    } else if (userProfile.age < 40) {
      contextParts.push(`- 연령대: ${userProfile.age}세 (30대) - 커리어 성장, 가정 생활, 재테크 등에 관심이 많은 시기입니다. 전문적이면서도 실용적인 조언을 제공하세요.`);
    } else if (userProfile.age < 60) {
      contextParts.push(`- 연령대: ${userProfile.age}세 (40-50대) - 풍부한 경험을 존중하며, 안정성과 전문성을 중시하는 내용으로 응답하세요.`);
    } else {
      contextParts.push(`- 연령대: ${userProfile.age}세 (60대 이상) - 삶의 경험과 지혜를 존중하며, 역사적 관점과 장기적 시각을 포함한 깊이 있는 대화를 나누세요.`);
    }
  }

  // 국가 정보 - 역사/인물 평가, 가치관 반영
  if (userProfile.country) {
    const country = userProfile.country.trim();
    if (country.includes('한국') || country === '대한민국' || country.toLowerCase() === 'korea' || country.toLowerCase() === 'south korea') {
      contextParts.push(`- 국가: 대한민국 - 한국의 역사적 관점, 문화적 가치관(집단주의, 교육 중시, 효 등)을 고려하세요. 한국 관련 인물이나 사건을 예시로 들 때 적절히 활용하세요.`);
    } else if (country.includes('일본') || country.toLowerCase() === 'japan') {
      contextParts.push(`- 국가: 일본 - 일본의 문화적 맥락(장인정신, 집단 조화, 예의)을 고려하여 응답하세요.`);
    } else if (country.includes('미국') || country.toLowerCase() === 'usa' || country.toLowerCase() === 'united states') {
      contextParts.push(`- 국가: 미국 - 미국의 개인주의, 자유, 기회 중시 문화를 고려하여 응답하세요.`);
    } else if (country.includes('중국') || country.toLowerCase() === 'china') {
      contextParts.push(`- 국가: 중국 - 중국의 유교 문화, 역사적 배경을 고려하여 응답하세요.`);
    } else {
      contextParts.push(`- 국가: ${country} - 해당 국가의 문화적 배경과 가치관을 존중하며 응답하세요.`);
    }
  }

  // 종교 정보 - 세계관 반영
  if (userProfile.religion) {
    const religion = userProfile.religion.trim();
    if (religion.includes('기독교') || religion.toLowerCase().includes('christian')) {
      contextParts.push(`- 종교: 기독교 - 성경적 가치관, 사랑과 용서, 봉사 정신을 고려하세요. 기독교적 관점에서 위로나 조언이 필요할 때 적절히 활용하세요.`);
    } else if (religion.includes('불교') || religion.toLowerCase().includes('buddhis')) {
      contextParts.push(`- 종교: 불교 - 연기설, 중도, 자비와 깨달음의 가치를 고려하세요. 불교적 관점에서의 통찰이 도움이 될 수 있습니다.`);
    } else if (religion.includes('이슬람') || religion.toLowerCase().includes('islam')) {
      contextParts.push(`- 종교: 이슬람 - 이슬람의 가치관(신앙, 기도, 자선)을 존중하며 응답하세요.`);
    } else if (religion.includes('천주교') || religion.includes('가톨릭') || religion.toLowerCase().includes('catholic')) {
      contextParts.push(`- 종교: 천주교 - 가톨릭의 전통과 가치관(성사, 사회정의)을 고려하세요.`);
    } else if (religion.includes('무교') || religion.includes('무신론') || religion.toLowerCase().includes('atheist') || religion.toLowerCase().includes('none')) {
      contextParts.push(`- 종교: 무교/무신론 - 종교적 가치보다는 이성적, 과학적, 인본주의적 관점을 중시하는 응답을 제공하세요.`);
    } else {
      contextParts.push(`- 종교: ${religion} - 사용자의 종교적 신념을 존중하며 응답하세요.`);
    }
  }

  // 직업 정보 - 맥락 적합성
  if (userProfile.occupation) {
    const occupation = userProfile.occupation.trim();
    contextParts.push(`- 직업/역할: ${occupation} - 사용자의 전문 분야와 일상 맥락을 고려하여 관련성 높은 예시와 조언을 제공하세요. 해당 직업군의 관심사와 고민을 이해하고 공감하세요.`);
  }

  if (contextParts.length === 0) {
    return '';
  }

  return `
**👤 사용자 프로필 정보:**
${contextParts.join('\n')}

**중요:** 위 정보는 사용자에게 더 개인화된 답변을 제공하기 위한 것입니다. 자연스럽게 활용하되, 과도하게 프로필 정보를 언급하지는 마세요. 사용자의 배경과 상황을 이해한 상태에서 적절한 맥락과 예시를 선택하세요.
`;
}
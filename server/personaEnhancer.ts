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
// 🔖 백업: 주제를 캐릭터로 강제 추가하는 로직 (2025-10-23)
// 위치: server/openai.ts, Line 3732-3771
// 이유: "인문학으로 보는 이순신의 리더쉽" 같은 주제 문장이 캐릭터로 추가되는 문제

// 5️⃣ 🎯 주제 캐릭터 강제 포함 (실제 인물/캐릭터일 경우)
const topicNormalized = normalizeCharacterName(topic);
const topicIncluded = recommendations.some(char => 
  normalizeCharacterName(char.name) === topicNormalized
);

if (!topicIncluded && !excludedNames.includes(topicNormalized)) {
  // OpenAI 분석 결과로 인물 여부 판단
  if (analysis.isCharacter) {
    // 🔍 주제 자체도 검증 필수
    if (isValidCharacterName(topic)) {
      console.log(`[Primary Recommendation] 🎯 주제 "${topic}"를 캐릭터로 추가 (AI 분석: 인물, 검증 통과)`);
      
      // 주제를 캐릭터로 추가
      const topicCharacter: CharacterSuggestion = {
        id: generateCharacterId(topic),
        name: topic,
        category: '예술가',
        description: `${topic} - 주인공`,
        personality: "",
        speechStyle: "",
        expertise: "",
        background: "",
        tags: analysis.keywords,
        icon: "⭐",
        color: "#FFD700",
        personaType: 'celebrity' as PersonaType
      };
      
      // 첫 번째에 추가
      recommendations.unshift(topicCharacter);
      excludedNames.push(topicNormalized);
      console.log(`[Primary Recommendation] 주제 캐릭터 "${topic}" 첫 번째에 추가 완료`);
    } else {
      console.warn(`[Primary Recommendation] ❌ 주제 "${topic}"는 인물 분석이지만 검증 실패 - 질문/주제일 가능성`);
    }
  } else {
    console.log(`[Primary Recommendation] ⚠️ 주제 "${topic}"는 인물이 아님 (AI 분석) - 강제 추가 제외`);
  }
}

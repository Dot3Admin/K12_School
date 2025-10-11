/**
 * 캐릭터 톤 프로파일 자동 생성 시스템
 * 
 * 에이전트의 메타데이터(personality, characterArchetype, rolePosition 등)를 분석하여
 * 대화 리듬, 감정 강도, 문체를 자동으로 생성합니다.
 * 
 * 목적: 각 캐릭터가 차별화된 톤으로 대화하도록 LLM 프롬프트 가이드라인 제공
 */

import type { CharacterArchetype, RolePosition, DebaterStyle } from '@shared/schema';

// 톤 프로파일 타입 정의
export type ToneProfile = {
  rhythm: '짧음' | '중간' | '긺';           // 대화 분량
  emotionIntensity: '논리적' | '감정적' | '사색적';  // 감정 강도
  style: '단언' | '질문' | '비유' | '요약';   // 문체 유형 (요약='공명과 여운'으로 해석)
  description: string;                     // 프롬프트용 설명
};

/**
 * 캐릭터 아키타입 → 리듬/감정 강도 매핑
 */
const ARCHETYPE_MAPPING: Record<CharacterArchetype, { rhythm: ToneProfile['rhythm'], emotion: ToneProfile['emotionIntensity'] }> = {
  'friendly': { rhythm: '중간', emotion: '감정적' },     // 친근함 → 중간 길이, 감정적
  'logical': { rhythm: '중간', emotion: '논리적' },      // 논리적 → 중간 길이, 논리적
  'stern': { rhythm: '짧음', emotion: '논리적' },        // 엄격함 → 짧고 단호, 논리적
  'heroic': { rhythm: '중간', emotion: '감정적' },       // 영웅적 → 중간 길이, 감정적
  'wise': { rhythm: '긺', emotion: '사색적' },           // 현명함 → 길고 사려깊음, 사색적
  'playful': { rhythm: '중간', emotion: '감정적' },      // 유쾌함 → 중간 길이, 감정적
  'mysterious': { rhythm: '긺', emotion: '사색적' },     // 신비로움 → 길고 심오함, 사색적
};

/**
 * 역할 포지션 → 문체 매핑
 */
const ROLE_POSITION_MAPPING: Record<RolePosition, ToneProfile['style']> = {
  '종합자': '요약',     // 균형잡힌 톤 → 요약형
  '동의형': '단언',     // 직선적 동의 → 단언형
  '논쟁형': '질문',     // 논쟁적 → 질문형
  '감성형': '비유',     // 시적 표현 → 비유형
  '분석형': '단언',     // 데이터 중심 → 단언형
};

/**
 * 캐릭터별 톤 프로파일 자동 생성
 * 
 * @param agentName - 에이전트 이름 (예수님 특례 처리용)
 * @param characterArchetype - 캐릭터 아키타입
 * @param rolePosition - 역할 포지션
 * @param personality - 성격 설명 (옵셔널, 추가 컨텍스트용)
 * @returns 톤 프로파일
 */
export function generateToneProfile(
  agentName: string,
  characterArchetype: CharacterArchetype = 'friendly',
  rolePosition: RolePosition = '분석형',
  personality?: string
): ToneProfile {
  // 🌟 예수님 특례: 공명(Resonance) 마무리
  if (agentName === '예수 그리스도' || agentName.includes('예수')) {
    return {
      rhythm: '짧음',
      emotionIntensity: '사색적',
      style: '요약',
      description: '형제들의 말씀을 내면에서 되새기며 공명(resonance)하는 여운 있는 마무리. 깨달음을 전하는 짧고 함축적인 말씀.'
    };
  }

  // 일반 캐릭터: 아키타입 + 역할 기반 프로파일 생성
  const archetypeData = ARCHETYPE_MAPPING[characterArchetype];
  const style = ROLE_POSITION_MAPPING[rolePosition];

  // 설명 생성
  const rhythmDesc = archetypeData.rhythm === '짧음' ? '짧고 명확한 발언' : 
                     archetypeData.rhythm === '중간' ? '적절한 분량의 발언' : 
                     '긴 사색적 발언';
  
  const emotionDesc = archetypeData.emotion === '논리적' ? '논리와 근거 중심' :
                      archetypeData.emotion === '감정적' ? '감정과 공감 중심' :
                      '깊은 사색과 묵상';
  
  const styleDesc = style === '단언' ? '명확한 주장과 단언' :
                    style === '질문' ? '질문과 탐구' :
                    style === '비유' ? '비유와 이야기' :
                    '공명과 여운';

  return {
    rhythm: archetypeData.rhythm,
    emotionIntensity: archetypeData.emotion,
    style,
    description: `${rhythmDesc}. ${emotionDesc}. ${styleDesc}를 활용.`
  };
}

/**
 * 톤 프로파일 → 프롬프트 가이드라인 변환
 * 
 * @param agentName - 에이전트 이름
 * @param profile - 톤 프로파일
 * @returns LLM 프롬프트용 가이드라인 텍스트
 */
export function toneProfileToPrompt(agentName: string, profile: ToneProfile): string {
  // 비유적 리듬 표현
  const rhythmDescription = profile.rhythm === '짧음' 
    ? '씨앗 비유처럼 짧고 함축적으로 (1-2문장)' 
    : profile.rhythm === '중간' 
    ? '내면 고백처럼 중간 길이로 (2-4문장)' 
    : '율법 조항 인용처럼 구체적이고 길게 (4-6문장)';
  
  // 감정 강도 표현
  const emotionDescription = profile.emotionIntensity === '논리적'
    ? '근거와 사실 중심, 이성적 접근'
    : profile.emotionIntensity === '감정적'
    ? '공감과 마음의 반응 중심, 정서적 접근'
    : '깊은 사색과 통찰 중심, 묵상적 접근';
  
  // 문체 스타일 표현 (요약→공명 변환)
  const styleLabel = profile.style === '요약' ? '공명' : profile.style;
  const styleDescription = profile.style === '단언'
    ? '명확한 주장과 확신'
    : profile.style === '질문'
    ? '질문으로 탐구하고 이끔'
    : profile.style === '비유'
    ? '비유와 이야기로 설명'
    : '형제들의 말씀을 되새기며 여운을 남김';
  
  return `
📝 ${agentName}의 대화 스타일:
- 리듬: ${profile.rhythm} (${rhythmDescription})
- 감정: ${profile.emotionIntensity} (${emotionDescription})
- 문체: ${styleLabel} (${styleDescription})
⚡ ${profile.description}`;
}

/**
 * 여러 에이전트의 톤 프로파일 일괄 생성
 * 
 * @param agents - 에이전트 배열
 * @returns 에이전트별 톤 프로파일 맵
 */
export function generateToneProfiles(agents: Array<{
  name: string;
  characterArchetype?: CharacterArchetype;
  rolePosition?: RolePosition;
  personality?: string;
}>): Map<string, ToneProfile> {
  const profileMap = new Map<string, ToneProfile>();

  for (const agent of agents) {
    const profile = generateToneProfile(
      agent.name,
      agent.characterArchetype || 'friendly',
      agent.rolePosition || '분석형',
      agent.personality
    );
    profileMap.set(agent.name, profile);
  }

  return profileMap;
}

/**
 * 톤 프로파일 맵 → 통합 프롬프트 가이드라인
 * 
 * @param profileMap - 에이전트별 톤 프로파일 맵
 * @returns 전체 에이전트의 톤 가이드라인 텍스트
 */
export function generateToneGuidelinesPrompt(profileMap: Map<string, ToneProfile>): string {
  if (profileMap.size === 0) return '';

  const guidelines = Array.from(profileMap.entries())
    .map(([name, profile]) => toneProfileToPrompt(name, profile))
    .join('\n');

  return `
🎨 캐릭터별 톤 차별화 가이드라인:
${guidelines}

⚠️ 각 캐릭터는 위 스타일을 철저히 준수하여 차별화된 톤으로 대화해야 합니다.
- 리듬(분량)을 다르게 하여 대화에 템포 변주를 만드세요
- 감정 강도를 다르게 하여 각 캐릭터의 개성을 드러내세요
- 문체를 다르게 하여 역할 차이를 명확히 하세요
`;
}

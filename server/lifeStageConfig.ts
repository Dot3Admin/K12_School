import { LifeStage } from "@shared/schema";

/**
 * 연령 단계별 설정 정보
 */
export interface LifeStageConfig {
  code: LifeStage;
  name: string;
  ageRange: string;
  description: string;
}

/**
 * 연령 단계 매핑 테이블
 * OpenAI가 각 단계의 특성을 이미 알고 있으므로,
 * 간단한 설명만 프롬프트에 전달하면 됩니다.
 */
export const LIFE_STAGE_CONFIG: Record<LifeStage, LifeStageConfig> = {
  EC: {
    code: "EC",
    name: "아동 전기",
    ageRange: "7-9세",
    description: "아동 전기 (Early Childhood, 7-9세)",
  },
  LC: {
    code: "LC",
    name: "아동 후기",
    ageRange: "10-12세",
    description: "아동 후기 (Late Childhood, 10-12세)",
  },
  EA: {
    code: "EA",
    name: "초기 청소년기",
    ageRange: "13-15세",
    description: "초기 청소년기 (Early Adolescence, 13-15세)",
  },
  AD: {
    code: "AD",
    name: "청소년기",
    ageRange: "16-18세",
    description: "청소년기 (Adolescence, 16-18세)",
  },
  YA1: {
    code: "YA1",
    name: "청년 전기",
    ageRange: "19-25세",
    description: "청년 전기 (Emerging Adulthood, 19-25세)",
  },
  YA2: {
    code: "YA2",
    name: "청년 후기",
    ageRange: "26-35세",
    description: "청년 후기 (Early Adulthood, 26-35세)",
  },
  MA1: {
    code: "MA1",
    name: "중년 전기",
    ageRange: "36-50세",
    description: "중년 전기 (Midlife Transition, 36-50세)",
  },
  MA2: {
    code: "MA2",
    name: "중년 후기",
    ageRange: "51-65세",
    description: "중년 후기 (Mature Adulthood, 51-65세)",
  },
  FS: {
    code: "FS",
    name: "원숙기",
    ageRange: "66세 이상",
    description: "원숙기 (Fulfillment Stage, 66세 이상)",
  },
};

/**
 * LifeStage 코드로 설정 정보 가져오기
 */
export function getLifeStageConfig(lifeStage: LifeStage | null | undefined): LifeStageConfig | null {
  if (!lifeStage) return null;
  return LIFE_STAGE_CONFIG[lifeStage] || null;
}

/**
 * LifeStage를 시스템 프롬프트 문구로 변환
 */
export function getLifeStagePromptText(lifeStage: LifeStage | null | undefined): string {
  const config = getLifeStageConfig(lifeStage);
  if (!config) return "";
  
  return `사용자는 ${config.description}입니다. 이 연령대에 맞는 적절한 말투와 주제로 대화하세요.`;
}

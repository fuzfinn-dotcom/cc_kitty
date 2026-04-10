/**
 * 小猫 MBTI 测试题库（1-5 分制）
 *
 * 20道题目，每题 1-5 分
 * dimension 表示所属维度
 * reverse = true 表示反向计分（高分 → 对方维度，低分 → 本维度）
 *
 * 计分方式：
 *   delta = value - 3
 *   如果 reverse = true，则 delta = -delta
 *   累加到对应维度得分
 */

export interface Question {
  id: number;
  dimension: "EI" | "SN" | "TF" | "JP";
  question: string;
  /** 反向计分：高分→本维度弱，低分→本维度强 */
  reverse: boolean;
}

export const questions: Question[] = [
  // ── E/I（外向/内向）───────────────────────────────────────
  {
    id: 1,
    dimension: "EI",
    question: "它会主动靠近人或参与人的活动",
    reverse: false,
  },
  {
    id: 2,
    dimension: "EI",
    question: "你走动时，它会跟着你移动",
    reverse: false,
  },
  {
    id: 3,
    dimension: "EI",
    question: "它会主动发起互动（蹭、叫、拍你）",
    reverse: false,
  },
  {
    id: 4,
    dimension: "EI",
    question: "它喜欢待在人多或有动静的地方",
    reverse: false,
  },
  {
    id: 5,
    dimension: "EI",
    question: "被忽略时，它会主动来找你",
    reverse: false,
  },

  // ── S/N（现实/灵性）───────────────────────────────────────
  {
    id: 6,
    dimension: "SN",
    question: "它会直接对看到的东西产生行动（抓、玩）",
    reverse: false,
  },
  {
    id: 7,
    dimension: "SN",
    question: "它对环境中的细微变化很敏感",
    reverse: true,
  },
  {
    id: 8,
    dimension: "SN",
    question: "它会长时间观察某个声音或动静",
    reverse: true,
  },
  {
    id: 9,
    dimension: "SN",
    question: "它更关注周围的整体氛围变化",
    reverse: true,
  },
  {
    id: 10,
    dimension: "SN",
    question: "它容易被一些细小变化吸引注意",
    reverse: true,
  },

  // ── T/F（理性独立/情感依赖）───────────────────────────────
  {
    id: 11,
    dimension: "TF",
    question: "它可以长时间自己待着，不依赖互动",
    reverse: false,
  },
  {
    id: 12,
    dimension: "TF",
    question: "它会主动寻求人的关注或回应",
    reverse: true,
  },
  {
    id: 13,
    dimension: "TF",
    question: "被拒绝互动后，它仍会尝试靠近",
    reverse: true,
  },
  {
    id: 14,
    dimension: "TF",
    question: "它会根据你的状态改变自己的行为",
    reverse: true,
  },
  {
    id: 15,
    dimension: "TF",
    question: "它对你的情绪变化会有反应",
    reverse: true,
  },

  // ── J/P（规律/随性）───────────────────────────────────────
  {
    id: 16,
    dimension: "JP",
    question: "它的作息时间比较固定",
    reverse: false,
  },
  {
    id: 17,
    dimension: "JP",
    question: "它每天活动时间比较规律",
    reverse: false,
  },
  {
    id: 18,
    dimension: "JP",
    question: "它需要时间适应新环境",
    reverse: false,
  },
  {
    id: 19,
    dimension: "JP",
    question: "它的吃饭时间比较稳定",
    reverse: false,
  },
  {
    id: 20,
    dimension: "JP",
    question: "它的日常行为比较有规律",
    reverse: false,
  },
];

export const dimensionLabels: Record<string, string> = {
  EI: "能量倾向",
  SN: "感知方式",
  TF: "决策方式",
  JP: "生活方式",
};

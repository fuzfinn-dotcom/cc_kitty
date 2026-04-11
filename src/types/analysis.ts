/**
 * 猫咪性格分析 - 升级版数据结构
 *
 * 三层输入：
 *   A. photo (required) — 猫咪照片
 *   B. traits (required) — 行为特征 { clinginess, activity, curiosity, adaptability }
 *   C. customInfo (optional) — 用户自由文本
 *
 * 五段输出：
 *   - currentState      第一层：照片直接可观察信息（姿态/眼神/情绪状态）
 *   - tendency          第二层：照片倾向推测（带不确定性）
 *   - personality       第三层：综合性格画像
 *   - interactionGuide  相处指南（互动偏好/安抚方式/雷区）
 *   - sourceCredibility 信息来源说明
 */

/** 行为特征分（1-5分制）*/
export interface CatTraits {
  /** 黏人/独立 */
  clinginess: number;
  /** 活跃/精力水平 */
  activity: number;
  /** 好奇心/探索欲 */
  curiosity: number;
  /** 对变化/新环境的适应能力 */
  adaptability: number;
}

/** 照片视觉观察结果 */
export interface PhotoObservation {
  furLength: "short" | "medium" | "long" | "uncertain";
  bodyCondition: "skinny" | "normal" | "chubby" | "uncertain";
  ageGroup: "kitten" | "adult" | "senior" | "uncertain";
  faceExpression: "relaxed" | "alert" | "curious" | "anxious" | "uncertain";
  eyeState: "open" | "half_closed" | "closed" | "uncertain";
  primaryColor: string;
  colorPattern: "solid" | "tabby" | "spotted" | "bicolor" | "calico" | "uncertain";
  confidence: number;
  notes: string[];
}

/** 完整分析输入 */
export interface CatAnalysisInput {
  /** 照片（base64 data URI 或 null） */
  photo: string | null;
  /** 行为特征打分 */
  traits: CatTraits;
  /** 用户自由文本描述（可选） */
  customInfo?: string;
  /** 照片观察结果（可选，由 MiniMax 预先分析） */
  photoObservation?: PhotoObservation;
  /** 用户选择的 MBTI 类型（用于生成猫咪形象）*/
  mbtiType?: string;
}

/** 升级版性格分析报告（五段结构）*/
export interface CatAnalysisReport {
  /** 第一层：当前状态观察（照片直接可见） */
  currentState: string;
  /** 第二层：性格倾向推测（带不确定性表述） */
  tendency: string;
  /** 第三层：综合性格画像（结合问答后的完整结论） */
  personality: string;
  /** 相处指南 */
  interactionGuide: InteractionGuide;
  /** 信息来源说明 */
  sourceCredibility: SourceCredibility;
  /** 类型昵称 */
  personalityType: string;
  /** 性格标签（4个） */
  tags: string[];
  /** 免责声明 */
  disclaimer: string;
  /** 动态生成的 MBTI 猫咪人格形象（base64 data URI），生成失败时为 null */
  mbtiCatImage?: string | null;
  /** MBTI 图片生成失败时的结构化错误信息 */
  mbtiImageError?: { code: string; message: string };
}

/** 相处指南 */
export interface InteractionGuide {
  /** 互动偏好 */
  do: string[];
  /** 雷区（应避免的事） */
  avoid: string[];
  /** 安抚方式 */
  calmDown: string[];
  /** 综合建议 */
  summary: string;
}

/** 信息来源与可信度 */
export interface SourceCredibility {
  /** photo 可信度 0-1 */
  photo: number;
  /** traits 问答可信度 0-1 */
  traits: number;
  /** customInfo 文本可信度 0-1 */
  customInfo: number;
  /** 说明文字 */
  note: string;
}

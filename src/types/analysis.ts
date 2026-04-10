/**
 * 猫咪性格分析 - 增强版数据结构
 *
 * 三种输入：
 *   - photo: 照片（base64 或 File）
 *   - traits: 结构化打分 { clinginess, activity, curiosity, adaptability }
 *   - customInfo: 用户自由文本描述（可选）
 *
 * 四段输出：
 *   - observation: 照片视觉观察
 *   - personality: 性格推测（带不确定性）
 *   - adjustment: 用户描述修正
 *   - advice: 具体可执行建议
 */

// ─── 输入类型 ───────────────────────────────────────────────

/** 行为特征分（1-5分制）*/
export interface CatTraits {
  /** 亲人/黏人程度 */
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
  /** 照片观察结果（可选，由 /api/vision 预先分析） */
  photoObservation?: PhotoObservation;
}

// ─── 输出类型 ───────────────────────────────────────────────

/** 增强版性格分析报告 */
export interface CatAnalysisReport {
  /** 照片视觉观察（只描述看到的，不下结论） */
  observation: string;
  /** 性格推测（带行为联想，3-5句） */
  personality: string;
  /** 用户描述带来的修正 */
  adjustment: string;
  /** 场景化相处建议（具体可执行） */
  advice: string[];
  /** 用户可能已注意到的一个细节 */
  detail: string;
  /** 类型昵称 */
  personalityType: string;
  /** 性格标签（4个） */
  tags: string[];
  /** 免责声明 */
  disclaimer: string;
}

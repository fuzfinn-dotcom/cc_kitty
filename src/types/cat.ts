export interface CatProfile {
  name: string;
  furLength: "short" | "medium" | "long" | "uncertain";
  ageGroup: "kitten" | "adult" | "senior" | "uncertain";
}

export interface CatBehavior {
  affection: number;       // 1-5 亲人度
  shyness: number;         // 1-5 怕生程度
  activity: number;        // 1-5 活跃程度
  cuddleAccept: number;    // 1-5 拥抱接受度
  vocalness: number;       // 1-5 爱叫程度
  destructiveness: number;  // 1-5 拆家倾向
  huntingInstinct: number; // 1-5 捕猎本能
  socialDesire: number;     // 1-5 社交意愿
}

// 图片视觉分析结果
export interface VisionResult {
  isCat: boolean;                        // 是否识别为猫
  furLength: "short" | "medium" | "long" | "uncertain";
  primaryColor: string;                   // 主要花色描述
  colorPattern: "solid" | "tabby" | "spotted" | "bicolor" | "calico" | "uncertain";
  bodyCondition: "skinny" | "normal" | "chubby" | "uncertain"; // 体态
  ageGroup: "kitten" | "adult" | "senior" | "uncertain";       // 年龄段
  faceExpression: "relaxed" | "alert" | "curious" | "anxious" | "uncertain"; // 面部表情
  eyeState: "open" | "half_closed" | "closed" | "uncertain";
  confidence: number;                    // 整体识别置信度 0-1
  notes: string[];                        // 其他备注（如品种推测、花色细节等）
  disclaimer: string;                     // 图片分析免责声明
}

export interface CatAnalysisRequest {
  imageData?: string; // base64 encoded image
  imageUrl?: string;
  profile: CatProfile;
  behavior: CatBehavior;
  vision?: VisionResult; // 图片分析结果（可选）
}

export interface CatPersonalityType {
  id: string;
  name: string;
  tags: string[];
  description: string;
  suggestions: string[];
}

// 完整分析结果（含图片分析）
export interface CatAnalysisResult {
  personalityType: CatPersonalityType;
  radarScores: {
    label: string;
    value: number;
  }[];
  analysisText: string;
  disclaimer: string;
  funLine?: string;
  // 图片分析结论
  visionResult?: VisionResult;
  // 升级版字段（五段结构）
  currentState?: string;
  tendency?: string;
  personality?: string;
  interactionGuide?: {
    do: string[];
    avoid: string[];
    calmDown: string[];
    summary: string;
  };
  sourceCredibility?: {
    photo: number;
    traits: number;
    customInfo: number;
    note: string;
  };
  // 旧版兼容字段
  observation?: string;
  adjustment?: string;
  detail?: string;
}

// 纯图片分析 API 响应
export interface VisionApiResponse {
  success: boolean;
  data?: VisionResult;
  error?: string;
}

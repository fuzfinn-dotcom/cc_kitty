import { NextRequest, NextResponse } from "next/server";
import {
  CatAnalysisRequest,
  CatAnalysisResult,
  VisionResult,
} from "@/types/cat";

// ============================================================
// 规则引擎 + 图片分析融合
//
// 融合策略：
// - 图片分析结果仅作为辅助参考，不直接覆盖用户填写的明确信息
// - 图片信息置信度高（>=0.7）时，用于补充/验证用户描述
// - 置信度低（<0.5）或字段为"uncertain"时，忽略该维度
// - 用户填写的信息优先于图片推断
//
// 替换 AI 时：只需将 analyzeByRules() 替换为真实 AI 调用
// ============================================================

// ------------------------
// 性格标签规则
// ------------------------
interface TagRule {
  id: string;
  label: string;
  condition: (b: CatBehavior, v?: VisionResult) => boolean;
}

const TAG_RULES: TagRule[] = [
  {
    id: "黏人",
    label: "黏人",
    condition: (b) => b.affection >= 4 && b.cuddleAccept >= 4,
  },
  {
    id: "慢热警惕",
    label: "慢热警惕",
    condition: (b) => b.shyness >= 4 && b.affection <= 2,
  },
  {
    id: "自来熟",
    label: "自来熟",
    condition: (b) => b.shyness <= 2 && b.socialDesire >= 4,
  },
  {
    id: "探索捣蛋",
    label: "探索捣蛋",
    condition: (b) => b.activity >= 4 && b.destructiveness >= 3 && b.huntingInstinct >= 3,
  },
  {
    id: "话痨",
    label: "话痨",
    condition: (b) => b.vocalness >= 4,
  },
  {
    id: "高冷独立",
    label: "高冷独立",
    condition: (b) => b.affection <= 2 && b.cuddleAccept <= 2 && b.socialDesire <= 2,
  },
  {
    id: "捕猎型",
    label: "捕猎型",
    condition: (b) => b.huntingInstinct >= 4,
  },
  {
    id: "破坏王",
    label: "破坏王",
    condition: (b) => b.destructiveness >= 4,
  },
  {
    id: "安静宅",
    label: "安静宅",
    condition: (b) => b.activity <= 2 && b.vocalness <= 2,
  },
  {
    id: "情绪敏感",
    label: "情绪敏感",
    condition: (b) => b.vocalness >= 3 && b.shyness >= 3,
  },
  {
    id: "社交达人",
    label: "社交达人",
    condition: (b) => b.socialDesire >= 4 && b.shyness <= 2,
  },
  {
    id: "独行侠",
    label: "独行侠",
    condition: (b) => b.socialDesire <= 2 && b.affection <= 3,
  },
  // ---- 以下为图片辅助标签（置信度门槛单独检查）----
  {
    id: "眼神警惕",
    label: "眼神警惕",
    condition: (_, v) =>
      v?.isCat === true &&
      v?.confidence >= 0.7 &&
      v.faceExpression === "alert",
  },
  {
    id: "眼神好奇",
    label: "眼神好奇",
    condition: (_, v) =>
      v?.isCat === true &&
      v?.confidence >= 0.7 &&
      v.faceExpression === "curious",
  },
];

// ------------------------
// 性格类型库
// ------------------------
interface PersonalityArchetype {
  id: string;
  name: string;
  description: string;
  suggestions: [string, string, string];
}

const ARCHETYPES: PersonalityArchetype[] = [
  {
    id: "warm_companion",
    name: "黏人陪伴型",
    description:
      "你的猫咪是个典型的黏人精。它渴望与主人建立深厚的情感联结，喜欢被关注、被抚摸，对拥抱的接受度很高。它会用各种方式表达对你的依赖，是一只非常需要陪伴的小家伙。",
    suggestions: [
      "每天预留专门的抚摸和互动时间，满足它的情感需求",
      "外出时可留下有你气味的衣物，减少它的分离焦虑",
      "它喜欢高处，准备一个靠窗的猫爬架会让它很开心",
    ],
  },
  {
    id: "slow_warm_cautious",
    name: "慢热警惕型",
    description:
      "你的猫咪对陌生人保持高度警惕，需要较长的时间才能建立信任。它对熟悉的人很深情，但表达方式较为内敛，不会过于热情。这种谨慎是它自我保护的方式，值得被尊重。",
    suggestions: [
      "不要强迫它见陌生人，让它按自己的节奏慢慢适应",
      "给它准备纸箱或隧道等藏身之处，增加安全感",
      "用零食和柔和的声音慢慢建立信任，不要急躁",
    ],
  },
  {
    id: "explorer_mischief",
    name: "探索捣蛋型",
    description:
      "你的猫咪精力充沛、好奇心爆棚，是个不折不扣的小探险家。它热爱追逐、扑咬一切移动的物体，旺盛的精力如果得不到释放就会转化为拆家行为。它需要大量的游戏和关注。",
    suggestions: [
      "每天至少两次、每次十五分钟以上的互动游戏",
      "提供猫爬架、逗猫棒等消耗精力的玩具",
      "对破坏行为用正向引导，而不是惩罚它",
    ],
  },
  {
    id: "dramatic_expressive",
    name: "戏精表达型",
    description:
      "你的猫咪情绪丰富、表达欲强烈。它会用各种叫声和肢体语言跟你「说话」，对环境变化和主人情绪都很敏感。它的情绪感染力很强，是家里的开心果。",
    suggestions: [
      "留意它叫声背后的需求，是对食物、关注还是环境有意见",
      "保持生活规律，情绪敏感的它需要可预期的日常",
      "用轻声回应它的「对话」，增强彼此的默契",
    ],
  },
  {
    id: "independent_hunter",
    name: "独立猎手型",
    description:
      "你的猫咪保留着较强的野生本能。它独立自主，不需要频繁的陪伴，但对模拟猎物有着强烈的兴趣。它有较强的领地意识，喜欢巡视自己的王国。",
    suggestions: [
      "提供模拟狩猎的玩具，如逗猫棒、电动老鼠",
      "准备猫抓板或猫抓柱，满足它的磨爪本能",
      "保持生活环境稳定，频繁变化会让它不安",
    ],
  },
  {
    id: "quiet_loner",
    name: "高冷独行型",
    description:
      "你的猫咪是典型的独行侠。它享受独处时光，不需要太多互动，对拥抱和抚摸的兴趣有限。它有自己的节奏和规则，是一种优雅而自我满足的存在。",
    suggestions: [
      "尊重它的独处需求，不要过度打扰",
      "保持距离的陪伴，有时静静待在同一个房间就够了",
      "提供多层级的休息空间，让它能找到最舒适的位置",
    ],
  },
  {
    id: "calm_zazen",
    name: "佛系淡定型",
    description:
      "你的猫咪仿佛已经看透了猫生。它对大多数事情都表现得淡定从容，情绪波动小，不爱叫也不破坏。它是理想的室友，不打扰却温暖常在。",
    suggestions: [
      "保持稳定安静的环境，不要有太大变化",
      "定期体检，关注老年猫的关节和肾脏健康",
      "虽然不爱动，但也要适当引导它活动一下",
    ],
  },
  {
    id: "social_butterfly",
    name: "社交达人型",
    description:
      "你的猫咪天生爱交际，对人和其他猫咪都表现得友好而好奇。它自来熟，见陌生人不怕反而主动凑上去，是家里的社交明星。它需要丰富的社交生活。",
    suggestions: [
      "多带它认识新朋友，或考虑再养一只猫作伴",
      "来访客人时让它自己决定互动程度",
      "独处时提供有声音的玩具，减少社交缺失的孤独感",
    ],
  },
  {
    id: "active_energy",
    name: "活力充沛型",
    description:
      "你的猫咪每天都有使不完的劲，是个彻头彻尾的运动健将。它喜欢跑酷、跳高、追逐任何移动的东西。它旺盛的精力代表着健康，但也需要足够的出口。",
    suggestions: [
      "提供大型猫爬架，让它有足够的空间消耗体力",
      "尝试敏捷训练，释放它的运动天赋",
      "自动逗猫玩具可以在你忙碌时帮它消耗精力",
    ],
  },
  {
    id: "quiet_companion",
    name: "安静陪伴型",
    description:
      "你的猫咪性格温和，安静地陪伴在你身边是它最喜欢的事。它话不多，也不爱闹腾，但会在你需要时静静待着，用存在本身给你最温柔的陪伴。",
    suggestions: [
      "准备一个温暖柔软的猫窝，放在阳光能照到的地方",
      "选择安静的互动方式，如轻声说话、缓慢抚摸",
      "定期检查它的身体状况，不爱动的它容易发胖",
    ],
  },
];

// ------------------------
// 辅助类型
// ------------------------
type CatBehavior = CatAnalysisRequest["behavior"];
type CatProfile = CatAnalysisRequest["profile"];

interface RadarDimension {
  label: string;
  value: number;
}

const clamp = (n: number, min: number, max: number) =>
  Math.min(Math.max(n, min), max);

// ------------------------
// 核心分析函数
// ------------------------

/**
 * 计算性格标签（最多 4 个）
 * 图片分析结果仅在置信度 >= 0.7 时参与计算
 */
function computeTags(behavior: CatBehavior, vision?: VisionResult): string[] {
  const matched = TAG_RULES.filter((rule) => {
    // 图片辅助标签单独判断置信度
    if (rule.id === "眼神警惕" || rule.id === "眼神好奇") {
      return rule.condition(behavior, vision);
    }
    return rule.condition(behavior);
  });
  return matched.slice(0, 4).map((r) => r.label);
}

/**
 * 计算雷达图 5 维评分
 * 行为数据为主，图片信息仅辅助调整（置信度 >= 0.7 时生效）
 */
function computeRadar(
  behavior: CatBehavior,
  vision?: VisionResult
): RadarDimension[] {
  let activity = behavior.activity;
  let curiosity = behavior.huntingInstinct;

  // 图片信息置信度高时，可微调部分维度
  if (vision?.isCat && vision.confidence >= 0.7) {
    if (vision.faceExpression === "alert" && behavior.activity >= 4) {
      curiosity = Math.min(5, curiosity + 1);
    }
  }

  const sociability = Math.round((behavior.affection + behavior.socialDesire) / 2);
  const expressiveness = Math.round((behavior.vocalness + behavior.cuddleAccept) / 2);
  const independence = clamp(
    Math.round((6 - behavior.affection + (6 - behavior.cuddleAccept)) / 2),
    1,
    5
  );

  return [
    { label: "亲人度", value: sociability },
    { label: "活跃度", value: activity },
    { label: "好奇心", value: curiosity },
    { label: "表达力", value: expressiveness },
    { label: "独立性", value: independence },
  ];
}

/**
 * 根据标签和行为数据确定性格类型
 */
function computeArchetype(
  behavior: CatBehavior,
  tags: string[]
): PersonalityArchetype {
  const tagSet = new Set(tags);

  if (tagSet.has("黏人") && !tagSet.has("高冷独立")) {
    return ARCHETYPES.find((a) => a.id === "warm_companion")!;
  }
  if (tagSet.has("慢热警惕")) {
    return ARCHETYPES.find((a) => a.id === "slow_warm_cautious")!;
  }
  if (tagSet.has("探索捣蛋") || tagSet.has("破坏王")) {
    return ARCHETYPES.find((a) => a.id === "explorer_mischief")!;
  }
  if (tagSet.has("话痨") && tagSet.has("情绪敏感")) {
    return ARCHETYPES.find((a) => a.id === "dramatic_expressive")!;
  }
  if (tagSet.has("独行侠") || (tagSet.has("高冷独立") && behavior.socialDesire <= 2)) {
    return ARCHETYPES.find((a) => a.id === "independent_hunter")!;
  }
  if (tagSet.has("社交达人") || tagSet.has("自来熟")) {
    return ARCHETYPES.find((a) => a.id === "social_butterfly")!;
  }
  if (tagSet.has("安静宅") || (behavior.activity <= 2 && behavior.vocalness <= 2)) {
    return ARCHETYPES.find((a) => a.id === "quiet_companion")!;
  }
  if (tagSet.has("佛系淡定")) {
    return ARCHETYPES.find((a) => a.id === "calm_zazen")!;
  }
  if (tagSet.has("捕猎型") && behavior.huntingInstinct >= 4) {
    return ARCHETYPES.find((a) => a.id === "active_energy")!;
  }

  // 默认推断
  const score =
    behavior.affection +
    (6 - behavior.shyness) +
    behavior.activity +
    behavior.cuddleAccept +
    behavior.vocalness +
    behavior.destructiveness;

  if (score >= 25) return ARCHETYPES.find((a) => a.id === "warm_companion")!;
  if (behavior.activity >= 4) return ARCHETYPES.find((a) => a.id === "active_energy")!;
  if (behavior.affection <= 2 && behavior.socialDesire <= 2)
    return ARCHETYPES.find((a) => a.id === "independent_hunter")!;
  return ARCHETYPES.find((a) => a.id === "quiet_companion")!;
}

/**
 * 生成性格分析段落（融合图片信息）
 */
function computeAnalysis(
  profile: CatProfile,
  behavior: CatBehavior,
  tags: string[],
  vision?: VisionResult
): string {
  const furDesc: Record<string, string> = {
    long: "长长的毛发让它看起来格外优雅",
    medium: "中等长度的毛发显得协调而健康",
    short: "短毛的它看起来清爽利落",
  };

  // 图片辅助判断毛发（仅当用户未明确指定或置信度高时）
  const effectiveFur =
    profile.furLength !== "uncertain"
      ? profile.furLength
      : vision?.isCat && vision.confidence >= 0.7 && vision.furLength !== "uncertain"
      ? vision.furLength
      : "medium";

  const ageDesc: Record<string, string> = {
    kitten: "作为幼猫，它的性格可塑性很强，很多习惯还在养成中",
    adult: "成年的它性格已趋于稳定，有着自己固定的行为模式",
    senior: "步入老年的它更加沉稳，行为模式已经完全固化",
    uncertain: "它的年龄特征不太明显，但从行为模式来看已经比较成熟",
  };

  const tagSet = new Set(tags);

  const affectionDesc =
    behavior.affection >= 4
      ? "对主人非常依恋"
      : behavior.affection >= 2
      ? "对主人保持适度的感情"
      : "感情表达较为内敛";

  const activityDesc =
    behavior.activity >= 4
      ? "精力旺盛，每天都像装了马达一样"
      : behavior.activity >= 2
      ? "活动量适中，懂得劳逸结合"
      : "是个典型的安静派宅猫";

  const socialDesc =
    tagSet.has("黏人")
      ? "非常渴望陪伴，不喜欢独处"
      : tagSet.has("高冷独立")
      ? "享受独处时光，不需要过多干预"
      : behavior.socialDesire >= 3
      ? "喜欢与人为伴，也乐于接纳陌生人"
      : "对社交需求不高，更偏好安静的环境";

  // 图片辅助信息段落
  const visionParagraph = buildVisionParagraph(vision);

  const baseText = `${furDesc[effectiveFur]}。${ageDesc[profile.ageGroup] || ageDesc.uncertain}。

${affectionDesc}，${activityDesc}。${socialDesc}。`;

  return visionParagraph ? `${baseText}\n\n${visionParagraph}` : baseText;
}

/**
 * 从图片分析结果构建一段补充描述
 */
function buildVisionParagraph(vision?: VisionResult): string {
  if (!vision?.isCat || vision.confidence < 0.5) return "";

  const parts: string[] = [];

  // 花色与外貌
  if (vision.primaryColor && vision.primaryColor !== "不确定") {
    parts.push(`从照片观察，它拥有${vision.primaryColor}${vision.colorPattern !== "uncertain" ? `（${patternLabel(vision.colorPattern)}花纹）` : ""}的外貌特征。`);
  }

  // 体态
  if (vision.bodyCondition && vision.bodyCondition !== "uncertain") {
    const bodyDesc: Record<string, string> = {
      skinny: "体态偏瘦，可能需要补充更多营养",
      normal: "体态匀称，看起来很健康",
      chubby: "略微圆润，记得控制食量哦",
    };
    parts.push(bodyDesc[vision.bodyCondition] ?? "");
  }

  // 表情
  if (vision.faceExpression && vision.faceExpression !== "uncertain") {
    const exprDesc: Record<string, string> = {
      relaxed: "照片中它的表情非常放松，说明它对当前环境感到安心",
      alert: "它的眼神警觉，似乎在认真观察周围的动静",
      curious: "从表情来看，它对镜头背后的东西很感兴趣",
      anxious: "它的表情略显紧张，可能对环境还不够信任",
    };
    parts.push(exprDesc[vision.faceExpression] ?? "");
  }

  return parts.join("");
}

function patternLabel(p: string): string {
  const map: Record<string, string> = {
    solid: "纯色",
    tabby: "虎斑",
    spotted: "斑点",
    bicolor: "双色",
    calico: "三花",
    uncertain: "",
  };
  return map[p] ?? p;
}

// ------------------------
// 主分析函数
// ------------------------
export function analyzeByRules(
  profile: CatProfile,
  behavior: CatBehavior,
  vision?: VisionResult
): CatAnalysisResult {
  const tags = computeTags(behavior, vision);
  const archetype = computeArchetype(behavior, tags);
  const radarScores = computeRadar(behavior, vision);
  const analysisText = computeAnalysis(profile, behavior, tags, vision);

  return {
    personalityType: {
      id: archetype.id,
      name: archetype.name,
      tags,
      description: archetype.description,
      suggestions: archetype.suggestions as [string, string, string],
    },
    radarScores,
    analysisText,
    disclaimer:
      "本报告基于您填写的行为信息（和/或图片分析结果）生成，仅供娱乐参考，不构成专业行为诊断。每只猫都是独特的个体，实际性格可能与报告有所差异。",
    visionResult: vision,
  };
}

// ------------------------
// API 入口
// ------------------------
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const profile: CatProfile = body.profile;
    const behavior: CatBehavior = body.behavior;
    const vision: VisionResult | undefined = body.vision;

    if (!profile || !behavior) {
      return NextResponse.json({ error: "缺少必要参数" }, { status: 400 });
    }

    // --------------------------------------------------------
    // 接入真实 AI：将 analyzeByRules 替换为 AI 调用即可
    // const result = await callClaudeOrGPT(profile, behavior, vision);
    // --------------------------------------------------------
    const result = analyzeByRules(profile, behavior, vision);

    // 模拟延迟（演示用）
    await new Promise((resolve) => setTimeout(resolve, 600));

    return NextResponse.json(result);
  } catch (error) {
    console.error("[Analyze API]", error);
    return NextResponse.json({ error: "分析失败，请稍后重试" }, { status: 500 });
  }
}

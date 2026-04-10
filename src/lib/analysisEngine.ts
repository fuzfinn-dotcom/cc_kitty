/**
 * 猫咪性格分析引擎（本地规则引擎）
 *
 * 输入：CatAnalysisInput（照片观察 + traits + 用户描述）
 * 输出：CatAnalysisReport（四段结构化报告）
 *
 * 设计原则：
 * - observation：只描述视觉看到的，不下结论
 * - personality：基于 traits 扩展为"结论+行为+场景"，必须带不确定性
 * - adjustment：结合用户描述修正，有冲突时解释原因
 * - advice：行为级具体建议，禁止泛化
 */

import type {
  CatTraits,
  PhotoObservation,
  CatAnalysisInput,
  CatAnalysisReport,
} from "@/types/analysis";

// ─── 工具函数 ───────────────────────────────────────────────

const clamp = (n: number, min: number, max: number) =>
  Math.min(Math.max(n, min), max);

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickN<T>(arr: T[], n: number): T[] {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, n);
}

function map5(
  v: number,
  mappings: { low: string; mid: string; high: string }
): string {
  if (v <= 2) return mappings.low;
  if (v <= 3) return mappings.mid;
  return mappings.high;
}

// ─── observation 生成 ──────────────────────────────────────

function buildObservation(
  photo: string | null,
  photoObs: PhotoObservation | null,
  traits: CatTraits
): string {
  if (!photoObs?.confidence || photoObs.confidence < 0.4) {
    return `从照片来看，画面主体不够清晰，难以提取具体的视觉特征。结合它的行为表现，大概可以推断它的毛发属于中等类型，年龄在成猫范围内。`;
  }

  const parts: string[] = [];

  // 毛发和体型
  const furMap: Record<string, string> = {
    short: "短毛",
    medium: "中毛",
    long: "长毛",
    uncertain: "不确定长度",
  };
  const bodyMap: Record<string, string> = {
    skinny: "略显瘦削",
    normal: "体型匀称",
    chubby: "略显圆润",
    uncertain: "体态不确定",
  };

  if (photoObs.furLength !== "uncertain") {
    parts.push(`毛发为${furMap[photoObs.furLength]}类型，${bodyMap[photoObs.bodyCondition] || "体态正常"}。`);
  }

  // 花色
  if (photoObs.primaryColor && photoObs.primaryColor !== "不确定") {
    const patternMap: Record<string, string> = {
      solid: "纯色",
      tabby: "虎斑纹",
      spotted: "斑点",
      bicolor: "双色",
      calico: "三花",
      uncertain: "",
    };
    const pattern = photoObs.colorPattern !== "uncertain" ? patternMap[photoObs.colorPattern] : "";
    parts.push(
      `主要毛色为${photoObs.primaryColor}${pattern ? `（${pattern}花纹）` : ""}。`
    );
  }

  // 年龄
  const ageMap: Record<string, string> = {
    kitten: "幼猫阶段",
    adult: "成年猫",
    senior: "老年猫阶段",
    uncertain: "年龄特征不太明显",
  };
  if (photoObs.ageGroup !== "uncertain") {
    parts.push(`从外观判断属于${ageMap[photoObs.ageGroup]}。`);
  }

  // 表情和眼神
  const exprMap: Record<string, string> = {
    relaxed: "表情放松自然",
    alert: "眼神警觉",
    curious: "表情好奇",
    anxious: "表情略显紧张",
    uncertain: "表情难以判断",
  };
  const eyeMap: Record<string, string> = {
    open: "眼睛睁大",
    half_closed: "眼睛半闭",
    closed: "眼睛闭合",
    uncertain: "眼神状态不确定",
  };

  if (photoObs.faceExpression !== "uncertain" || photoObs.eyeState !== "uncertain") {
    const expr = exprMap[photoObs.faceExpression] ?? "";
    const eye = eyeMap[photoObs.eyeState] ?? "";
    if (expr || eye) {
      parts.push(`整体呈现${expr}${eye && expr ? "，" : ""}${eye}的状态。`);
    }
  }

  // 照片质量备注
  if (photoObs.confidence < 0.7) {
    parts.push(
      `需要说明的是，这张照片的置信度不高，部分判断可能存在偏差，建议结合日常观察参考。`
    );
  }

  return parts.join("") || "从照片来看，画面特征不够明显，建议结合日常行为观察来判断。";
}

// ─── personality 生成 ──────────────────────────────────────

type Sentence = string;

function buildPersonality(traits: CatTraits): string {
  const lines: Sentence[] = [];

  // ── 黏人/独立性 ──
  const clinginess = traits.clinginess; // 1-5
  if (clinginess >= 4) {
    lines.push(
      `它对人的依赖感比较明显。当你在家里走动时，它大概率会跟在后面；你停下来，它就找个近一点的地方待着。`
    );
    lines.push(
      `这种猫不太能接受长时间被忽略。如果你忙别的事，它可能会主动过来用各种方式引起你的注意——蹭腿、叫、或者直接趴到你正在用的东西上。`
    );
    lines.push(
      `但要注意的是，它虽然黏人，但不一定喜欢被抱。更多时候它只是想待在离你近的地方，而不是被你抱着。`
    );
  } else if (clinginess <= 2) {
    lines.push(
      `它和人保持一种温和的距离感。你在房间里，它不会刻意跟着，但也不会躲起来——更多是各做各的事。`
    );
    lines.push(
      `这类猫的陪伴方式更像「我在你附近，但不打扰你」。你叫它，它可能只是动动耳朵回应一下，但不会特意过来。`
    );
    lines.push(
      `这不代表它不在乎你，只是它的表达方式比较内敛。对它来说，能看到你在就已经够了。`
    );
  } else {
    lines.push(
      `它对人的态度属于中间类型——会关注你的动向，但不会时时刻刻黏着。你在，它安心；你忙，它也能自己待着。`
    );
    lines.push(
      `很多时候它会在你附近找个位置待着，默默观察你在做什么，但不会主动打扰你的节奏。`
    );
    lines.push(
      `如果你主动叫它或者示意，它会过来，但不会太热情。总体来说，它是那种「你来我欢迎，你忙我自己玩」的类型。`
    );
  }

  // ── 活跃/精力 ──
  const activity = traits.activity;
  if (activity >= 4) {
    lines.push(
      `它的精力相当旺盛。白天家里安静的时候，你可能会发现它自己跑来跑去，或者对各种小动静特别敏感。`
    );
    lines.push(
      `这种活跃不一定是破坏性的。它可能只是在消耗过剩的精力——跑酷、扑影子、追虫子，都是它释放能量的方式。`
    );
    lines.push(
      `如果你没有给它安排足够的活动，它很可能会自己找事情做。到时候你觉得它在「捣乱」，其实只是精力没地方去。`
    );
  } else if (activity <= 2) {
    lines.push(
      `它的日常节奏偏慢。大多数时候你看到它，它都在休息或者发呆，不会主动制造动静。`
    );
    lines.push(
      `这类猫对环境的要求也相对稳定。它不喜欢家里突然变得很吵或者有很多变化。对它来说，舒服比新鲜更重要。`
    );
    lines.push(
      `但要注意的是，长期不爱动不一定是好事。如果它突然某天开始满屋子跑，或者行为明显变化，可能是环境里有什么让它不安的东西。`
    );
  } else {
    lines.push(
      `它的活动水平属于正常范围。该安静的时候安静，该跑酷的时候也会跑几圈，节奏感还不错。`
    );
    lines.push(
      `它能自己平衡休息和活跃。你在的时候它可能更活跃一些，你不在的时候它会自己找事情打发时间。`
    );
  }

  // ── 好奇心 ──
  const curiosity = traits.curiosity;
  if (curiosity >= 4) {
    lines.push(
      `它对新鲜事物的反应很直接。一个新袋子、一只箱子、一个你没注意到的角落——它都可能第一时间凑过去看看。`
    );
    lines.push(
      `这种好奇不只是看看而已。它会闻、会伸爪子试探、会把东西拨来拨去，直到它搞清楚这是什么。`
    );
    lines.push(
      `你在家里放个新东西，它可能是家里第一个发现的。如果你发现家里什么东西被它翻动过了，不要惊讶，它只是在满足自己的好奇心。`
    );
  } else if (curiosity <= 2) {
    lines.push(
      `它对环境里的新鲜事物反应比较平淡。新东西放在那里，它可能会多看两眼，但不会刻意凑过去研究。`
    );
    lines.push(
      `这类猫更喜欢自己熟悉的东西和固定的节奏。它对「熟悉」的需求大于对「新鲜」的需求。`
    );
    lines.push(
      `这不是说它没有感知能力，而是它选择把注意力放在更重要的事情上——比如睡觉、观察人，或者待在它觉得最舒服的位置。`
    );
  } else {
    lines.push(
      `它对新鲜事物的态度比较适中。看到新东西会好奇一下，但通常过一会儿就没兴趣了。`
    );
    lines.push(
      `它更愿意把精力放在它觉得有价值的事情上，比如固定的巡视时间、固定的休息位置，这些都是它生活里优先级更高的部分。`
    );
  }

  // ── 适应力 ──
  const adaptability = traits.adaptability;
  if (adaptability >= 4) {
    lines.push(
      `它对环境变化的适应能力比较强。家里来了客人、重新布置过东西、或者有其他变化，它通常能较快调整过来。`
    );
    lines.push(
      `这种适应力也体现在它的日常节奏里。它的作息不一定特别固定，但它能接受变化，不会因为一点小变化就表现出不安。`
    );
    lines.push(
      `如果你经常需要家里有变化，或者经常有客人来，这类猫可能更能接受这种生活方式。`
    );
  } else if (adaptability <= 2) {
    lines.push(
      `它对环境变化比较敏感。家里换了布置、来了陌生人、有新的味道——这些都可能引起它的注意甚至不安。`
    );
    lines.push(
      `这类猫的生活最好保持相对稳定。固定的作息、固定的物品位置、固定的休息区域，这些对它的情绪稳定很重要。`
    );
    lines.push(
      `如果你发现它在某个变化之后突然变得紧张或者躲起来，不需要过度干预。给它一点时间，它会慢慢接受这个变化。`
    );
  } else {
    lines.push(
      `它对环境变化的反应属于中等。明显的大变化它会有反应，但不会过度紧张；小的变化它可能完全不受影响。`
    );
    lines.push(
      `它能接受一定程度的变化，但也有自己的偏好底线。超过这个底线，它可能需要一点时间来适应。`
    );
  }

  return lines.join("\n\n");
}

// ─── adjustment 生成 ────────────────────────────────────────

function buildAdjustment(
  traits: CatTraits,
  customInfo: string | null | undefined
): string {
  if (!customInfo || customInfo.trim().length < 5) {
    return "你没有提供额外的文字描述，以上分析基于照片观察和行为问卷综合得出。如果有更多想补充的，可以在下次分析时填写。";
  }

  const lines: string[] = [];
  const desc = customInfo.trim();

  lines.push(
    `你描述了：${desc}`
  );

  // 简单的关键词冲突检测
  const lowClinginessKw = ["独立", "高冷", "不理人", "自己待着", "不黏人", "冷淡"];
  const highClinginessKw = ["黏人", "总跟着", "要抱", "粘人", "爱蹭", "亲近"];
  const lowActivityKw = ["安静", "不闹", "爱睡觉", "很乖", "很懒", "不发疯"];
  const highActivityKw = ["闹", "跑酷", "拆家", "好动", "活跃", "不停"];
  const lowCuriosityKw = ["不好奇", "不感兴趣", "淡定", "无所谓"];
  const highCuriosityKw = ["好奇", "什么都看", "爱研究", "东闻闻"];

  const hasLowCling = lowClinginessKw.some((k) => desc.includes(k));
  const hasHighCling = highClinginessKw.some((k) => desc.includes(k));
  const hasLowAct = lowActivityKw.some((k) => desc.includes(k));
  const hasHighAct = highActivityKw.some((k) => desc.includes(k));
  const hasLowCur = lowCuriosityKw.some((k) => desc.includes(k));
  const hasHighCur = highCuriosityKw.some((k) => desc.includes(k));

  if (hasLowCling && traits.clinginess >= 4) {
    lines.push(
      `你描述它比较独立，但问卷里它的亲人程度偏高。这里可能存在一个差异：它可能在你面前表现得比较黏人，但在陌生环境或者面对不熟的人时，确实会偏向独立。这是一个正常的两面性。`
    );
  } else if (hasHighCling && traits.clinginess <= 2) {
    lines.push(
      `你描述它很黏人，但问卷结果显示它的亲人程度偏低。一种可能的解释是，它在特定时刻（比如你刚回家时）会表现得很热情，但日常相处中它也能接受自己待着。这两种并不矛盾。`
    );
  }

  if (hasHighAct && traits.activity <= 2) {
    lines.push(
      `你觉得它很闹，但问卷里活跃程度偏低。它可能在某些时段特别活跃（比如你刚回家的时候），但在其他时间很安静。这种时段差异是正常的，不代表你的观察有误。`
    );
  } else if (hasLowAct && traits.activity >= 4) {
    lines.push(
      `你觉得它很安静，但问卷里活跃程度偏高。它可能平时在家里跑酷，但有你在的时候就变得安静——因为你就是它最大的「刺激源」。它只是选择了不同的活跃方式。`
    );
  }

  if (hasHighCur && traits.curiosity <= 2) {
    lines.push(
      `你注意到它对很多东西都感兴趣，但问卷里好奇心评分不高。它可能对某些特定类型的事物特别感兴趣，但对其他的不感兴趣。好奇心是分领域的。`
    );
  }

  if (lines.length === 1) {
    lines.push(
      `综合你的描述和问卷数据，两者的方向基本一致。以下建议会结合你提供的具体情况进行调整。`
    );
  }

  return lines.join("\n\n");
}

// ─── detail 生成 ────────────────────────────────────────────

function buildDetail(traits: CatTraits): string {
  const candidates: string[] = [];

  if (traits.clinginess >= 4) {
    candidates.push(
      `它不会用很大声的方式叫你，而是用一种很轻的、持续的蹭腿或者在你面前走来走去的方式，让你知道它想要你的注意。`
    );
    candidates.push(
      `当你打电话、看视频、或者专注做某件事的时候，它可能会在你旁边找个位置躺下来，时不时看你一眼，确认你还在。`
    );
  } else if (traits.clinginess <= 2) {
    candidates.push(
      `它不会主动跳到你身上或者追着你。它更习惯在同一个空间里各自待着，但会通过不动声色的方式感知你的存在。`
    );
    candidates.push(
      `如果你突然从它的视线里消失，比如去了另一个房间，它可能不会立刻来找你，但会过一会儿起来换个位置——通常是一个能看到你的位置。`
    );
  } else {
    candidates.push(
      `它可能在某些时刻特别粘人，但在另外一些时刻又完全不理你。这种摇摆是正常的，不代表它不喜欢你了。`
    );
    candidates.push(
      `它会用一种很轻的方式表达它的需求——可能只是在你附近待着，或者在你脚边绕一下就走。它不是在撒娇，是在告诉你它在那里。`
    );
  }

  if (traits.activity >= 4) {
    candidates.push(
      `它跑酷的时间点通常比较固定——很多时候是在你快要睡觉或者刚睡醒的时候。如果你发现它在深夜特别活跃，那是它的正常节奏。`
    );
  } else if (traits.activity <= 2) {
    candidates.push(
      `它有一个特别喜欢的休息位置，而且可能不止一个。如果它认定了一个地方，只要那个地方没有被改变，它会一直用。`
    );
  }

  if (traits.curiosity >= 4) {
    candidates.push(
      `当你带回家一个塑料袋或者箱子，它可能是第一个冲过去的。不是因为它缺玩具，而是它的大脑需要新刺激。`
    );
  }

  if (traits.adaptability <= 2) {
    candidates.push(
      `它可能在吃完饭后就会回到自己的固定位置。如果那个位置被占了，它可能会在你旁边重新找一个，而不是将就。`
    );
  }

  return pick(candidates);
}

// ─── advice 生成 ────────────────────────────────────────────

function buildAdvice(traits: CatTraits): string[] {
  const advice: string[] = [];

  // 亲人建议
  if (traits.clinginess >= 4) {
    advice.push(
      `它需要你给它「确定的回应」。不是每件事都要回应，但当它主动来找你的时候，至少给一个简短的互动——一句轻声的回应，或者拍一拍旁边的位置。`
    );
    advice.push(
      `不要突然地冷淡对待它。它能接受你忙，但很难接受你突然的冷落。离开前给它一点信号，回来时给它一个简短的招呼。`
    );
  } else if (traits.clinginess <= 2) {
    advice.push(
      `不要强迫它和你互动。它选择靠近的时候，你就接受；当它想独处的时候，就尊重这个选择。强行的亲热只会让它更想躲开。`
    );
    advice.push(
      `它喜欢在同一个空间里各自做自己的事情。你不需要时刻关注它，它也不需要你时刻关注它。这种舒适的平行感，是它最舒服的状态。`
    );
  } else {
    advice.push(
      `它的需求比较平衡。主动给一些回应是可以的，但也不需要时刻围着它转。找到你们都觉得舒服的互动节奏就好。`
    );
  }

  // 活跃建议
  if (traits.activity >= 4) {
    advice.push(
      `每天安排至少两次、每次十五分钟以上的互动游戏。在它精力最旺盛的时段，用逗猫棒或者追逐玩具把它的精力消耗掉。`
    );
    advice.push(
      `给它提供可以自己玩的玩具，比如电动老鼠或者益智喂食器。这样即使你不在家，它也有东西可以消耗精力。`
    );
    advice.push(
      `如果它在深夜跑酷影响你睡觉，可以白天多消耗它的精力，睡前再进行一次集中的互动游戏。`
    );
  } else if (traits.activity <= 2) {
    advice.push(
      `不需要强迫它运动。它能自己控制节奏，但可以每天用逗猫棒轻轻引导它活动一下，长期不活动对它的健康也不好。`
    );
    advice.push(
      `定期检查它的体重。它不爱动，加上正常喂食，容易发胖。稍微控制一下食量，对它只有好处。`
    );
  }

  // 好奇心建议
  if (traits.curiosity >= 4) {
    advice.push(
      `定期换一些新的玩具或者改变一下家里的小布置，给它的新鲜感。但不要一次给太多，一次一两个就好。`
    );
    advice.push(
      `它可能会对危险物品更感兴趣。把易碎品、有毒植物、清洁剂等放到它够不到的地方。`
    );
    advice.push(
      `给它一些需要动脑筋才能吃到的东西，比如藏了零食的纸团或者益智玩具。这能让它的大脑也得到锻炼。`
    );
  } else if (traits.curiosity <= 2) {
    advice.push(
      `不要用强制的方式让它对事物感兴趣。它不喜欢就是不喜欢，换一个它感兴趣的东西再试，而不是强迫它接受。`
    );
    advice.push(
      `它需要的是稳定和熟悉感，而不是不断的新鲜感。保持它生活环境的稳定，比给它买新玩具更重要。`
    );
  }

  // 适应力建议
  if (traits.adaptability <= 2) {
    advice.push(
      `如果要带它出门或者搬家，提前几天就开始减少环境变化，让它有心理准备。不要突然改变它的作息或者物品位置。`
    );
    advice.push(
      `给它准备一个「安全基地」——一个它可以躲起来、看不到外面的地方。当环境让它不安的时候，它可以选择进去躲着。`
    );
    advice.push(
      `家里来客人的时候，不要强迫它出来打招呼。它选择躲着就让它躲着，客人走了之后它会自己出来的。`
    );
  } else {
    advice.push(
      `它能适应一定程度的变化，但也有个度。大的环境变化最好循序渐进，不要一次全部改变。`
    );
  }

  return advice.slice(0, 4);
}

// ─── 性格类型和标签 ────────────────────────────────────────

function buildPersonalityType(traits: CatTraits): { name: string; tags: string[] } {
  const { clinginess, activity, curiosity, adaptability } = traits;

  const tags: string[] = [];
  let name = "";

  if (clinginess >= 4) tags.push("亲人", "黏人");
  else if (clinginess <= 2) tags.push("独立", "高冷");

  if (activity >= 4) tags.push("活跃", "好动");
  else if (activity <= 2) tags.push("安静", "慵懒");

  if (curiosity >= 4) tags.push("好奇", "爱探索");
  else if (curiosity <= 2) tags.push("淡定", "务实");

  if (adaptability >= 4) tags.push("适应力强");
  else if (adaptability <= 2) tags.push("慢热", "敏感");

  if (tags.length < 2) {
    tags.push("平衡型", "温和");
  }
  if (tags.length > 4) {
    tags.length = 4;
  }

  // 生成一个名字
  if (clinginess >= 4 && activity >= 4) {
    name = "热情活跃派";
  } else if (clinginess >= 4 && activity <= 2) {
    name = "温柔陪伴派";
  } else if (clinginess <= 2 && activity <= 2) {
    name = "高冷独处派";
  } else if (clinginess <= 2 && activity >= 4) {
    name = "独立探索派";
  } else if (curiosity >= 4 && adaptability >= 4) {
    name = "冒险好奇派";
  } else if (adaptability <= 2) {
    name = "慢热敏感派";
  } else {
    name = "平衡自洽派";
  }

  return { name, tags };
}

// ─── 主入口 ────────────────────────────────────────────────

export function generateAnalysisReport(input: CatAnalysisInput): CatAnalysisReport {
  const { photo, traits, customInfo, photoObservation } = input;

  const photoObs = photoObservation ?? null;
  const { name, tags } = buildPersonalityType(traits);

  const observation = buildObservation(photo, photoObs, traits);
  const personality = buildPersonality(traits);
  const adjustment = buildAdjustment(traits, customInfo);
  const detail = buildDetail(traits);
  const advice = buildAdvice(traits);

  return {
    observation,
    personality,
    adjustment,
    detail,
    advice,
    personalityType: name,
    tags,
    disclaimer:
      "本报告基于你提供的照片和行为信息生成，结合你的文字描述进行了调整。仅供参考，每只猫都是独特的个体，实际性格可能与报告有所差异。",
  };
}

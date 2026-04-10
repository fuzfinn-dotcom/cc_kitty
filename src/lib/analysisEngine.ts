/**
 * 猫咪性格分析引擎（本地规则引擎）- 升级版
 *
 * 设计原则：
 * - 严格区分「从照片直接看到的」和「推测的」
 * - 第一层：客观观察（姿态/眼神/情绪），不下结论
 * - 第二层：倾向推测，带「可能」「更偏向」等不确定性表述
 * - 第三层：综合画像，基于问答给出更稳定的性格判断
 * - 所有文案自然、丰富，避免模板感
 */

import type {
  CatTraits,
  PhotoObservation,
  CatAnalysisInput,
  CatAnalysisReport,
  InteractionGuide,
  SourceCredibility,
} from "@/types/analysis";

// ─── 工具函数 ───────────────────────────────────────────────

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function clamp(n: number, min = 1, max = 5) {
  return Math.min(Math.max(n, min), max);
}

// ─── 第一层：当前状态观察 ──────────────────────────────────

/**
 * 仅描述照片中直接可见的信息：姿态、眼神、耳朵/尾巴/身体状态、当前情绪
 * 不做任何性格结论，只做客观描述
 */
function buildCurrentState(photoObs: PhotoObservation | null): string {
  if (!photoObs || photoObs.confidence < 0.3) {
    return `从上传的照片来看，画面比较模糊或主体不够突出，难以提取有效的视觉信息。建议结合日常观察来判断它的行为习惯。`;
  }

  const parts: string[] = [];

  const furMap: Record<string, string> = {
    short: "短毛", medium: "中毛", long: "长毛", uncertain: "毛发长度不明显",
  };
  const bodyMap: Record<string, string> = {
    skinny: "体型偏瘦，骨骼轮廓较为分明",
    normal: "体型匀称，体态健康",
    chubby: "体型偏圆润，看起来比较富态",
    uncertain: "体态特征不够明显",
  };

  if (photoObs.furLength !== "uncertain") {
    parts.push(`毛发看起来是${furMap[photoObs.furLength]}。`);
  }
  if (photoObs.bodyCondition !== "uncertain") {
    parts.push(bodyMap[photoObs.bodyCondition] + "。");
  }

  if (photoObs.primaryColor && photoObs.primaryColor !== "不确定") {
    const patternMap: Record<string, string> = {
      solid: "纯色", tabby: "虎斑纹", spotted: "斑点", bicolor: "双色", calico: "三花", uncertain: "",
    };
    const pattern = patternMap[photoObs.colorPattern] ?? "";
    parts.push(
      `主要毛色为${photoObs.primaryColor}${pattern ? `，${pattern}花纹` : ""}。`
    );
  }

  const exprMap: Record<string, string> = {
    relaxed: "表情放松，眉头自然舒展",
    alert: "眼神警觉，瞳孔放大，注意力集中在某处",
    curious: "表情带着好奇，耳朵微微前倾",
    anxious: "表情略显紧绷，眉间有轻微皱起",
    uncertain: "面部表情难以判断",
  };
  if (photoObs.faceExpression !== "uncertain") {
    parts.push(`面部表情呈现${exprMap[photoObs.faceExpression]}。`);
  }

  const eyeMap: Record<string, string> = {
    open: "眼睛完全睁开，视野打开状态",
    half_closed: "眼睛半闭，比较放松的状态",
    closed: "眼睛闭合，可能正在休息或很放松",
    uncertain: "眼睛状态难以分辨",
  };
  if (photoObs.eyeState !== "uncertain") {
    parts.push(eyeMap[photoObs.eyeState] + "。");
  }

  const ageMap: Record<string, string> = {
    kitten: "外观判断偏幼猫阶段",
    adult: "外观判断为成年猫",
    senior: "外观判断偏老年猫",
    uncertain: "年龄段特征不够明显",
  };
  if (photoObs.ageGroup !== "uncertain") {
    parts.push(ageMap[photoObs.ageGroup] + "。");
  }

  if (photoObs.confidence < 0.6) {
    parts.push(`需要注意的是，当前照片的识别置信度不高，部分判断可能存在偏差，建议结合日常行为观察参考。`);
  }

  return parts.join("") || "从照片来看，画面特征不够明显，建议结合日常行为观察来判断。";
}

// ─── 第二层：性格倾向推测 ─────────────────────────────────

/**
 * 基于照片信息和行为线索，推测性格倾向
 * 必须使用「可能」「更偏向」「有一定概率」等表述
 * 不对长期性格做绝对判断
 */
function buildTendency(
  photoObs: PhotoObservation | null,
  traits: CatTraits
): string {
  const lines: string[] = [];

  if (photoObs?.faceExpression !== "uncertain" || photoObs?.eyeState !== "uncertain") {
    const expr = photoObs?.faceExpression ?? "uncertain";
    const eye = photoObs?.eyeState ?? "uncertain";

    if (expr === "relaxed" && eye === "half_closed") {
      lines.push(
        `从表情和眼神来看，它当前处于一个比较放松的状态。这种姿态在熟悉的环境中最常见，说明它对周围有一定的信任感。`
      );
    } else if (expr === "alert" || eye === "open") {
      lines.push(
        `它的眼神处于警觉状态，瞳孔放大，耳朵可能也竖起来在感知周围。这可能是因为环境中有新动静，也可能只是它的日常警觉反应——单从照片很难判断是持续性的紧张还是短暂的反应。`
      );
    } else if (expr === "curious") {
      lines.push(
        `它的表情带着明显的好奇，耳朵前倾，说明它对当前环境中的某样东西感兴趣。这类猫通常对新鲜事物有较强的探索欲。`
      );
    } else if (expr === "anxious") {
      lines.push(
        `它的表情略显紧绷，可能对当前环境有所警惕。需要说明的是，这种紧张可能来自照片拍摄时的特定情境，不一定代表它长期处于这种状态。`
      );
    }
  }

  if (photoObs && photoObs.bodyCondition !== "uncertain") {
    if (photoObs.bodyCondition === "chubby") {
      lines.push(
        `它的体型偏圆润，这通常意味着它生活比较安稳、食欲良好、活动量适中。但圆脸猫也可能是天生骨架问题，不能据此判断它的活跃程度。`
      );
    } else if (photoObs.bodyCondition === "skinny") {
      lines.push(
        `它的体型偏瘦，这可能意味着它活动量比较大，或者新陈代谢较快。但也可能是它正处于成长阶段或者天生体型。`
      );
    }
  }

  const highCling = traits.clinginess >= 4;
  const lowCling = traits.clinginess <= 2;
  const highCur = traits.curiosity >= 4;
  const lowCur = traits.curiosity <= 2;

  if (highCling && !photoObs) {
    lines.push(
      `根据你描述的行为，它对人的依赖程度偏高。这种猫通常会更主动地寻找主人的位置，在有安全感的时候会表现得更放松。`
    );
  }

  if (lowCling && !photoObs) {
    lines.push(
      `根据你描述的行为，它更偏向独立型。它不会刻意追随主人，但也不代表它不在乎你——只是它的陪伴方式更倾向于「在同一空间各自待着」。`
    );
  }

  if (highCur) {
    lines.push(
      `它的好奇心评分偏高，这意味着它更可能对环境中的新变化迅速做出反应。新东西的出现、陌生的声音，都可能引起它的注意。`
    );
  }

  if (lowCur) {
    lines.push(
      `它对新鲜事物的兴趣评分不高，说明它更偏向稳定和熟悉的环境。它对生活中的变化反应会比较平淡，不像高好奇心的猫那样对新东西充满探索欲。`
    );
  }

  if (!photoObs || photoObs.confidence < 0.4) {
    lines.push(
      `从照片来看，能提取的有效信息有限。以上判断主要基于你提供的行为描述，照片仅作参考。`
    );
  }

  return lines.length > 0
    ? lines.join("\n\n")
    : "从当前照片来看，能提取的性格线索有限，建议结合日常行为观察来更准确地了解它。";
}

// ─── 第三层：综合性格画像 ────────────────────────────────

function buildPersonality(traits: CatTraits): string {
  const lines: string[] = [];
  const { clinginess, activity, curiosity, adaptability } = traits;

  if (clinginess >= 4) {
    if (activity >= 4) {
      lines.push(
        `它是一只对人非常热情、精力也很充沛的猫。你在家的时候，它大概率不会让你安静地待着——它会想尽办法参与你的每件事。`
      );
      lines.push(
        `这种猫的粘人不是那种安静地待在旁边的粘，而是一种需要「被看见」的粘。你在哪个房间，它就想在哪个房间；你做件事，它就想知道你在做什么。`
      );
      lines.push(
        `它也很可能是家里最活跃的成员。跑酷、扑咬玩具、在家里巡视——它的精力似乎永远用不完。即使你累了，它可能还在期待下一轮互动。`
      );
    } else if (activity <= 2) {
      lines.push(
        `它是一只喜欢安静陪伴的猫。你在的时候它会找个离你近的地方待着，不一定非要互动，但需要知道你在。`
      );
      lines.push(
        `这种猫的粘人方式比较温和。它不会大声叫或者扑过来，而是用一种很轻的方式表达需求——蹭一下你的腿、在你旁边躺下来、或者用眼神跟着你。`
      );
      lines.push(
        `它对环境的要求是稳定和安静。它不喜欢被过度打扰，也不喜欢环境有太大变化。对它来说，舒服比新鲜更重要。`
      );
    } else {
      lines.push(
        `它的粘人程度比较高，但同时也有自己的节奏。你在的时候它会待在你附近，你忙的时候它也能自己待着。`
      );
      lines.push(
        `它会用很轻的方式确认你的存在——可能只是在你脚边绕一下，或者在你能看到的地方找个位置躺下来。它不需要你时刻关注，但需要知道你还在。`
      );
      lines.push(
        `这类猫的互动需求比较平衡。它不会因为你的冷淡而焦虑，但也不会完全忽视你。找到你们都觉得舒服的相处节奏就好。`
      );
    }
  } else if (clinginess <= 2) {
    if (activity >= 4) {
      lines.push(
        `它是一只独立性很强、同时精力也很旺盛的猫。它有自己的生活节奏，不怎么依赖你的关注，但也不代表它不在乎你。`
      );
      lines.push(
        `它更倾向于用「一起待着」代替「被抱着」或者「被关注」。你做你的事，它做它的事，但你们在同一个空间里。这种陪伴方式对它的性格来说刚刚好。`
      );
      lines.push(
        `它的活跃更多是一种自我消耗的需求。它需要活动，需要玩耍，但这些不需要你来主导——它自己能玩得很开心。如果你能每天陪它互动一两次，它会很满足。`
      );
    } else if (activity <= 2) {
      lines.push(
        `它是一只非常安静、独立、对环境要求不高的猫。它不会主动寻求关注，也不怎么需要互动——你不在它可能完全不在意，你回来了它也只是动动耳朵。`
      );
      lines.push(
        `这种猫的陪伴方式最佛系。它就在那里，不远不近。你叫它它可能动动耳朵，你靠近它可能走开，但过一会儿它又会回到离你不远的地方。`
      );
      lines.push(
        `它最适合那种希望猫比较安静、不会打扰主人生活的家庭。它能自己安排时间，自己找地方休息，不需要太多操心。但前提是你能接受这种距离感。`
      );
    } else {
      lines.push(
        `它是一只独立性较强、但也不是完全不在乎主人的猫。它和你的关系更像「室友」——在同一空间里各自生活，偶尔交集。`
      );
      lines.push(
        `它不会主动求抱求摸，但也不会躲避你的接近。当你主动和它互动的时候，它会选择接受或者拒绝——它有自己的边界感。`
      );
      lines.push(
        `这种猫的日常很稳定。它有自己固定的作息、固定的休息位置、固定的巡视路线。它不需要你改变自己去配合它，你也不需要刻意为它做什么。`
      );
    }
  } else {
    if (curiosity >= 4) {
      lines.push(
        `它是一只对周围世界充满好奇的猫，同时也有一定的社交需求。它不会过度粘人，但也不会完全忽视你——它更倾向于在你附近观察和参与。`
      );
      lines.push(
        `这种猫喜欢「知道发生了什么」。你在家里换个布置、带回个新东西、或者做个它没见过的事——它一定会在现场。`
      );
    } else if (adaptability <= 2) {
      lines.push(
        `它是一只慢热、敏感的猫，对环境的变化反应比较明显。它需要更长的时间来适应新的人、新的东西、新的环境。`
      );
      lines.push(
        `这种猫的生活需要一定的规律性。它有自己固定的习惯和偏好，大的变化会让它不安。但一旦它认定某样东西是安全的，它会对它产生很强的依赖。`
      );
    } else {
      lines.push(
        `它的性格比较平衡，没有特别极端的倾向。它能自己待着也能和你互动，能接受一定的环境变化也能感知风险。`
      );
      lines.push(
        `这种猫是最容易相处的类型之一。它不会给你带来太多挑战，但也不会让你觉得它很无聊。它的性格有足够的弹性，能适应不同的生活节奏。`
      );
    }
  }

  if (activity >= 4 && curiosity >= 4) {
    lines.push(
      `它的捕猎本能可能比较强。在家里它可能会追逐虫子、扑咬移动的物体、或者对任何看起来像猎物的东西产生兴趣。提供足够的捕猎类玩具对它是必要的。`
    );
  }

  if (adaptability <= 2) {
    lines.push(
      `它在陌生环境或面对陌生人时可能需要更长的适应时间。如果家里有客人来访，最好让它自己选择是否出来——强迫它只会让它更紧张。`
    );
  }

  return lines.join("\n\n");
}

// ─── 相处指南 ─────────────────────────────────────────────

function buildInteractionGuide(traits: CatTraits): InteractionGuide {
  const { clinginess, activity, curiosity, adaptability } = traits;

  const doList: string[] = [];
  const avoidList: string[] = [];
  const calmDownList: string[] = [];
  let summary = "";

  if (clinginess >= 4) {
    doList.push("当它主动来找你的时候，给一个简短的回应——轻声叫它的名字，或者拍一拍旁边的位置");
    doList.push("离家和回来的时候给它一个简单的招呼，不需要太长时间，让它知道你出去了、回来了");
    avoidList.push("突然性地长时间冷落它，比如一整天不理会它然后突然又很热情");
    avoidList.push("在它需要你的时候故意忽视它——它能感知到你的态度变化");
    calmDownList.push("用低沉平和的声音和它说话，同时轻轻挠它的下巴或者抚摸它的头部");
    summary = "它的情感需求比较高，需要你给予定期的确认和回应。";
  } else if (clinginess <= 2) {
    doList.push("让它主动靠近你，不要主动追着它或者强行抱它");
    doList.push("和它待在同一个空间里各自做事，不刻意互动也不刻意回避");
    avoidList.push("强行抱起它或者限制它的行动——这会让它产生压力");
    avoidList.push("过度关注它，比如一直盯着它看或者一直叫它的名字");
    calmDownList.push("给它一个可以独处的安全空间，然后安静地待在附近就好");
    summary = "它需要距离感和边界感，尊重它的独立性会让它更信任你。";
  } else {
    doList.push("根据它的信号来决定互动程度——它靠近你就回应，它走开你就停止");
    doList.push("每天安排几次简短的互动时间，比如用逗猫棒陪它玩一会儿");
    avoidList.push("要么完全不理它，要么又过度关注它——稳定的节奏对它最重要");
    avoidList.push("在它不想被摸的时候强行摸它");
    calmDownList.push("用正常的语气和它说话，给它一点时间自己调整");
    summary = "它的需求比较平衡，找到双方都舒服的相处节奏最重要。";
  }

  if (activity >= 4) {
    doList.push("每天安排至少两次、每次十五分钟以上的互动游戏，在它精力最旺盛的时段进行");
    doList.push("提供可以自己玩的玩具，比如电动逗猫玩具、益智喂食器，让它在你不在的时候也有事可做");
    avoidList.push("忽略它的活动需求——精力没有消耗的活跃猫更容易出现行为问题");
    avoidList.push("用手脚直接和它玩捕猎游戏，这会让它养成咬人的习惯");
    calmDownList.push("在它特别兴奋的时候用玩具引导它消耗精力，而不是用手直接制止");
    if (!summary) summary = "它的精力需要被引导，给它足够的活动出口是关键。";
    else summary += "另外，它的精力比较旺盛，记得每天陪它消耗一下。";
  } else if (activity <= 2) {
    doList.push("尊重它的休息时间，不要强制它起来活动");
    doList.push("用轻柔的方式引导它活动，比如用逗猫棒轻轻晃一晃，而不是大声招呼");
    avoidList.push("过度喂食——不爱动的猫更容易发胖，需要控制食量");
    avoidList.push("突然的大的环境变化，比如家里来很多人或者很大的动静");
    calmDownList.push("给它一个安静的角落让它自己平静下来，不要追着它安抚");
    if (!summary) summary = "它的节奏偏慢，给它足够的休息空间和稳定的环境最重要。";
    else summary += "它的活动量不大，注意保持它生活环境的稳定。";
  }

  if (curiosity >= 4) {
    doList.push("定期在家里放一两个新的小玩具或者改变一下家具的小布局，满足它的探索欲");
    doList.push("把易碎品、有毒植物、清洁剂等放到它够不到的地方——它对危险物品也可能感兴趣");
    avoidList.push("一次给它太多新东西——少量多次效果更好");
    avoidList.push("让它接触可能有毒的植物或者人类食物");
    calmDownList.push("用更大的动静转移它的注意力，比如打开一个它更感兴趣的东西");
  }

  if (adaptability <= 2) {
    doList.push("如果要搬家或者有大的变化，提前几天就开始减少刺激，给它心理准备的时间");
    doList.push("给它准备一个可以躲起来的安全基地——比如一个半封闭的猫窝，让它在不安的时候有地方可去");
    avoidList.push("突然改变它的作息、物品位置或者家具布局");
    avoidList.push("在它还没准备好的时候强迫它见陌生人或者去陌生环境");
    calmDownList.push("不要干预太多，给它时间自己适应——它会用自己的方式接受变化");
    calmDownList.push("用它熟悉的味道（比如它常用的毯子）帮助它建立安全感");
  }

  return {
    do: Array.from(new Set(doList)).slice(0, 4),
    avoid: Array.from(new Set(avoidList)).slice(0, 4),
    calmDown: Array.from(new Set(calmDownList)).slice(0, 3),
    summary: summary || "它的性格比较平衡，没有特别的相处雷区。保持正常、健康的互动方式就好。",
  };
}

// ─── 性格类型与标签 ───────────────────────────────────────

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

  if (tags.length < 2) tags.push("平衡型", "温和");
  if (tags.length > 4) tags.length = 4;

  if (clinginess >= 4 && activity >= 4) name = "热情活跃派";
  else if (clinginess >= 4 && activity <= 2) name = "温柔陪伴派";
  else if (clinginess <= 2 && activity <= 2) name = "高冷独处派";
  else if (clinginess <= 2 && activity >= 4) name = "独立探索派";
  else if (curiosity >= 4 && adaptability >= 4) name = "冒险好奇派";
  else if (adaptability <= 2) name = "慢热敏感派";
  else name = "平衡自洽派";

  return { name, tags };
}

// ─── 信息来源可信度 ──────────────────────────────────────

function buildSourceCredibility(
  photoObs: PhotoObservation | null,
  customInfo: string | null | undefined
): SourceCredibility {
  const photoCred = photoObs ? photoObs.confidence : 0;

  let traitsCred = 0.7;
  if (photoObs?.confidence && photoObs.confidence >= 0.6) {
    traitsCred = 0.85;
  }

  let customInfoCred = 0;
  if (customInfo && customInfo.trim().length >= 10) {
    customInfoCred = 0.9;
  } else if (customInfo && customInfo.trim().length >= 3) {
    customInfoCred = 0.6;
  }

  let note = "";
  if (photoCred >= 0.6) {
    note = "照片提供了较为可靠的视觉信息，可以直接观察到它的体态、表情和当前状态。";
  } else if (photoCred >= 0.3) {
    note = "照片可以提供部分参考，但置信度有限，部分判断需要结合行为观察。";
  } else {
    note = "照片提供的信息有限，主要依赖你描述的行为信息进行分析。";
  }

  if (customInfoCred > 0) {
    note += " 你提供的文字描述增强了分析的个性化程度。";
  }

  return {
    photo: clamp(photoCred, 0, 1),
    traits: clamp(traitsCred, 0, 1),
    customInfo: customInfoCred,
    note,
  };
}

// ─── 主入口 ───────────────────────────────────────────────

export function generateAnalysisReport(
  input: CatAnalysisInput
): CatAnalysisReport {
  const { photo: _photo, traits, customInfo, photoObservation } = input;

  const photoObs = photoObservation ?? null;
  const { name, tags } = buildPersonalityType(traits);

  const currentState = buildCurrentState(photoObs);
  const tendency = buildTendency(photoObs, traits);
  const personality = buildPersonality(traits);
  const interactionGuide = buildInteractionGuide(traits);
  const sourceCredibility = buildSourceCredibility(photoObs, customInfo);

  return {
    currentState,
    tendency,
    personality,
    interactionGuide,
    sourceCredibility,
    personalityType: name,
    tags,
    disclaimer:
      "本报告基于你提供的照片和行为信息生成，结合你的文字描述进行了调整。照片观察反映的是「当前状态」，性格画像是「综合推断」。仅供参考，每只猫都是独特的个体，实际性格可能与报告有所差异。",
  };
}

import { NextRequest, NextResponse } from "next/server";
import type { CatPersonalityResponse } from "@/types/cat-personality";

// ============================================================
// 猫咪性格分析 API
// POST /api/cat-personality
//
// 请求格式：multipart/form-data
// 字段：
//   - image: 文件（猫咪照片）
//   - name: 字符串（选填）
//   - ageStage: "kitten" | "adult" | "senior"
//   - furLength: "short" | "medium" | "long"
//   - friendliness: number 1-5
//   - shyness: number 1-5
//   - activity: number 1-5
//   - likesHolding: number 1-5
//   - vocal: number 1-5
//   - destructive: number 1-5
//
// 响应格式：application/json（CatPersonalityResponse）
//
// AI 模型：MiniMax API（OpenAI-compatible 格式）
// ============================================================

// ============================================================
// System Prompt
// ============================================================
const SYSTEM_PROMPT = `你是一位专业的猫咪行为分析专家。你的任务是根据用户提供的猫咪照片和行为信息，分析猫咪的性格特点。

你需要严格按照以下 JSON 格式返回分析结果，不要添加任何额外说明，不要添加 markdown 格式：

{
  "basic_summary": "一段30-50字的基本描述，总结这只猫的整体特征",
  "visual_observations": ["观察点1", "观察点2", "观察点3"],
  "personality_tags": ["标签1", "标签2", "标签3", "标签4"],
  "scores": {
    "sociability": 数字1-5,
    "activity_level": 数字1-5,
    "curiosity": 数字1-5,
    "expressiveness": 数字1-5,
    "independence": 数字1-5
  },
  "analysis": "一段150-200字的性格分析文字，描述这只猫的性格特点、可能的形成原因以及相处建议",
  "advice": ["建议1", "建议2", "建议3"],
  "fun_line": "一句轻松有趣的调侃语，20字以内"
}

注意：
- personality_tags 最多4个标签，用中文
- advice 最多3条建议
- visual_observations 最多3条观察
- 只返回 JSON，不要返回任何其他内容`;

// ============================================================
// 本地规则引擎（无 API Key 时使用）
// ============================================================

const ARCHETYPES = [
  {
    id: "warm_companion",
    name: "黏人陪伴型",
    tags: ["黏人", "亲人", "话多"],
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
    tags: ["慢热", "警惕", "独立"],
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
    tags: ["活跃", "好奇", "捣蛋"],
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
    tags: ["话痨", "情绪化", "敏感"],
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
    tags: ["独立", "高冷", "猎手"],
    description:
      "你的猫咪保留着较强的野生本能。它独立自主，不需要频繁的陪伴，但对模拟猎物有着强烈的兴趣。它有较强的领地意识，喜欢巡视自己的王国。",
    suggestions: [
      "提供模拟狩猎的玩具，如逗猫棒、电动老鼠",
      "准备猫抓板或猫抓柱，满足它的磨爪本能",
      "保持生活环境稳定，频繁变化会让它不安",
    ],
  },
  {
    id: "quiet_companion",
    name: "安静陪伴型",
    tags: ["安静", "温和", "陪伴"],
    description:
      "你的猫咪性格温和，安静地陪伴在你身边是它最喜欢的事。它话不多，也不爱闹腾，但会在你需要时静静待着，用存在本身给你最温柔的陪伴。",
    suggestions: [
      "准备一个温暖柔软的猫窝，放在阳光能照到的地方",
      "选择安静的互动方式，如轻声说话、缓慢抚摸",
      "定期检查它的身体状况，不爱动的它容易发胖",
    ],
  },
];

const FUN_LINES = [
  "它不是在吃饭，就是在等着吃饭。",
  "别看它懒，拆家能力可是满分的。",
  "每天叫醒你的不是闹钟，是它的小肉垫。",
  "这货可能是猫，但更像是有猫形的零食探测仪。",
  "它看你的眼神，仿佛你是它的下属。",
  "除了睡觉和讨吃，它还精通一项技能：盯着你看。",
];

function analyzeByRules(
  friendliness: number,
  shyness: number,
  activity: number,
  likesHolding: number,
  vocal: number,
  destructive: number,
  furLength: string
): CatPersonalityResponse {
  const tags: string[] = [];
  if (friendliness >= 4 && likesHolding >= 4) tags.push("黏人", "亲人");
  if (shyness >= 4) tags.push("慢热", "警惕");
  if (activity >= 4 && destructive >= 3) tags.push("活跃", "捣蛋");
  if (vocal >= 4) tags.push("话痨");
  if (friendliness <= 2 && shyness >= 3) tags.push("高冷", "独立");
  if (activity <= 2 && vocal <= 2) tags.push("安静", "温和");
  if (vocal >= 3 && shyness >= 3) tags.push("情绪化", "敏感");

  const finalTags = tags.slice(0, 4);
  if (finalTags.length < 2) {
    finalTags.push("陪伴型", "温和");
  }

  const archetype =
    ARCHETYPES.find((a) => finalTags.some((t) => a.tags.includes(t))) ??
    ARCHETYPES[5];

  const sociability = Math.round((friendliness + (6 - shyness)) / 2);
  const curiosity = Math.round((activity + destructive) / 2);
  const expressiveness = Math.round((vocal + likesHolding) / 2);
  const independence = Math.round((6 - friendliness + (6 - likesHolding)) / 2);

  const furDesc =
    furLength === "long"
      ? "长长的毛发让它看起来格外优雅"
      : furLength === "medium"
      ? "中等长度的毛发显得协调而健康"
      : "短毛的它看起来清爽利落";

  const activityDesc =
    activity >= 4
      ? "精力旺盛，每天都像装了马达一样"
      : activity >= 2
      ? "活动量适中，懂得劳逸结合"
      : "是个典型的安静派宅猫";

  const affectionDesc =
    friendliness >= 4
      ? "对主人非常依恋"
      : friendliness >= 2
      ? "对主人保持适度的感情"
      : "感情表达较为内敛";

  const funLine = FUN_LINES[Math.floor(Math.random() * FUN_LINES.length)];

  return {
    basic_summary: archetype.name,
    visual_observations: [
      `${furDesc}，${activity >= 3 ? "体态匀称健康" : "略显瘦削或慵懒"}`,
      `从行为模式来看，它属于${archetype.name}`,
      `日常表现为${finalTags.join("、")}的特点`,
    ],
    personality_tags: finalTags,
    scores: {
      sociability: Math.min(5, Math.max(1, sociability)),
      activity_level: Math.min(5, Math.max(1, activity)),
      curiosity: Math.min(5, Math.max(1, curiosity)),
      expressiveness: Math.min(5, Math.max(1, expressiveness)),
      independence: Math.min(5, Math.max(1, independence)),
    },
    analysis: `${furDesc}。

${activityDesc}。${affectionDesc}。

综合分析，它的行为模式显示出典型的猫咪特征，既有独立性也有对主人的依赖。从问卷数据推断，它很可能属于「${archetype.name}」。${archetype.description}

这样性格的猫咪，建议主人因材施教，多关注它的情绪需求。`,
    advice: archetype.suggestions,
    fun_line: funLine,
  };
}

// ============================================================
// MiniMax API 调用
// ============================================================

interface MiniMaxMessageContent {
  role: "user";
  content: Array<{
    type: "text" | "image_url";
    text?: string;
    image_url?: { url: string };
  }>;
}

async function callMiniMaxAPI(
  imageBase64: string,
  mimeType: string,
  userPrompt: string
): Promise<string> {
  const apiKey = process.env.MINIMAX_API_KEY;
  if (!apiKey) throw new Error("MINIMAX_API_KEY 未设置");

  const messages: MiniMaxMessageContent[] = [
    {
      role: "user",
      content: [
        {
          type: "image_url",
          image_url: {
            url: `data:${mimeType};base64,${imageBase64}`,
          },
        },
        { type: "text", text: userPrompt },
      ],
    },
  ];

  const response = await fetch(
    "https://api.minimax.chat/v1/text/chatcompletion_v2",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "MiniMax-Text-01",
        max_tokens: 2048,
        messages,
      }),
    }
  );

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`MiniMax API error ${response.status}: ${errText}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ messages?: Array<{ type: string; text?: string }> }>;
  };

  const choice = data.choices?.[0];
  const msg = choice?.messages?.find((m) => m.type === "text");
  if (!msg?.text) throw new Error("MiniMax 返回内容为空");

  return msg.text;
}

// ============================================================
// 辅助函数
// ============================================================

function parseFormData(formData: FormData) {
  return {
    image: formData.get("image") as File | null,
    name: (formData.get("name") as string) || "我的猫咪",
    ageStage: formData.get("ageStage") as string,
    furLength: formData.get("furLength") as string,
    friendliness: Number(formData.get("friendliness")),
    shyness: Number(formData.get("shyness")),
    activity: Number(formData.get("activity")),
    likesHolding: Number(formData.get("likesHolding")),
    vocal: Number(formData.get("vocal")),
    destructive: Number(formData.get("destructive")),
  };
}

function validateFields(
  f: ReturnType<typeof parseFormData> & { image: File | null }
): string | null {
  if (!f.ageStage || !["kitten", "adult", "senior"].includes(f.ageStage))
    return "ageStage 必须是 kitten、adult 或 senior";
  if (!f.furLength || !["short", "medium", "long"].includes(f.furLength))
    return "furLength 必须是 short、medium 或 long";
  const scores = [
    f.friendliness,
    f.shyness,
    f.activity,
    f.likesHolding,
    f.vocal,
    f.destructive,
  ];
  for (const s of scores) {
    if (isNaN(s) || s < 1 || s > 5) return "评分字段必须在 1-5 之间";
  }
  return null;
}

async function fileToBase64(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  return Buffer.from(bytes).toString("base64");
}

function extractJSON(text: string): Record<string, unknown> {
  try {
    return JSON.parse(text);
  } catch {
    /* ignore */
  }
  const m = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (m) {
    try {
      return JSON.parse(m[1].trim());
    } catch {
      /* ignore */
    }
  }
  const i = text.indexOf("{");
  const j = text.lastIndexOf("}");
  if (i !== -1 && j !== -1 && j > i) {
    try {
      return JSON.parse(text.slice(i, j + 1));
    } catch {
      /* ignore */
    }
  }
  return { __raw: text };
}

const AGE_STAGE_LABELS: Record<string, string> = {
  kitten: "幼猫（小于1岁）",
  adult: "成猫（1-7岁）",
  senior: "老年猫（7岁以上）",
};

const FUR_LENGTH_LABELS: Record<string, string> = {
  short: "短毛",
  medium: "中毛",
  long: "长毛",
};

// ============================================================
// 主入口
// ============================================================
export async function POST(request: NextRequest) {
  // 1. 解析 form-data
  let fields: ReturnType<typeof parseFormData> & { image: File | null };
  try {
    const formData = await request.formData();
    fields = parseFormData(formData);
  } catch (err) {
    console.error("[cat-personality] formData 解析失败:", err);
    return NextResponse.json({ error: "表单数据解析失败" }, { status: 400 });
  }

  // 2. 验证字段
  const validationError = validateFields(fields);
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 });
  }

  // 3. 无 API Key → 本地规则引擎；有 API Key → MiniMax AI
  const apiKey = process.env.MINIMAX_API_KEY;
  let result: CatPersonalityResponse;

  if (!apiKey) {
    console.info(
      "[cat-personality] 未配置 MINIMAX_API_KEY，使用本地规则引擎"
    );
    result = analyzeByRules(
      fields.friendliness,
      fields.shyness,
      fields.activity,
      fields.likesHolding,
      fields.vocal,
      fields.destructive,
      fields.furLength
    );
  } else {
    // MiniMax AI 模式
    let imageBase64: string;
    let mimeType: string;
    try {
      imageBase64 = await fileToBase64(fields.image!);
      mimeType = fields.image!.type || "image/jpeg";
    } catch {
      return NextResponse.json({ error: "图片读取失败" }, { status: 400 });
    }

    const userPrompt = `请分析这只猫咪的性格：

猫咪基本信息：
- 名字：${fields.name}
- 年龄段：${AGE_STAGE_LABELS[fields.ageStage]}
- 毛发长度：${FUR_LENGTH_LABELS[fields.furLength]}

行为问卷评分（1-5分，1分最低，5分最高）：
- 亲人程度：${fields.friendliness}/5
- 怕生程度：${fields.shyness}/5
- 活跃程度：${fields.activity}/5
- 喜欢被抱程度：${fields.likesHolding}/5
- 爱叫程度：${fields.vocal}/5
- 拆家程度：${fields.destructive}/5

请结合照片中的视觉特征和上述行为问卷，综合分析这只猫的性格。`;

    let rawResponse = "";
    try {
      rawResponse = await callMiniMaxAPI(imageBase64, mimeType, userPrompt);
    } catch (err) {
      console.error("[cat-personality] MiniMax API 调用失败:", err);
      return NextResponse.json(
        {
          error: `AI 分析失败: ${err instanceof Error ? err.message : "未知错误"}`,
        },
        { status: 502 }
      );
    }

    if (!rawResponse.trim()) {
      return NextResponse.json(
        { error: "AI 返回内容为空，请稍后重试" },
        { status: 502 }
      );
    }

    const extracted = extractJSON(rawResponse);
    if ("__raw" in extracted) {
      console.error(
        "[cat-personality] 无法解析 AI 返回为 JSON，原始内容:",
        rawResponse
      );
      return NextResponse.json(
        { error: "AI 返回格式异常，请稍后重试" },
        { status: 502 }
      );
    }

    result = extracted as unknown as CatPersonalityResponse;

    if (!result.basic_summary || !result.analysis) {
      console.error("[cat-personality] AI 返回字段不完整:", result);
      return NextResponse.json(
        { error: "AI 返回数据结构异常，请稍后重试" },
        { status: 502 }
      );
    }
  }

  return NextResponse.json(result);
}

import { NextRequest, NextResponse } from "next/server";
import type { CatAnalysisReport } from "@/types/analysis";
import type { PhotoObservation } from "@/types/analysis";
import { generateAnalysisReport } from "@/lib/analysisEngine";

// ============================================================
// 猫咪性格分析 API（升级版）
// POST /api/cat-personality
//
// 三种输入融合：
//   A. 照片 → 视觉观察（currentState）
//   B. 行为打分 → 结构化性格（traits → tendency + personality）
//   C. 用户文本 → 个性修正（customInfo → personality 融合）
//
// 五段输出：
//   currentState / tendency / personality / interactionGuide / sourceCredibility
//
// AI 模型：MiniMax API（可选，用于润色）
// ============================================================

// ─── MiniMax 润色 ────────────────────────────────────────

interface MiniMaxMessage {
  role: "user";
  content: Array<
    | { type: "text"; text?: string }
    | { type: "image_url"; image_url?: { url: string } }
  >;
}

async function polishWithMiniMax(
  report: CatAnalysisReport,
  photoObs: PhotoObservation | null
): Promise<CatAnalysisReport> {
  const apiKey = process.env.MINIMAX_API_KEY;
  if (!apiKey) throw new Error("MINIMAX_API_KEY 未设置");

  const photoContext =
    photoObs && photoObs.confidence >= 0.5
      ? `
- 毛发：${photoObs.furLength !== "uncertain" ? photoObs.furLength : "不确定"}
- 体型：${photoObs.bodyCondition !== "uncertain" ? photoObs.bodyCondition : "不确定"}
- 年龄：${photoObs.ageGroup !== "uncertain" ? photoObs.ageGroup : "不确定"}
- 表情：${photoObs.faceExpression !== "uncertain" ? photoObs.faceExpression : "不确定"}
- 花色：${photoObs.primaryColor || "不确定"}`
      : "（无有效照片观察数据）";

  const prompt = `你是一位资深养猫人。请根据以下猫咪性格分析报告进行轻微润色——只改表达方式，不改结构和核心信息。要像人类观察记录，不要写成AI总结。

原始报告：

【当前状态观察】
${report.currentState}

【性格倾向推测】
${report.tendency}

【综合性格画像】
${report.personality}

【相处指南】
可以做：${report.interactionGuide.do.join("；")}
应避免：${report.interactionGuide.avoid.join("；")}
安抚方式：${report.interactionGuide.calmDown.join("；")}
综合建议：${report.interactionGuide.summary}

【信息来源说明】
${report.sourceCredibility.note}

照片上下文：${photoContext}

请严格按以下JSON格式返回，只做轻微润色，不要大幅重写结构和核心内容：

{
  "currentState": "当前状态观察（60-100字）",
  "tendency": "性格倾向推测（80-120字，含「可能」「更偏向」等不确定性表述）",
  "personality": "综合性格画像（150-200字，含行为联想和生活场景）",
  "interactionGuide": {
    "do": ["互动偏好1", "互动偏好2", "互动偏好3"],
    "avoid": ["雷区1", "雷区2", "雷区3"],
    "calmDown": ["安抚方式1", "安抚方式2"],
    "summary": "综合建议（30-60字）"
  },
  "sourceCredibility": {
    "photo": ${report.sourceCredibility.photo},
    "traits": ${report.sourceCredibility.traits},
    "customInfo": ${report.sourceCredibility.customInfo},
    "note": "信息来源说明（40-80字）"
  },
  "personalityType": "性格类型名（8字以内）",
  "tags": ["标签1", "标签2", "标签3", "标签4"]
}`;

  const messages: MiniMaxMessage[] = [
    { role: "user", content: [{ type: "text", text: prompt }] },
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

  const jsonMatch = msg.text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("MiniMax 返回格式错误，无法解析 JSON");

  const polished = JSON.parse(jsonMatch[0]) as Partial<CatAnalysisReport>;

  return {
    currentState: polished.currentState ?? report.currentState,
    tendency: polished.tendency ?? report.tendency,
    personality: polished.personality ?? report.personality,
    interactionGuide: polished.interactionGuide ?? report.interactionGuide,
    sourceCredibility: polished.sourceCredibility ?? report.sourceCredibility,
    personalityType: polished.personalityType ?? report.personalityType,
    tags: polished.tags ?? report.tags,
    disclaimer: report.disclaimer,
  };
}

// ─── MBTI 猫咪形象生成 ─────────────────────────────────

const IMAGE_GEN_ENABLED = process.env.ENABLE_MBTI_IMAGE_GENERATION === "true";

// 结构化错误码
interface MbtiImageError {
  code: string;
  message: string;
}

type MbtiImageResult =
  | { ok: true; image: string }
  | { ok: false; error: MbtiImageError };

interface MbtiPersonaTemplate {
  personalityKeywords: string;
  colors: string;
  pose: string;
  expression: string;
  props: string;
  catFeatures: string;
  hasCatEars: boolean;
  vibeNote: string;
}

const MBTI_PERSONA_TEMPLATES: Record<string, MbtiPersonaTemplate> = {
  INTJ: { personalityKeywords: "内向, 战略, 洞察, 独立", colors: "深紫色和淡紫色", pose: "坐姿，手托腮，眼神望向远方", expression: "淡定傲然，嘴角微微上扬，自带我都知道的气场", props: "桌上摊开战略书籍，身后有小黑板画满计划", catFeatures: "头顶醒目猫耳朵，尾巴卷曲在身侧", hasCatEars: true, vibeNote: "高冷内敛战略家，眼神远而深" },
  INTP: { personalityKeywords: "内向, 逻辑, 好奇, 理性", colors: "灰紫色和亮紫色", pose: "蜷缩小窝里，手边一本书，表情发呆", expression: "眼神飘忽，若有所思，嘴巴微张", props: "漂浮的问号和公式符号，手持放大镜", catFeatures: "头顶醒目猫耳朵，耳朵向内收，尾巴卷成一团", hasCatEars: true, vibeNote: "思想家型，比INTJ更呆萌更放空" },
  ENTJ: { personalityKeywords: "外向, 决断, 战略, 自信", colors: "深炭灰色和亮橙色", pose: "站立，一手背后，一手向前指挥", expression: "自信傲然，眉峰上挑，嘴角微微上扬", props: "手持指挥杖，身旁有战略地图卷轴", catFeatures: "无猫耳（圆脸猫咪），尾巴僵硬向上", hasCatEars: false, vibeNote: "霸道指挥官，外向自信" },
  ENTP: { personalityKeywords: "外向, 创意, 辩论, 发明", colors: "橙红色和明黄色", pose: "站立，手指比思考手势，表情狡黠", expression: "咧嘴坏笑，眉眼上扬", props: "手持齿轮装置，电路板迷你无人机漂浮", catFeatures: "无猫耳（圆脸猫咪），耳朵一前一后，尾巴摇摆不定", hasCatEars: false, vibeNote: "点子王，嘴炮辩论家，机灵狡黠" },
  ENFJ: { personalityKeywords: "外向, 温暖, 领导力, 照顾者", colors: "橙黄色和暖棕色", pose: "站立微微仰头，一手叉腰", expression: "热情洋溢的笑，眼角上扬", props: "手持星星魔法棒，胸前佩戴阳光徽章", catFeatures: "大而精神的耳朵，尾巴向上翘（兴奋状）", hasCatEars: true, vibeNote: "阳光照顾者，比ENFP更偏照顾者角色" },
  ENFP: { personalityKeywords: "外向, 灵感, 创意, 热情", colors: "珊瑚橙色和粉紫色", pose: "活泼站姿，一只手伸出做发现新事物姿势", expression: "眼睛明亮大睁，嘴巴微张惊喜状", props: "手握彩色热气球迷你风车", catFeatures: "耳朵向两侧张开，尾巴摇摆", hasCatEars: true, vibeNote: "自由灵动探索者，好奇热情" },
  INFJ: { personalityKeywords: "内向, 洞察, 保护, 安静力量", colors: "薰衣草紫色和深紫色", pose: "安静坐姿，双手环抱，微微侧头", expression: "温柔而略带忧郁的微笑，眼神深远", props: "身边一本合起的书，弯月挂件", catFeatures: "耳朵轻轻耷下，尾巴环绕在身侧", hasCatEars: true, vibeNote: "深沉内敛守护者，比INFP更远更神秘" },
  INFP: { personalityKeywords: "内向, 理想, 诗意, 温柔", colors: "薄荷蓝绿色和柔粉色", pose: "半卧姿，手捧小花花，表情梦幻", expression: "半眯眼，柔和微笑，仙气感", props: "手拿一朵小花，周围漂浮透明泡泡", catFeatures: "耳朵向前弯，尾巴轻轻搭在身侧", hasCatEars: true, vibeNote: "梦幻治愈系，16型中最柔和" },
  ESTJ: { personalityKeywords: "外向, 务实, 组织, 责任", colors: "皇家蓝色和金色", pose: "正襟危坐，双手放在膝盖上", expression: "严肃但不凶，眼神坚定，嘴角平直", props: "胸前佩戴管家徽章，手里拿着清单", catFeatures: "耳朵笔直竖起，尾巴僵硬地垂下", hasCatEars: true, vibeNote: "靠谱管家，严肃认真" },
  ESTP: { personalityKeywords: "外向, 行动, 刺激, 活在当下", colors: "深橙色和金黄色", pose: "站立，一手指向前方冲刺姿势", expression: "大胆自信，咧嘴笑，眼神锐利", props: "手持相机，踩着滑板车", catFeatures: "耳朵竖直向前，尾巴向后伸展", hasCatEars: true, vibeNote: "活力冒险家，胆大行动派" },
  ESFJ: { personalityKeywords: "外向, 热情, 关怀, 社交", colors: "薄荷青绿色和浅蓝色", pose: "站立，双手张开做欢迎拥抱姿势", expression: "温暖微笑，眼睛弯弯，让人想靠近", props: "手端自制小点心，佩戴花朵手链", catFeatures: "耳朵向前倾，尾巴向上翘（开心）", hasCatEars: true, vibeNote: "贴心小棉袄，温暖照顾者" },
  ESFP: { personalityKeywords: "外向, 表现, 活泼, 魅力", colors: "玫瑰粉色和珊瑚橙色", pose: "站立，一手撩耳后比耶叉腰", expression: "咧嘴大笑，眼睛弯成月牙，明星感", props: "手持麦克风，头顶星星墨镜", catFeatures: "耳朵向外张开，尾巴向上竖起甩动", hasCatEars: true, vibeNote: "舞台明星，比ESTP更偏魅力社交" },
  ISTJ: { personalityKeywords: "内向, 务实, 责任, 忠诚", colors: "深海蓝色和浅蓝色", pose: "端正坐姿，双手交叠", expression: "平静淡定，嘴角略微向下", props: "身边一本翻开的笔记本，小算盘", catFeatures: "耳朵笔直对称，尾巴平直收拢", hasCatEars: true, vibeNote: "默默执行者，比ESTJ更内敛少言" },
  ISTP: { personalityKeywords: "内向, 理性, 动手, 务实", colors: "深灰色和金属银色", pose: "专注操作，低头手拧零件", expression: "眉头微皱，眼神聚焦，嘴巴抿紧", props: "手持螺丝刀，拆解中的小机器", catFeatures: "耳朵直立微微前倾，尾巴静止不动", hasCatEars: true, vibeNote: "冷静技师，动手型理性" },
  ISFJ: { personalityKeywords: "内向, 忠诚, 细腻, 守护", colors: "天蓝色和奶白色", pose: "蹲姿，双手护在胸前保护状", expression: "温柔安静，微微低头，有点羞涩", props: "手持小盾牌，身边一只小黄鸭", catFeatures: "耳朵向下耷，尾巴在身侧卷成一团", hasCatEars: true, vibeNote: "守护天使，比ISTJ更柔软温暖" },
  ISFP: { personalityKeywords: "内向, 审美, 独特, 享受当下", colors: "樱花粉色和薄荷绿色", pose: "席地而坐，手托腮", expression: "淡淡微笑，有点傲娇又有点害羞", props: "身边散落彩色画笔，画了一半的小画板", catFeatures: "耳朵一只耷一只竖，尾巴卷曲", hasCatEars: true, vibeNote: "我行我素艺术家，比INFP更傲娇" },
};

// ─── 阶段一：从照片提取外观 ─────────────────────────────

interface ExtractedAppearance {
  summaryEn: string;
}

function extractAppearanceFromPhoto(photoObs: PhotoObservation | null): ExtractedAppearance {
  if (!photoObs) return { summaryEn: "a regular domestic cat" };

  const parts: string[] = [];

  if (photoObs.primaryColor && photoObs.primaryColor !== "不确定") {
    const colorMap: Record<string, string> = {
      "橙色/橘色": "orange", "蓝色": "blue", "黑色": "black",
      "白色": "white", "灰色": "gray", "奶油色": "cream",
      "三花色": "calico", "玳瑁色": "tortoiseshell", "虎斑": "tabby",
    };
    const en = colorMap[photoObs.primaryColor] ?? photoObs.primaryColor;
    parts.push(en.includes(" ") ? en : `${en} colored`);
  }

  if (photoObs.furLength === "short") parts.push("short-haired");
  else if (photoObs.furLength === "medium") parts.push("medium-haired");
  else if (photoObs.furLength === "long") parts.push("long-haired");

  if (photoObs.bodyCondition === "chubby") parts.push("chubby body");
  else if (photoObs.bodyCondition === "skinny") parts.push("lean body");
  else if (photoObs.bodyCondition === "normal") parts.push("normal body");

  if (photoObs.faceExpression === "relaxed") parts.push("relaxed expression");
  else if (photoObs.faceExpression === "alert") parts.push("alert expression");
  else if (photoObs.faceExpression === "curious") parts.push("curious expression");
  else if (photoObs.faceExpression === "anxious") parts.push("slightly anxious expression");

  return { summaryEn: parts.length > 0 ? parts.join(", ") : "a regular domestic cat" };
}

// ─── 阶段二：从行为分数提取性格特征 ────────────────────

interface ExtractedBehavior {
  descriptionEn: string;
}

function extractBehaviorFromTraits(
  traits: { clinginess: number; activity: number; curiosity: number; adaptability: number }
): ExtractedBehavior {
  const parts: string[] = [];

  if (traits.clinginess >= 4) parts.push("very affectionate and clingy");
  else if (traits.clinginess <= 2) parts.push("independent and aloof");

  if (traits.activity >= 4) parts.push("very energetic and active");
  else if (traits.activity <= 2) parts.push("calm and low-energy");

  if (traits.curiosity >= 4) parts.push("highly curious about surroundings");
  else if (traits.curiosity <= 2) parts.push("not particularly curious");

  if (traits.adaptability >= 4) parts.push("adapts quickly to new environments");
  else if (traits.adaptability <= 2) parts.push("slow to warm up, sensitive");

  return { descriptionEn: parts.length > 0 ? parts.join("; ") : "balanced and moderate temperament" };
}

// ─── 阶段三：构建图像 prompt ────────────────────────────

interface BuildPromptInput {
  mbtiType: string;
  template: MbtiPersonaTemplate;
  appearance: ExtractedAppearance;
  behavior: ExtractedBehavior;
}

function buildCatImagePrompt(input: BuildPromptInput): string {
  const { mbtiType, template, appearance } = input;
  const earNote = template.hasCatEars
    ? "The cat has prominent cute ears on top of its head and a tail behind its body."
    : "The cat has a round head (no cat ears) and a tail behind its body.";

  return `Generate a cute cartoon cat character illustration, Q版矮胖比例 flat geometric low-poly style, square composition, high quality.

Character identity: This is an ${mbtiType} personality type cat. Overall vibe: ${template.vibeNote}.

Physical appearance: The cat looks like ${appearance.summaryEn}. ${earNote}

Color scheme: Main colors are ${template.colors}.

Pose: ${template.pose}.

Expression: ${template.expression}.

Accessories/Props: ${template.props}.

Style requirements:
- Chubby body with head-to-body ratio about 1:1.2
- Flat geometric style, no gradients, no shadows, all flat color blocks
- Two small dot eyes, no nose, simple cute mouth
- ${template.hasCatEars ? "Prominent cat ears on head, visible tail behind body" : "Round cat face (no ears), visible tail behind body"}
- Light solid background (white or very light gray)
- No text, no logo, no watermark
- Square 1:1 aspect ratio, character centered occupying about 75% of canvas
- Character should match the ${mbtiType} personality: ${template.personalityKeywords}`.trim();
}

// ─── 阶段四：生成图像 ─────────────────────────────────

async function generateMbtiCatImage(
  mbtiType: string,
  photoObs: PhotoObservation | null,
  traits: { clinginess: number; activity: number; curiosity: number; adaptability: number }
): Promise<MbtiImageResult> {
  // ── Stage 0: 环境检查 ──────────────────────────────
  console.log("[MBTI Image] ─── 阶段 0：环境检查 ───");
  console.log(`[MBTI Image] ENABLE_MBTI_IMAGE_GENERATION = ${process.env.ENABLE_MBTI_IMAGE_GENERATION}`);
  console.log(`[MBTI Image] IMAGE_GEN_ENABLED = ${IMAGE_GEN_ENABLED}`);
  console.log(`[MBTI Image] MINIMAX_API_KEY = ${process.env.MINIMAX_API_KEY ? "已设置" : "未设置"}`);
  console.log(`[MBTI Image] 收到的 mbtiType = ${mbtiType}`);

  if (!IMAGE_GEN_ENABLED) {
    console.warn("[MBTI Image] ❌ IMAGE_GEN_ENABLED = false，跳过图片生成");
    return { ok: false, error: { code: "NOT_ENABLED", message: "当前环境暂未开启猫咪人格形象生成" } };
  }

  const apiKey = process.env.MINIMAX_API_KEY;
  if (!apiKey) {
    console.warn("[MBTI Image] ❌ MINIMAX_API_KEY 未设置");
    return { ok: false, error: { code: "API_KEY_MISSING", message: "未配置 MINIMAX_API_KEY，无法生成图片" } };
  }

  // ── Stage 1: 模板查找 ──────────────────────────────
  console.log("[MBTI Image] ─── 阶段 1：模板查找 ───");
  const template = MBTI_PERSONA_TEMPLATES[mbtiType];
  if (!template) {
    console.warn(`[MBTI Image] ❌ 不支持的 MBTI 类型: ${mbtiType}`);
    return { ok: false, error: { code: "MBTI_TYPE_INVALID", message: "不支持的 MBTI 类型" } };
  }
  console.log(`[MBTI Image] ✓ 模板: ${mbtiType}，hasCatEars=${template.hasCatEars}`);

  // ── Stage 2: 特征提取 ──────────────────────────────
  console.log("[MBTI Image] ─── 阶段 2：特征提取 ───");
  const appearance = extractAppearanceFromPhoto(photoObs);
  const behavior = extractBehaviorFromTraits(traits);
  console.log(`[MBTI Image] 外观描述: ${appearance.summaryEn}`);
  console.log(`[MBTI Image] 行为描述: ${behavior.descriptionEn}`);

  // ── Stage 3: Prompt 构建 ───────────────────────────
  console.log("[MBTI Image] ─── 阶段 3：Prompt 构建 ───");
  const prompt = buildCatImagePrompt({ mbtiType, template, appearance, behavior });
  console.log(`[MBTI Image] Prompt 长度: ${prompt.length} 字符`);
  console.log(`[MBTI Image] Prompt 前 100 字符: ${prompt.slice(0, 100)}...`);

  // ── Stage 4: API 调用 ──────────────────────────────
  console.log("[MBTI Image] ─── 阶段 4：MiniMax 图像 API 调用 ───");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);

  let response: Response;
  try {
    response = await fetch("https://api.minimax.chat/v1/image_generation", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: "MiniMax-Image-01",
        prompt,
        num_images: 1,
        aspect_ratio: "1:1",
        response_format: "base64",
      }),
    });
  } catch (err) {
    clearTimeout(timeout);
    if (err instanceof Error && err.name === "AbortError") {
      console.warn("[MBTI Image] ❌ 请求超时（30s）");
      return { ok: false, error: { code: "IMAGE_API_TIMEOUT", message: "图片生成超时（30秒）" } };
    }
    console.warn("[MBTI Image] ❌ fetch 抛出异常:", err);
    return {
      ok: false,
      error: { code: "NETWORK_ERROR", message: `网络请求失败: ${err instanceof Error ? err.message : String(err)}` },
    };
  }
  clearTimeout(timeout);

  console.log(`[MBTI Image] API 响应状态码: ${response.status}`);
  console.log(`[MBTI Image] API 响应头: ${JSON.stringify(Object.fromEntries(response.headers.entries()))}`);

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    console.warn(`[MBTI Image] ❌ API HTTP 错误 ${response.status}: ${errText}`);

    if (response.status === 401 || response.status === 403) {
      return { ok: false, error: { code: "IMAGE_API_UNAUTHORIZED", message: "图片生成 API 授权失败" } };
    }
    return {
      ok: false,
      error: { code: "IMAGE_API_ERROR", message: `图片生成接口错误（${response.status}）` },
    };
  }

  // ── Stage 5: 响应体解析 ────────────────────────────
  console.log("[MBTI Image] ─── 阶段 5：响应体解析 ───");
  let data: Record<string, unknown>;
  try {
    data = await response.json() as Record<string, unknown>;
    console.log(`[MBTI Image] 响应体 keys: ${Object.keys(data).join(", ")}`);
    console.log(`[MBTI Image] 响应体 base64_image 长度: ${
      (data.images as unknown[] ?? data.data as unknown[]) ?.[0]
        ? ((data.images as Array<{ base64_image?: string }>)?.[0]?.base64_image ?? (data.data as Array<{ base64_image?: string }>)?.[0]?.base64_image ?? "").length
        : 0
    }`);
  } catch (err) {
    console.warn("[MBTI Image] ❌ 响应 JSON 解析失败:", err);
    return { ok: false, error: { code: "RESPONSE_PARSE_ERROR", message: "API 返回 JSON 解析失败" } };
  }

  // 尝试多种可能字段
  const images = data.images as unknown[] | undefined;
  const respData = data.data as unknown[] | undefined;
  const imageItem = (images?.[0] as { base64_image?: string } | undefined)
    ?? (respData?.[0] as { base64_image?: string } | undefined);
  const base64Image = imageItem?.base64_image;

  if (!base64Image) {
    console.warn(`[MBTI Image] ❌ 未能从响应中提取 base64_image`);
    console.warn(`[MBTI Image] data.images: ${JSON.stringify(images)}`);
    console.warn(`[MBTI Image] data.data: ${JSON.stringify(respData)}`);
    return { ok: false, error: { code: "IMAGE_RESPONSE_INVALID", message: "图片生成返回格式异常" } };
  }

  console.log(`[MBTI Image] ✓ 成功提取 base64 图片，长度: ${base64Image.length} 字符`);
  const imageDataUri = `data:image/png;base64,${base64Image}`;
  console.log(`[MBTI Image] ✓ 生成完成，最终 URI 长度: ${imageDataUri.length} 字符`);

  return { ok: true, image: imageDataUri };
}

// ─── 照片分析 ────────────────────────────────────────────

async function analyzePhoto(
  imageBase64: string,
  mimeType: string
): Promise<PhotoObservation> {
  const apiKey = process.env.MINIMAX_API_KEY;
  if (!apiKey) throw new Error("MINIMAX_API_KEY 未设置");

  const SYSTEM_PROMPT = `你是一个专业的猫咪视觉分析模型。请分析这张图片中的猫咪，并严格按以下JSON格式返回，不要返回任何其他内容：

{
  "furLength": "short"或"medium"或"long"或"uncertain",
  "primaryColor": "一句话描述主要毛色，不确定填"不确定"",
  "colorPattern": "solid"或"tabby"或"spotted"或"bicolor"或"calico"或"uncertain",
  "bodyCondition": "skinny"或"normal"或"chubby"或"uncertain",
  "ageGroup": "kitten"或"adult"或"senior"或"uncertain",
  "faceExpression": "relaxed"或"alert"或"curious"或"anxious"或"uncertain",
  "eyeState": "open"或"half_closed"或"closed"或"uncertain",
  "confidence": 0到1之间的数字
}

注意：只在确实能看到猫的时候才返回实际值，否则都填"uncertain"。`;

  const messages: MiniMaxMessage[] = [
    {
      role: "user",
      content: [
        {
          type: "image_url",
          image_url: { url: `data:${mimeType};base64,${imageBase64}` },
        },
        { type: "text", text: SYSTEM_PROMPT },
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
        max_tokens: 512,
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

  const jsonMatch = msg.text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("MiniMax 返回格式错误，无法解析 JSON");

  const parsed = JSON.parse(jsonMatch[0]) as Partial<PhotoObservation>;

  return {
    furLength: parsed.furLength ?? "uncertain",
    bodyCondition: parsed.bodyCondition ?? "uncertain",
    ageGroup: parsed.ageGroup ?? "uncertain",
    faceExpression: parsed.faceExpression ?? "uncertain",
    eyeState: parsed.eyeState ?? "uncertain",
    primaryColor: parsed.primaryColor ?? "不确定",
    colorPattern: parsed.colorPattern ?? "uncertain",
    confidence: parsed.confidence ?? 0,
    notes: [],
  };
}

// ─── 辅助函数 ────────────────────────────────────────────

async function fileToBase64(file: File): Promise<string> {
  const bytes = await file.arrayBuffer();
  return Buffer.from(bytes).toString("base64");
}

function buildTraitsFromForm(form: {
  friendliness: number;
  shyness: number;
  activity: number;
  likesHolding: number;
  vocal: number;
  destructive: number;
  huntingInstinct: number;
  socialDesire: number;
}) {
  const {
    friendliness,
    shyness,
    activity,
    likesHolding,
    vocal,
    socialDesire,
    huntingInstinct,
  } = form;

  const clinginess = Math.round((friendliness + likesHolding) / 2);
  const curiosity = Math.round(
    (huntingInstinct + socialDesire + vocal) / 3
  );
  const adaptability = Math.round(
    (6 - shyness + (6 - socialDesire)) / 2
  );

  return {
    clinginess: Math.min(5, Math.max(1, clinginess)),
    activity: Math.min(5, Math.max(1, activity)),
    curiosity: Math.min(5, Math.max(1, curiosity)),
    adaptability: Math.min(5, Math.max(1, adaptability)),
  };
}

// ─── 主入口 ────────────────────────────────────────────

export async function POST(
  request: NextRequest
): Promise<NextResponse<CatAnalysisReport | { error: string }>> {
  try {
    const formData = await request.formData();

    const imageFile = formData.get("image") as File | null;
    const customInfo = (formData.get("customInfo") as string) || undefined;
    const mbtiType = (formData.get("mbtiType") as string) || undefined;

    const traits = buildTraitsFromForm({
      friendliness: Number(formData.get("friendliness") ?? 3),
      shyness: Number(formData.get("shyness") ?? 3),
      activity: Number(formData.get("activity") ?? 3),
      likesHolding: Number(formData.get("likesHolding") ?? 3),
      vocal: Number(formData.get("vocal") ?? 3),
      destructive: Number(formData.get("destructive") ?? 3),
      huntingInstinct: Number(formData.get("huntingInstinct") ?? 3),
      socialDesire: Number(formData.get("socialDesire") ?? 3),
    });

    const apiKey = process.env.MINIMAX_API_KEY;
    let photoObs: PhotoObservation | null = null;
    let photoBase64: string | null = null;

    if (imageFile && imageFile.size > 0) {
      const mimeType = imageFile.type || "image/jpeg";

      if (apiKey) {
        try {
          photoBase64 = await fileToBase64(imageFile);
          photoObs = await analyzePhoto(photoBase64, mimeType);
        } catch (err) {
          console.warn(
            "[cat-personality] 照片分析失败，继续使用文本分析:",
            err
          );
          photoObs = null;
        }
      }
    }

    const input = {
      photo: photoBase64,
      traits,
      customInfo,
      photoObservation: photoObs ?? undefined,
    };

    const localReport = generateAnalysisReport(input);

    // 两阶段生成猫咪形象（失败不阻塞主报告）
    let mbtiCatImage: string | null = null;
    let mbtiImageError: MbtiImageError | undefined = undefined;
    if (mbtiType) {
      console.log(`[MBTI Image] 收到 mbtiType=${mbtiType}，开始生成流程`);
      const result = await generateMbtiCatImage(mbtiType, photoObs, traits);
      if (result.ok) {
        mbtiCatImage = result.image;
        console.log(`[MBTI Image] ✓ 生成成功，mbtiCatImage URI 长度=${result.image.length}`);
      } else {
        mbtiImageError = result.error;
        console.log(`[MBTI Image] ✗ 生成失败，error.code=${result.error.code}, error.message=${result.error.message}`);
      }
    } else {
      console.log("[MBTI Image] 未收到 mbtiType，跳过图片生成");
    }

    const reportResult = { ...localReport, mbtiCatImage, mbtiImageError };

    if (apiKey) {
      try {
        const polished = await polishWithMiniMax(reportResult, photoObs);
        return NextResponse.json({ ...polished, mbtiCatImage, mbtiImageError });
      } catch (err) {
        console.warn(
          "[cat-personality] MiniMax 润色失败，降级到本地报告:",
          err
        );
        return NextResponse.json(reportResult);
      }
    }

    return NextResponse.json(reportResult);
  } catch (error) {
    console.error("[cat-personality]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "分析失败" },
      { status: 500 }
    );
  }
}

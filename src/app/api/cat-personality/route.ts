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

    if (apiKey) {
      try {
        const polished = await polishWithMiniMax(localReport, photoObs);
        return NextResponse.json(polished);
      } catch (err) {
        console.warn(
          "[cat-personality] MiniMax 润色失败，降级到本地报告:",
          err
        );
        return NextResponse.json(localReport);
      }
    }

    return NextResponse.json(localReport);
  } catch (error) {
    console.error("[cat-personality]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "分析失败" },
      { status: 500 }
    );
  }
}

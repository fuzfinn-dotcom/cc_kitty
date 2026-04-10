import { NextRequest, NextResponse } from "next/server";
import type { VisionApiResponse, VisionResult } from "@/types/cat";

// ============================================================
// 视觉分析 API
// POST /api/vision
//
// AI 模型：MiniMax API（OpenAI-compatible 格式）
// 环境变量：MINIMAX_API_KEY
// ============================================================

const SYSTEM_PROMPT = `你是一个专业的猫咪视觉分析模型。请分析这张图片中的猫咪（如果画面中有猫的话），并以 JSON 格式返回分析结果。

返回格式要求（严格按照这个 JSON 结构，不要返回任何其他内容）：
{
  "isCat": true或false，表示画面主体是否为猫，
  "furLength": "short"或"medium"或"long"或"uncertain"，表示毛发长度，
  "primaryColor": 一句话描述主要毛色，如"棕色虎斑"或"纯白色"，如果不确定填"不确定"，
  "colorPattern": "solid"或"tabby"或"spotted"或"bicolor"或"calico"或"uncertain"，表示花纹类型，
  "bodyCondition": "skinny"或"normal"或"chubby"或"uncertain"，表示体态胖瘦，
  "ageGroup": "kitten"或"adult"或"senior"或"uncertain"，表示年龄段，
  "faceExpression": "relaxed"或"alert"或"curious"或"anxious"或"uncertain"，表示面部表情，
  "eyeState": "open"或"half_closed"或"closed"或"uncertain"，表示眼睛状态，
  "confidence": 0到1之间的数字，表示整体识别置信度，
  "notes": ["备注1", "备注2"]，最多3条，记录品种推测、花色细节等额外观察，
  "disclaimer": "图片分析仅供参考，实际情况可能有所不同"
}

请注意：
- 只有在有猫的情况下才将 isCat 设为 true
- 如果画面中没有猫，或猫太小/太模糊无法判断，将所有字段设为"uncertain"或false
- confidence 低于 0.5 时，相关字段应该为"uncertain"
- notes 中可以写品种推测，但置信度低时要说明`;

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

async function analyzeWithMiniMax(imageBase64: string, mimeType: string): Promise<VisionResult> {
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
        max_tokens: 1024,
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

  const text = msg.text;

  // 提取 JSON
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("MiniMax 返回格式错误，无法解析 JSON");

  return JSON.parse(jsonMatch[0]) as VisionResult;
}

// ============================================================
// Mock 视觉分析（无 API Key 时使用）
// ============================================================

function analyzeWithMock(): VisionResult {
  const rng = Math.random();
  return {
    isCat: rng > 0.05,
    furLength: (["short", "medium", "long"] as const)[Math.floor(Math.random() * 3)],
    primaryColor: ["橘色虎斑", "灰色虎斑", "纯白色", "黑色", "三花色", "奶油色"][
      Math.floor(Math.random() * 6)
    ],
    colorPattern: (["solid", "tabby", "spotted", "bicolor", "calico"] as const)[
      Math.floor(Math.random() * 5)
    ],
    bodyCondition: (["skinny", "normal", "chubby"] as const)[Math.floor(Math.random() * 3)],
    ageGroup: (["kitten", "adult", "senior"] as const)[Math.floor(Math.random() * 3)],
    faceExpression: (["relaxed", "alert", "curious", "anxious"] as const)[
      Math.floor(Math.random() * 4)
    ],
    eyeState: (["open", "half_closed", "closed"] as const)[Math.floor(Math.random() * 3)],
    confidence: 0.6 + Math.random() * 0.3,
    notes: ["图片分析为演示模式，实际结果以真实 AI 分析为准"],
    disclaimer: "图片分析仅供参考，实际情况可能有所不同",
  };
}

// ============================================================
// 主入口
// ============================================================
export async function POST(
  request: NextRequest
): Promise<NextResponse<VisionApiResponse>> {
  try {
    const body = await request.json();
    const imageData: string | undefined = body.imageData;

    if (!imageData) {
      return NextResponse.json(
        { success: false, error: "未提供图片数据" },
        { status: 400 }
      );
    }

    const apiKey = process.env.MINIMAX_API_KEY;
    let vision: VisionResult;

    if (!apiKey) {
      console.info("[Vision API] 未配置 MINIMAX_API_KEY，使用 Mock 模式");
      vision = analyzeWithMock();
    } else {
      // 去掉 data URI 前缀，保留纯 base64
      const base64 = imageData
        .replace(/^data:image\/\w+;base64,/, "")
        .replace(/^data:image\/\w+,/, "");
      const mimeType = imageData.match(/data:([^;]+)/)?.[1] ?? "image/jpeg";
      vision = await analyzeWithMiniMax(base64, mimeType);
    }

    return NextResponse.json({ success: true, data: vision });
  } catch (error) {
    console.error("[Vision API]", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "图片分析失败",
      },
      { status: 500 }
    );
  }
}

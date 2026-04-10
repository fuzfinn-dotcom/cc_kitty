import { NextRequest, NextResponse } from "next/server";
import { VisionApiResponse, VisionResult } from "@/types/cat";

// ============================================================
// 视觉分析 API
//
// 接入真实 AI 时：
// 1. 设置环境变量 ANTHROPIC_API_KEY（Claude）或 OPENAI_API_KEY（GPT-4V）
// 2. 取消下方 "USE_REAL_AI" 注释，注释掉 MOCK 模式
// 3. 确保 package.json 中添加了 @anthropic-ai/sdk 或 openai 依赖
// ============================================================

const USE_REAL_AI = false; // 正式上线时改为 true

// ------------------------
// Claude 视觉分析（真实 AI）
// ------------------------
async function analyzeWithClaude(imageData: string): Promise<VisionResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY 未设置");

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-7-20250514",
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: "image/jpeg",
                data: imageData.replace("data:image/jpeg;base64,", "").replace("data:image/png;base64,", "").replace("data:image/webp;base64,", ""),
              },
            },
            {
              type: "text",
              text: `你是一个专业的猫咪视觉分析模型。请分析这张图片中的猫咪（如果画面中有猫的话），并以 JSON 格式返回分析结果。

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
- notes 中可以写品种推测（如"可能有点缅因猫血统"），但置信度低时要说明`,
            },
          ],
        },
      ],
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Claude API error: ${response.status} - ${err}`);
  }

  const data = await response.json();
  const content = data.content?.[0]?.text;
  if (!content) throw new Error("Claude 返回内容为空");

  // 提取 JSON
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("Claude 返回格式错误，无法解析 JSON");
  return JSON.parse(jsonMatch[0]) as VisionResult;
}

// ------------------------
// Mock 视觉分析（无 API Key 时使用）
// ------------------------
function analyzeWithMock(): VisionResult {
  // 模拟返回有一定随机性的结果
  const rng = Math.random();
  return {
    isCat: rng > 0.05, // 95% 概率识别为猫
    furLength: (["short", "medium", "long"] as const)[Math.floor(Math.random() * 3)],
    primaryColor: ["橘色虎斑", "灰色虎斑", "纯白色", "黑色", "三花色", "奶油色"][Math.floor(Math.random() * 6)],
    colorPattern: (["solid", "tabby", "spotted", "bicolor", "calico"] as const)[Math.floor(Math.random() * 5)],
    bodyCondition: (["skinny", "normal", "chubby"] as const)[Math.floor(Math.random() * 3)],
    ageGroup: (["kitten", "adult", "senior"] as const)[Math.floor(Math.random() * 3)],
    faceExpression: (["relaxed", "alert", "curious", "anxious"] as const)[Math.floor(Math.random() * 4)],
    eyeState: (["open", "half_closed", "closed"] as const)[Math.floor(Math.random() * 3)],
    confidence: 0.6 + Math.random() * 0.3, // 0.6~0.9
    notes: ["图片分析为演示模式，实际结果以真实 AI 分析为准"],
    disclaimer: "图片分析仅供参考，实际情况可能有所不同",
  };
}

// ------------------------
// 主入口
// ------------------------
export async function POST(request: NextRequest): Promise<NextResponse<VisionApiResponse>> {
  try {
    const body = await request.json();
    const imageData: string | undefined = body.imageData;

    if (!imageData) {
      return NextResponse.json({ success: false, error: "未提供图片数据" }, { status: 400 });
    }

    let vision: VisionResult;

    if (USE_REAL_AI) {
      vision = await analyzeWithClaude(imageData);
    } else {
      // 无 API Key 时返回 Mock 结果，方便本地调试
      vision = analyzeWithMock();
    }

    return NextResponse.json({ success: true, data: vision });
  } catch (error) {
    console.error("[Vision API]", error);
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : "图片分析失败" },
      { status: 500 }
    );
  }
}

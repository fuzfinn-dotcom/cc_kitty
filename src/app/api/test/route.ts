import { NextRequest, NextResponse } from "next/server";
import { mbtiProfiles, DEFAULT_PROFILE, type MbtiProfile } from "@/lib/mbtiProfiles";

// ============================================================
// 小猫 MBTI 测试报告 API
// POST /api/test
//
// 请求格式：application/json
// { type: string, percentage: { EI, SN, TF, JP } }
//
// 响应格式：MBTIReport
// ============================================================

interface MBTIReport {
  type: string;
  title: string;
  keywords: string[];
  summary: string;
  daily: string;
  emotion: string;
  relationship: string;
  detail: string;
  advice: string[];
  closing: string;
  percentage: {
    EI: number;
    SN: number;
    TF: number;
    JP: number;
  };
}

// ============================================================
// MiniMax 轻度润色
// ============================================================

interface MiniMaxMessage {
  role: "user";
  content: Array<{ type: "text"; text?: string }>;
}

async function polishWithMiniMax(base: MbtiProfile, type: string): Promise<MbtiProfile> {
  const apiKey = process.env.MINIMAX_API_KEY;
  if (!apiKey) throw new Error("MINIMAX_API_KEY 未设置");

  const prompt = `你是一位资深养猫人，文笔自然。请对以下猫咪性格报告进行轻微润色——只改表达方式，不改结构和原意。不要写成AI总结，要像人类观察记录。

原始报告（${type}）：

标题：${base.title}
关键词：${base.keywords.join("、")}
一句话总结：${base.summary}
日常状态：${base.daily}
情绪表达：${base.emotion}
相处方式：${base.relationship}
细节观察：${base.detail}
相处建议：${base.advice.join("；")}
猫设总结：${base.closing}

请严格按以下JSON格式返回，只做轻微润色，不要大幅重写：

{
  "title": "标题（5字以内）",
  "keywords": ["词1", "词2", "词3", "词4"],
  "summary": "一句话总结（30字以内）",
  "daily": "日常状态（80-120字）",
  "emotion": "情绪表达（80-120字）",
  "relationship": "相处方式（80-120字）",
  "detail": "细节观察（80-120字）",
  "advice": ["建议1", "建议2", "建议3"],
  "closing": "猫设总结（20字以内，适合截图传播）"
}`;

  const messages: MiniMaxMessage[] = [
    { role: "user", content: [{ type: "text", text: prompt }] },
  ];

  const response = await fetch("https://api.minimax.chat/v1/text/chatcompletion_v2", {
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
  });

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

  return JSON.parse(jsonMatch[0]) as MbtiProfile;
}

// ============================================================
// 主入口
// ============================================================

export async function POST(request: NextRequest): Promise<NextResponse<MBTIReport | { error: string }>> {
  try {
    const body = await request.json();
    const { type, percentage } = body as {
      type: string;
      percentage: { EI: number; SN: number; TF: number; JP: number };
    };

    if (!type || typeof type !== "string" || type.length !== 4) {
      return NextResponse.json({ error: "无效的 MBTI 类型" }, { status: 400 });
    }

    const upperType = type.toUpperCase();
    const baseProfile = mbtiProfiles[upperType] ?? DEFAULT_PROFILE;

    const apiKey = process.env.MINIMAX_API_KEY;

    let profile: MbtiProfile;
    if (!apiKey) {
      // 无 API Key，直接使用本地模板
      console.info("[Test API] 未配置 MINIMAX_API_KEY，使用本地模板");
      profile = baseProfile;
    } else {
      // 有 API Key，调用 MiniMax 轻度润色
      try {
        profile = await polishWithMiniMax(baseProfile, upperType);
      } catch (err) {
        console.error("[Test API] MiniMax 调用失败，降级到本地模板:", err);
        profile = baseProfile;
      }
    }

    const report: MBTIReport = {
      type: upperType,
      title: profile.title,
      keywords: profile.keywords,
      summary: profile.summary,
      daily: profile.daily,
      emotion: profile.emotion,
      relationship: profile.relationship,
      detail: profile.detail,
      advice: profile.advice,
      closing: profile.closing,
      percentage: percentage ?? { EI: 50, SN: 50, TF: 50, JP: 50 },
    };

    return NextResponse.json(report);
  } catch (error) {
    console.error("[Test API]", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "分析失败" },
      { status: 500 }
    );
  }
}

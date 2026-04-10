import { NextRequest, NextResponse } from "next/server";
import type { CatAnalysisRequest } from "@/types/cat";
import { analyzeByRules } from "@/lib/cat-analysis";

// ============================================================
// 猫咪性格分析 API
// POST /api/analyze
//
// 请求格式：application/json
// {
//   profile: CatProfile
//   behavior: CatBehavior
//   vision?: VisionResult   // 可选，图片分析结果
// }
//
// 替换 AI 时，只需将 analyzeByRules() 替换为真实 AI 调用
// ============================================================

type CatBehavior = CatAnalysisRequest["behavior"];
type CatProfile = CatAnalysisRequest["profile"];

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const profile: CatProfile = body.profile;
    const behavior: CatBehavior = body.behavior;
    const vision = body.vision;

    if (!profile || !behavior) {
      return NextResponse.json({ error: "缺少必要参数" }, { status: 400 });
    }

    // --------------------------------------------------------
    // 接入真实 AI 时，替换这一行：
    // const result = await callClaudeOrGPT(profile, behavior, vision);
    // --------------------------------------------------------
    const result = analyzeByRules(profile, behavior, vision);

    // 模拟延迟（演示用，上线时删除）
    await new Promise((resolve) => setTimeout(resolve, 600));

    return NextResponse.json(result);
  } catch (error) {
    console.error("[Analyze API]", error);
    return NextResponse.json({ error: "分析失败，请稍后重试" }, { status: 500 });
  }
}

"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { CatProfile, VisionResult } from "@/types/cat";
import { ArrowLeft, ArrowRight, PawPrint, Loader2, Sparkles, AlertCircle, Edit2 } from "lucide-react";
import { cn } from "@/lib/utils";

// ─── 5 道精选问答（弥补照片局限）─────────────────────────

interface CatQuestions {
  strangerReaction: number;   // 面对陌生人紧张程度 1-5
  seekAttention: number;       // 主动求摸/求陪伴程度 1-5
  adaptationSpeed: number;     // 新环境适应速度 1-5
  startleResponse: number;     // 对声音/气味/突然动作敏感度 1-5
  explorationLevel: number;    // 安静观察 vs 主动探索 1-5
}

const furOptions: { value: CatProfile["furLength"]; label: string }[] = [
  { value: "short", label: "短毛" },
  { value: "medium", label: "中毛" },
  { value: "long", label: "长毛" },
];

const ageOptions: { value: CatProfile["ageGroup"]; label: string }[] = [
  { value: "kitten", label: "幼猫 (< 1岁)" },
  { value: "adult", label: "成猫 (1-7岁)" },
  { value: "senior", label: "老年猫 (> 7岁)" },
];

// 5 道精选问题，专门弥补照片无法判断的信息
const behaviorQuestions: {
  key: keyof CatQuestions;
  label: string;
  leftLabel: string;
  rightLabel: string;
  tip?: string;
}[] = [
  {
    key: "strangerReaction",
    label: "面对陌生人时",
    leftLabel: "自来熟",
    rightLabel: "很紧张害怕",
    tip: "照片无法看出这点",
  },
  {
    key: "seekAttention",
    label: "主动求摸 / 求陪伴",
    leftLabel: "很少主动",
    rightLabel: "经常蹭腿求关注",
    tip: "这是性格核心指标",
  },
  {
    key: "adaptationSpeed",
    label: "对新环境的适应速度",
    leftLabel: "很慢，需要好几天",
    rightLabel: "很快，一两天就熟悉",
    tip: "关系它的安全感来源",
  },
  {
    key: "startleResponse",
    label: "对声音 / 气味 / 突然动作",
    leftLabel: "几乎不在意",
    rightLabel: "很容易被吓到",
    tip: "反映它的神经敏感度",
  },
  {
    key: "explorationLevel",
    label: "日常更偏",
    leftLabel: "安静观察",
    rightLabel: "主动探索",
    tip: "说明它的精力分配方式",
  },
];

const scaleLabels = ["1", "2", "3", "4", "5"];

const furLabels: Record<string, string> = {
  short: "短毛", medium: "中毛", long: "长毛", uncertain: "不确定",
};
const ageLabels: Record<string, string> = {
  kitten: "幼猫", adult: "成猫", senior: "老年猫", uncertain: "不确定",
};
const exprLabels: Record<string, string> = {
  relaxed: "放松", alert: "警觉", curious: "好奇", anxious: "焦虑", uncertain: "不确定",
};
const bodyLabels: Record<string, string> = {
  skinny: "偏瘦", normal: "体态正常", chubby: "微胖", uncertain: "不确定",
};

function VisionCard({
  vision,
  imageData,
  onEdit,
}: {
  vision: VisionResult;
  imageData: string | null;
  onEdit: () => void;
}) {
  return (
    <Card className="bg-gradient-to-br from-primary/5 to-amber-50 border-primary/20">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            图片分析参考
          </CardTitle>
          <button
            onClick={onEdit}
            className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1 transition-colors"
          >
            <Edit2 className="w-3 h-3" />
            修改
          </button>
        </div>
        <p className="text-xs text-muted-foreground">{vision.disclaimer}</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* 猫咪图片预览 */}
        {imageData && (
          <div className="relative w-full h-32 rounded-lg overflow-hidden bg-gradient-to-br from-orange-100 to-amber-100">
            <Image
              src={imageData}
              alt="你的猫咪"
              fill
              className="object-contain"
            />
          </div>
        )}

        {!vision.isCat ? (
          <div className="flex items-start gap-2 text-sm text-amber-700 bg-amber-50 rounded-lg p-3">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>未能从照片中识别到猫咪，已跳过图片分析</span>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <VisionField
                label="毛发长度"
                aiValue={furLabels[vision.furLength]}
                uncertain={vision.furLength === "uncertain"}
              />
              <VisionField
                label="年龄段"
                aiValue={ageLabels[vision.ageGroup]}
                uncertain={vision.ageGroup === "uncertain"}
              />
              <VisionField
                label="面部表情"
                aiValue={exprLabels[vision.faceExpression]}
                uncertain={vision.faceExpression === "uncertain"}
              />
              <VisionField
                label="体态"
                aiValue={bodyLabels[vision.bodyCondition]}
                uncertain={vision.bodyCondition === "uncertain"}
              />
            </div>
            {vision.primaryColor && vision.primaryColor !== "不确定" && (
              <p className="text-xs text-muted-foreground">
                花色：{vision.primaryColor}
              </p>
            )}
            {vision.notes && vision.notes.length > 0 && (
              <p className="text-xs text-muted-foreground/70">
                {vision.notes.join(" · ")}
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function VisionField({
  label,
  aiValue,
  uncertain,
}: {
  label: string;
  aiValue: string;
  uncertain?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs",
        uncertain
          ? "bg-gray-50 border-gray-200"
          : "bg-primary/5 border-primary/20"
      )}
    >
      <span className="text-muted-foreground">{label}：</span>
      <span className={cn("font-medium", uncertain ? "text-muted-foreground/70" : "text-primary")}>
        {aiValue}
      </span>
      {uncertain && (
        <span className="text-[10px] text-muted-foreground/50 ml-0.5">(不确定)</span>
      )}
    </div>
  );
}

export default function FormPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [visionResult, setVisionResult] = useState<VisionResult | null>(null);
  const [catImage, setCatImage] = useState<string | null>(null);
  const [customInfo, setCustomInfo] = useState("");

  const [profile, setProfile] = useState<CatProfile>({
    name: "",
    furLength: "medium",
    ageGroup: "adult",
  });

  const [questions, setQuestions] = useState<CatQuestions>({
    strangerReaction: 3,
    seekAttention: 3,
    adaptationSpeed: 3,
    startleResponse: 3,
    explorationLevel: 3,
  });

  const [mbtiType, setMbtiType] = useState<string>("");

  // 从 sessionStorage 恢复状态
  useEffect(() => {
    const storedVision = sessionStorage.getItem("catVision");
    const storedImage = sessionStorage.getItem("catImage");

    if (storedImage) setCatImage(storedImage);

    if (storedVision) {
      const vision: VisionResult = JSON.parse(storedVision);
      setVisionResult(vision);

      // 从图片分析预填毛发和年龄（仅当明确时）
      if (vision.furLength !== "uncertain") {
        setProfile((p) => ({ ...p, furLength: vision.furLength as CatProfile["furLength"] }));
      }
      if (vision.ageGroup !== "uncertain") {
        setProfile((p) => ({ ...p, ageGroup: vision.ageGroup as CatProfile["ageGroup"] }));
      }
    }
  }, []);

  const handleSubmit = async () => {
    setIsLoading(true);

    try {
      // 构建 multipart/form-data 请求
      const formData = new FormData();

      // 图片文件（从 sessionStorage 的 base64 还原为 File）
      if (catImage) {
        const response = await fetch(catImage);
        const blob = await response.blob();
        const file = new File([blob], "cat.jpg", { type: "image/jpeg" });
        formData.append("image", file);
      }

      formData.append("name", profile.name || "我的猫咪");
      formData.append("ageStage", profile.ageGroup === "uncertain" ? "adult" : profile.ageGroup);
      formData.append("furLength", profile.furLength === "uncertain" ? "medium" : profile.furLength);
      formData.append("strangerReaction", String(questions.strangerReaction));
      formData.append("seekAttention", String(questions.seekAttention));
      formData.append("adaptationSpeed", String(questions.adaptationSpeed));
      formData.append("startleResponse", String(questions.startleResponse));
      formData.append("explorationLevel", String(questions.explorationLevel));
      // 保留原有字段名以兼容 API 路由中的 buildTraitsFromForm
      // 这些由 5 道新题推导
      const friendliness = questions.seekAttention;
      const shyness = questions.strangerReaction;
      const activity = questions.explorationLevel;
      const likesHolding = questions.seekAttention;
      const vocal = 3; // 默认为中等
      const destructive = 3; // 默认为中等
      const huntingInstinct = Math.round((questions.explorationLevel + questions.startleResponse) / 2);
      const socialDesire = questions.adaptationSpeed;
      formData.append("friendliness", String(friendliness));
      formData.append("shyness", String(shyness));
      formData.append("activity", String(activity));
      formData.append("likesHolding", String(likesHolding));
      formData.append("vocal", String(vocal));
      formData.append("destructive", String(destructive));
      formData.append("huntingInstinct", String(huntingInstinct));
      formData.append("socialDesire", String(socialDesire));
      if (customInfo.trim()) {
        formData.append("customInfo", customInfo.trim());
      }
      if (mbtiType) {
        formData.append("mbtiType", mbtiType);
        sessionStorage.setItem("catMbtiType", mbtiType);
      }

      const res = await fetch("/api/cat-personality", {
        method: "POST",
        body: formData,
        // 注意：不要设置 Content-Type，浏览器会自动设置 multipart/form-data 并生成 boundary
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "分析失败" }));
        throw new Error(err.error || "分析失败");
      }

      const result = await res.json();

      // 将 AI 返回格式转换为结果页期望的格式
      const adaptedResult = adaptToResultPage(result, visionResult ?? undefined);

      sessionStorage.setItem("catResult", JSON.stringify(adaptedResult));
      sessionStorage.setItem("catProfile", JSON.stringify(profile));

      router.push("/result");
    } catch (err) {
      alert(err instanceof Error ? err.message : "分析失败了，请稍后重试");
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * 将 /api/cat-personality 的响应格式适配到结果页期望的 CatAnalysisResult 格式
   *
   * 新版 API（增强版）返回 CatAnalysisReport：
   * { observation, personality, adjustment, advice, detail, personalityType, tags, disclaimer }
   *
   * 旧版 API 兼容返回 CatPersonalityResponse：
   * { basic_summary, personality_tags, scores, analysis, advice, fun_line }
   */
  function adaptToResultPage(
    aiResult: Record<string, unknown>,
    _vision?: VisionResult
  ) {
    // 升级版 API 响应（有 currentState 字段 = 五段输出结构）
    if ("currentState" in aiResult && aiResult.currentState) {
      const r = aiResult as {
        currentState: string;
        tendency: string;
        personality: string;
        interactionGuide: {
          do: string[];
          avoid: string[];
          calmDown: string[];
          summary: string;
        };
        sourceCredibility: {
          photo: number;
          traits: number;
          customInfo: number;
          note: string;
        };
        personalityType: string;
        tags: string[];
        disclaimer: string;
      };
      return {
        personalityType: {
          id: r.tags?.[0] ?? "unknown",
          name: r.personalityType ?? "未知类型",
          tags: (r.tags ?? []).slice(0, 4),
          description: r.personality ?? "",
          suggestions: (r.interactionGuide?.do ?? []).slice(0, 3) as [string, string, string],
        },
        radarScores: [
          { label: "亲人度", value: 3 },
          { label: "活跃度", value: 3 },
          { label: "好奇心", value: 3 },
          { label: "表达力", value: 3 },
          { label: "独立性", value: 3 },
        ],
        analysisText: r.personality ?? "",
        funLine: r.interactionGuide?.summary
          ? r.interactionGuide.summary.slice(0, 30)
          : undefined,
        disclaimer: r.disclaimer ?? "",
        // 升级版字段
        currentState: r.currentState,
        tendency: r.tendency,
        personality: r.personality,
        interactionGuide: r.interactionGuide,
        sourceCredibility: r.sourceCredibility,
        mbtiCatImage: (r as { mbtiCatImage?: string | null }).mbtiCatImage,
        mbtiImageError: (r as { mbtiImageError?: { code: string; message: string } }).mbtiImageError,
      };
    }

    // 增强版 API 响应（有 observation 字段 = 旧版四段结构，兼容）
    if ("observation" in aiResult && aiResult.observation) {
      const r = aiResult as {
        observation: string;
        personality: string;
        adjustment: string;
        advice: string[];
        detail: string;
        personalityType: string;
        tags: string[];
        disclaimer: string;
      };
      return {
        personalityType: {
          id: r.tags?.[0] ?? "unknown",
          name: r.personalityType ?? "未知类型",
          tags: (r.tags ?? []).slice(0, 4),
          description: r.personality ?? "",
          suggestions: (r.advice ?? []).slice(0, 3) as [string, string, string],
        },
        radarScores: [
          { label: "亲人度", value: 3 },
          { label: "活跃度", value: 3 },
          { label: "好奇心", value: 3 },
          { label: "表达力", value: 3 },
          { label: "独立性", value: 3 },
        ],
        analysisText: r.personality ?? "",
        funLine: r.detail ? `你知道吗？${r.detail.slice(0, 30)}` : undefined,
        disclaimer: r.disclaimer ?? "",
        observation: r.observation,
        personality: r.personality,
        adjustment: r.adjustment,
        detail: r.detail,
        mbtiCatImage: (r as { mbtiCatImage?: string | null }).mbtiCatImage,
        mbtiImageError: (r as { mbtiImageError?: { code: string; message: string } }).mbtiImageError,
      };
    }

    // 旧版 API 兼容
    const old = aiResult as {
      basic_summary: string;
      personality_tags: string[];
      scores: {
        sociability: number;
        activity_level: number;
        curiosity: number;
        expressiveness: number;
        independence: number;
      };
      analysis: string;
      advice: string[];
      fun_line: string;
    };
    return {
      personalityType: {
        id: old.personality_tags?.[0] ?? "unknown",
        name: old.basic_summary?.slice(0, 12) ?? "未知类型",
        tags: (old.personality_tags ?? []).slice(0, 4),
        description: old.analysis ?? "",
        suggestions: (old.advice ?? []).slice(0, 3) as [string, string, string],
      },
      radarScores: [
        { label: "亲人度", value: old.scores?.sociability ?? 3 },
        { label: "活跃度", value: old.scores?.activity_level ?? 3 },
        { label: "好奇心", value: old.scores?.curiosity ?? 3 },
        { label: "表达力", value: old.scores?.expressiveness ?? 3 },
        { label: "独立性", value: old.scores?.independence ?? 3 },
      ],
      analysisText: old.analysis ?? "",
      funLine: old.fun_line,
      disclaimer:
        "本报告由 AI 基于您提供的照片和行为信息生成，仅供娱乐参考，不构成专业行为诊断。每只猫都是独特的个体，实际性格可能与报告有所差异。",
      mbtiCatImage: undefined,
      mbtiImageError: undefined,
    };
  }

  return (
    <main className="min-h-screen flex flex-col items-center px-4 py-8">
      <div className="max-w-lg w-full space-y-5">
        {/* Header */}
        <div className="text-center space-y-1">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 text-primary mb-2">
            <PawPrint className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold">猫咪行为问卷</h1>
          <p className="text-muted-foreground text-sm">
            请根据你家猫咪的真实表现填写
          </p>
        </div>

        {/* 图片分析参考卡 */}
        {visionResult && (
          <VisionCard
            vision={visionResult}
            imageData={catImage}
            onEdit={() => router.push("/upload")}
          />
        )}

        {/* Basic Info */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">基本信息</CardTitle>
            {visionResult && visionResult.isCat && (
              <p className="text-xs text-muted-foreground font-normal">
                图片分析已预填部分字段，你可以修正
              </p>
            )}
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="name">猫咪名字</Label>
              <input
                id="name"
                type="text"
                maxLength={20}
                placeholder="它叫什么名字？（选填）"
                className="w-full h-10 px-3 rounded-lg border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label>毛发长度</Label>
                {visionResult && visionResult.furLength !== "uncertain" && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-primary/60" />
                    AI：{furLabels[visionResult.furLength]}
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                {furOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      setProfile({ ...profile, furLength: opt.value })
                    }
                    className={`flex-1 py-2 px-3 rounded-lg border text-sm font-medium transition-all ${
                      profile.furLength === opt.value
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-input bg-background text-muted-foreground hover:border-primary/50"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label>年龄段</Label>
                {visionResult && visionResult.ageGroup !== "uncertain" && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-primary/60" />
                    AI：{ageLabels[visionResult.ageGroup]}
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                {ageOptions.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      setProfile({ ...profile, ageGroup: opt.value })
                    }
                    className={`flex-1 py-2 px-3 rounded-lg border text-sm font-medium transition-all ${
                      profile.ageGroup === opt.value
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-input bg-background text-muted-foreground hover:border-primary/50"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Behavior Questions */}
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">行为习惯</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {behaviorQuestions.map((q) => (
              <div key={q.key} className="space-y-3">
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-1.5">
                    <Label className="text-sm font-medium">{q.label}</Label>
                    {q.tip && (
                      <span className="text-[10px] text-muted-foreground/60 bg-muted px-1.5 py-0.5 rounded-full">
                        {q.tip}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-primary font-medium">
                    {questions[q.key]}
                  </span>
                </div>
                <Slider
                  value={[questions[q.key]]}
                  min={1}
                  max={5}
                  step={1}
                  onValueChange={(v) =>
                    setQuestions({ ...questions, [q.key]: v[0] })
                  }
                  className="py-1"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{q.leftLabel}</span>
                  <div className="flex gap-1">
                    {scaleLabels.map((l) => (
                      <span
                        key={l}
                        className={cn(
                          "w-5 h-5 flex items-center justify-center rounded-sm",
                          Number(l) === questions[q.key]
                            ? "text-primary font-bold"
                            : ""
                        )}
                      >
                        {l}
                      </span>
                    ))}
                  </div>
                  <span>{q.rightLabel}</span>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Custom Description */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">补充描述</CardTitle>
            <p className="text-xs text-muted-foreground font-normal">
              选填。可以补充任何你想让分析了解的信息，比如它的习惯、特别的举动、或者你觉得能描述它性格的话。
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <textarea
              placeholder="例如：它每天早上会准时叫你起床，但平时很安静不怎么叫……"
              maxLength={300}
              rows={3}
              className="w-full px-3 py-2.5 rounded-xl border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
              value={customInfo}
              onChange={(e) => setCustomInfo(e.target.value)}
            />
            <p className="text-xs text-muted-foreground text-right">
              {customInfo.length}/300
            </p>
          </CardContent>
        </Card>

        {/* MBTI 类型选择（可选）*/}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">小猫 MBTI 类型</CardTitle>
            <p className="text-xs text-muted-foreground font-normal">
              选填。填写后可生成专属猫咪人格形象图
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-4 gap-2">
              {["INTJ","INTP","ENTJ","ENTP","ENFJ","ENFP","INFJ","INFP",
                "ISTJ","ISTP","ESTJ","ESTP","ISFJ","ISFP","ESFJ","ESFP"].map(t => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setMbtiType(mbtiType === t ? "" : t)}
                  className={`py-1.5 px-2 rounded-lg border text-xs font-medium transition-all
                    ${mbtiType === t ? "border-primary bg-primary/10 text-primary" :
                      "border-input bg-background text-muted-foreground hover:border-primary/50"}`}
                >
                  {t}
                </button>
              ))}
            </div>
            {mbtiType && (
              <p className="text-xs text-primary">已选择：{mbtiType}，将在结果页生成专属猫咪人格形象</p>
            )}
          </CardContent>
        </Card>

        {/* Disclaimer */}
        <p className="text-xs text-center text-muted-foreground px-4">
          请尽量客观填写，报告准确性取决于你对该行为的了解程度
        </p>

        {/* Actions */}
        <div className="flex gap-3">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => router.push("/upload")}
          >
            <ArrowLeft className="w-4 h-4 mr-1" />
            上一步
          </Button>
          <Button className="flex-1" onClick={handleSubmit} disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                分析中...
              </>
            ) : (
              <>
                生成报告
                <ArrowRight className="w-4 h-4 ml-1" />
              </>
            )}
          </Button>
        </div>
      </div>
    </main>
  );
}

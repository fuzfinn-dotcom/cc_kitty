"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CatAnalysisResult, CatProfile, VisionResult } from "@/types/cat";
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import {
  PawPrint,
  RefreshCw,
  Share2,
  AlertTriangle,
  Home,
  Sparkles,
  Camera,
  Eye,
} from "lucide-react";

const furLabels: Record<string, string> = {
  short: "短毛", medium: "中毛", long: "长毛", uncertain: "未识别",
};
const ageLabels: Record<string, string> = {
  kitten: "幼猫", adult: "成猫", senior: "老年猫", uncertain: "未识别",
};
const exprLabels: Record<string, string> = {
  relaxed: "放松", alert: "警觉", curious: "好奇", anxious: "焦虑", uncertain: "不确定",
};
const bodyLabels: Record<string, string> = {
  skinny: "偏瘦", normal: "正常", chubby: "微胖", uncertain: "不确定",
};
const patternLabels: Record<string, string> = {
  solid: "纯色", tabby: "虎斑", spotted: "斑点", bicolor: "双色", calico: "三花", uncertain: "不确定",
};

function VisionAnalysisCard({ vision }: { vision: VisionResult }) {
  return (
    <Card className="bg-gradient-to-br from-orange-50 to-amber-50 border-orange-200">
      <CardContent className="p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Camera className="w-4 h-4 text-orange-500" />
          <h3 className="text-sm font-semibold">AI 图像观察</h3>
          <span className="ml-auto text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-medium">
            {vision.confidence >= 0.7 ? "高置信" : "低置信"}
          </span>
        </div>

        {!vision.isCat ? (
          <div className="flex items-start gap-2 text-sm text-amber-700 bg-amber-50 rounded-lg p-3">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>未能从照片中识别到猫咪，图片分析已跳过</span>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <VisionItem label="毛发" value={furLabels[vision.furLength]} uncertain={vision.furLength === "uncertain"} />
              <VisionItem label="年龄段" value={ageLabels[vision.ageGroup]} uncertain={vision.ageGroup === "uncertain"} />
              <VisionItem label="面部表情" value={exprLabels[vision.faceExpression]} uncertain={vision.faceExpression === "uncertain"} />
              <VisionItem label="体态" value={bodyLabels[vision.bodyCondition]} uncertain={vision.bodyCondition === "uncertain"} />
            </div>
            {vision.primaryColor && vision.primaryColor !== "不确定" && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">花色：</span>
                <span className="font-medium">{vision.primaryColor}</span>
                <span className="text-muted-foreground">（{patternLabels[vision.colorPattern]}）</span>
              </div>
            )}
            {vision.notes && vision.notes.length > 0 && (
              <p className="text-xs text-muted-foreground/70">
                {vision.notes.join(" · ")}
              </p>
            )}
          </div>
        )}

        <p className="text-xs text-muted-foreground/60 border-t border-orange-100 pt-2">
          {vision.disclaimer}
        </p>
      </CardContent>
    </Card>
  );
}

function VisionItem({ label, value, uncertain }: { label: string; value: string; uncertain?: boolean }) {
  return (
    <div
      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs ${
        uncertain ? "bg-gray-50 border-gray-200" : "bg-white/60 border-orange-200"
      }`}
    >
      <span className="text-muted-foreground">{label}：</span>
      <span className={`font-medium ${uncertain ? "text-muted-foreground/70" : "text-orange-700"}`}>
        {value}
      </span>
    </div>
  );
}

function CredibilityBar({ label, value, color }: { label: string; value: number; color: string }) {
  const percentage = Math.round(value * 100);
  const colorMap: Record<string, string> = {
    orange: "bg-orange-400",
    blue: "bg-blue-400",
    violet: "bg-violet-400",
  };
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium text-foreground">{percentage}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
        <div
          className={`h-full rounded-full ${colorMap[color] ?? "bg-gray-400"} transition-all`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

export default function ResultPage() {
  const router = useRouter();
  const [result, setResult] = useState<CatAnalysisResult | null>(null);
  const [profile, setProfile] = useState<CatProfile | null>(null);
  const [catImage, setCatImage] = useState<string | null>(null);
  const [mbtiType, setMbtiType] = useState<string | undefined>(undefined);

  useEffect(() => {
    const storedResult = sessionStorage.getItem("catResult");
    const storedProfile = sessionStorage.getItem("catProfile");
    const storedImage = sessionStorage.getItem("catImage");
    const storedMbti = sessionStorage.getItem("catMbtiType");

    if (storedResult) setResult(JSON.parse(storedResult));
    if (storedProfile) setProfile(JSON.parse(storedProfile));
    if (storedImage) setCatImage(storedImage);
    if (storedMbti) setMbtiType(storedMbti);
  }, []);

  const handleShare = async () => {
    if (navigator.share) {
      await navigator.share({
        title: "我的猫咪性格分析",
        text: `我家猫是"${result?.personalityType.name}"类型的！`,
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      alert("链接已复制到剪贴板！");
    }
  };

  const handleRestart = () => {
    sessionStorage.removeItem("catResult");
    sessionStorage.removeItem("catProfile");
    sessionStorage.removeItem("catImage");
    sessionStorage.removeItem("catVision");
    sessionStorage.removeItem("catMbtiType");
    router.push("/upload");
  };

  if (!result) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">正在加载分析结果...</p>
      </main>
    );
  }

  const {
    personalityType,
    radarScores,
    analysisText,
    visionResult,
    funLine,
    currentState,
    tendency,
    observation,
    personality,
    adjustment,
    detail,
    interactionGuide,
    sourceCredibility,
    mbtiCatImage,
    mbtiImageError,
  } = result as CatAnalysisResult & { mbtiCatImage?: string | null; mbtiImageError?: { code: string; message: string } };

  return (
    <main className="min-h-screen flex flex-col items-center px-4 py-8">
      <div className="max-w-lg w-full space-y-5">
        {/* Header */}
        <div className="text-center space-y-1">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 text-primary mb-2">
            <PawPrint className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold">性格分析报告</h1>
        </div>

        {/* Cat Photo & Name */}
        {catImage && (
          <Card className="overflow-hidden">
            <div className="relative w-full aspect-video bg-gradient-to-br from-orange-100 to-amber-100 flex items-center justify-center">
              <Image
                src={catImage}
                alt="你的猫咪"
                width={200}
                height={200}
                className="object-contain w-full h-full"
              />
            </div>
            <CardContent className="p-4 text-center">
              <p className="text-2xl font-bold text-primary">
                {profile?.name || "我的猫咪"}
              </p>
              <p className="text-sm text-muted-foreground">
                {furLabels[profile?.furLength ?? "uncertain"]} · {ageLabels[profile?.ageGroup ?? "uncertain"]}
              </p>
            </CardContent>
          </Card>
        )}

        {/* ─── MBTI 猫咪人格形象（动态生成） ─── */}
        {mbtiCatImage ? (
          <Card className="overflow-hidden">
            <div className="bg-gradient-to-br from-primary/5 to-violet-50 p-6 flex flex-col items-center gap-3">
              <div className="relative w-full max-w-[240px] aspect-square">
                <Image
                  src={mbtiCatImage}
                  alt="你的猫咪人格形象"
                  fill
                  className="object-contain"
                  priority
                  sizes="(max-width: 480px) 200px, 240px"
                />
              </div>
              <div className="text-center space-y-1">
                <p className="text-2xl font-black text-foreground tracking-widest">
                  {mbtiType ?? ""}
                </p>
                <p className="text-xs text-muted-foreground/70">
                  基于性格与外观生成的专属猫咪人格形象
                </p>
              </div>
            </div>
          </Card>
        ) : mbtiType ? (
          <Card className="bg-muted/30 border-dashed">
            <CardContent className="p-4 text-center">
              <p className="text-xs text-muted-foreground">
                {mbtiImageError?.message
                  ?? `选择了 ${mbtiType}，但猫咪形象生成失败`}
              </p>
            </CardContent>
          </Card>
        ) : null}

        {/* 图片分析结果 */}
        {visionResult && <VisionAnalysisCard vision={visionResult} />}

        {/* Personality Type */}
        <Card className="bg-gradient-to-br from-primary/5 to-amber-50 border-primary/20">
          <CardContent className="p-6 text-center space-y-3">
            <div className="flex items-center justify-center gap-2">
              <Eye className="w-4 h-4 text-muted-foreground" />
              <p className="text-sm text-muted-foreground uppercase tracking-wider">
                综合性格判断
              </p>
            </div>
            <h2 className="text-2xl font-bold text-primary">
              {personalityType.name}
            </h2>
            <div className="flex flex-wrap justify-center gap-2">
              {personalityType.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-medium"
                >
                  #{tag}
                </span>
              ))}
            </div>
            {funLine && (
              <p className="text-sm italic text-amber-600 mt-1">
                {funLine}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Radar Chart */}
        <Card>
          <CardContent className="p-6">
            <p className="text-sm font-medium text-center mb-4">行为维度雷达图</p>
            <div className="w-full aspect-square">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarScores}>
                  <PolarGrid stroke="#e5e5e5" />
                  <PolarAngleAxis
                    dataKey="label"
                    tick={{ fontSize: 12, fill: "#737373" }}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 5]}
                    tick={{ fontSize: 10, fill: "#a3a3a3" }}
                  />
                  <Tooltip
                    formatter={(value: number) => [`${value}/5`, "得分"]}
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid #e5e5e5",
                      fontSize: 12,
                    }}
                  />
                  <Radar
                    name="性格维度"
                    dataKey="value"
                    stroke="#f97316"
                    fill="#fb923c"
                    fillOpacity={0.4}
                    strokeWidth={2}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* ─── 升级版五段分析 ─── */}
        {currentState ? (
          <AnalysisFiveSections
            currentState={currentState}
            tendency={tendency}
            personality={personality}
            interactionGuide={interactionGuide}
            sourceCredibility={sourceCredibility}
          />
        ) : personality ? (
          <AnalysisEnhanced
            observation={observation}
            personality={personality}
            adjustment={adjustment}
            detail={detail}
          />
        ) : (
          <Card>
            <CardContent className="p-6 space-y-3">
              <p className="text-sm font-medium">性格解读</p>
              <div className="space-y-2">
                {analysisText.split("\n").filter(Boolean).map((para, i) => (
                  <p key={i} className="text-sm text-muted-foreground leading-relaxed">
                    {para}
                  </p>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Suggestions */}
        <Card>
          <CardContent className="p-6 space-y-3">
            <p className="text-sm font-medium">相处小建议</p>
            <ul className="space-y-2">
              {personalityType.suggestions.map((s, i) => (
                <li key={i} className="flex gap-2 text-sm text-muted-foreground">
                  <span className="text-primary font-bold shrink-0">·</span>
                  {s}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {/* Disclaimer */}
        <Card className="bg-amber-50 border-amber-200">
          <CardContent className="p-4 flex gap-3">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-800 leading-relaxed">
              {visionResult
                ? "本报告融合图片分析与行为问卷生成，仅供娱乐参考，不构成兽医行为诊断。"
                : "本报告基于您填写的行为信息生成，仅供娱乐参考，不构成兽医行为诊断。"}
              每只猫都是独特的个体，实际性格可能与报告有所差异。
            </p>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={handleShare}>
            <Share2 className="w-4 h-4 mr-1" />
            分享
          </Button>
          <Button variant="outline" className="flex-1" onClick={handleRestart}>
            <RefreshCw className="w-4 h-4 mr-1" />
            重新分析
          </Button>
        </div>

        <Button variant="ghost" className="w-full" onClick={() => router.push("/")}>
          <Home className="w-4 h-4 mr-1" />
          返回首页
        </Button>
      </div>
    </main>
  );
}

// ─── 升级版五段分析组件 ─────────────────────────────────

function AnalysisFiveSections({
  currentState,
  tendency,
  personality,
  interactionGuide,
  sourceCredibility,
}: {
  currentState: string;
  tendency?: string;
  personality?: string;
  interactionGuide?: {
    do: string[];
    avoid: string[];
    calmDown: string[];
    summary: string;
  };
  sourceCredibility?: {
    photo: number;
    traits: number;
    customInfo: number;
    note: string;
  };
}) {
  return (
    <>
      {/* 第一层：当前状态观察 */}
      {currentState && (
        <Card className="bg-gradient-to-br from-slate-50 to-stone-50 border-stone-200">
          <CardContent className="p-5 space-y-3">
            <p className="text-sm font-medium flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-stone-500" />
              从照片看（当前状态）
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {currentState}
            </p>
          </CardContent>
        </Card>
      )}

      {/* 第二层：性格倾向推测 */}
      {tendency && (
        <Card className="bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200">
          <CardContent className="p-5 space-y-3">
            <div className="flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-amber-600" />
              <p className="text-sm font-medium text-amber-800">性格倾向推测</p>
              <span className="ml-auto text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                仅供参考
              </span>
            </div>
            <p className="text-sm text-amber-800/80 leading-relaxed">
              {tendency}
            </p>
          </CardContent>
        </Card>
      )}

      {/* 第三层：综合性格画像 */}
      {personality && (
        <Card>
          <CardContent className="p-5 space-y-3">
            <p className="text-sm font-medium flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-primary" />
              综合性格画像
            </p>
            <div className="space-y-2">
              {personality.split("\n\n").filter(Boolean).map((para, i) => (
                <p key={i} className="text-sm text-muted-foreground leading-relaxed">
                  {para}
                </p>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* 第四层：相处指南 */}
      {interactionGuide && (
        <Card className="bg-gradient-to-br from-primary/5 to-violet-50 border-primary/20">
          <CardContent className="p-5 space-y-4">
            <p className="text-sm font-medium flex items-center gap-1.5">
              <PawPrint className="w-4 h-4 text-primary" />
              相处指南
            </p>

            {interactionGuide.summary && (
              <p className="text-sm text-foreground bg-primary/5 rounded-lg px-3 py-2.5 leading-relaxed">
                {interactionGuide.summary}
              </p>
            )}

            {interactionGuide.do && interactionGuide.do.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">适合做的事</p>
                <ul className="space-y-1.5">
                  {interactionGuide.do.map((item, i) => (
                    <li key={i} className="flex gap-2 text-sm text-muted-foreground">
                      <span className="text-green-600 font-bold shrink-0">&#10003;</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {interactionGuide.avoid && interactionGuide.avoid.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">应避免的事</p>
                <ul className="space-y-1.5">
                  {interactionGuide.avoid.map((item, i) => (
                    <li key={i} className="flex gap-2 text-sm text-muted-foreground">
                      <span className="text-red-500 font-bold shrink-0">&#10007;</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {interactionGuide.calmDown && interactionGuide.calmDown.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">安抚方式</p>
                <ul className="space-y-1.5">
                  {interactionGuide.calmDown.map((item, i) => (
                    <li key={i} className="flex gap-2 text-sm text-muted-foreground">
                      <span className="text-blue-500 font-bold shrink-0">~</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* 第五层：信息来源说明 */}
      {sourceCredibility && (
        <Card className="bg-slate-50 border-slate-200">
          <CardContent className="p-5 space-y-3">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">信息来源与可信度</p>
            <div className="grid grid-cols-3 gap-3">
              <CredibilityBar label="照片" value={sourceCredibility.photo} color="orange" />
              <CredibilityBar label="问答" value={sourceCredibility.traits} color="blue" />
              <CredibilityBar label="文字补充" value={sourceCredibility.customInfo} color="violet" />
            </div>
            {sourceCredibility.note && (
              <p className="text-xs text-muted-foreground leading-relaxed">
                {sourceCredibility.note}
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}

// ─── 旧版增强分析组件 ───────────────────────────────────

function AnalysisEnhanced({
  observation,
  personality,
  adjustment,
  detail,
}: {
  observation?: string;
  personality?: string;
  adjustment?: string;
  detail?: string;
}) {
  return (
    <>
      {observation && (
        <Card>
          <CardContent className="p-5 space-y-3">
            <p className="text-sm font-medium flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-muted-foreground" />
              从照片看
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {observation}
            </p>
          </CardContent>
        </Card>
      )}

      {personality && (
        <Card>
          <CardContent className="p-5 space-y-3">
            <p className="text-sm font-medium flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-primary" />
              性格分析
            </p>
            <div className="space-y-2">
              {personality.split("\n\n").filter(Boolean).map((para, i) => (
                <p key={i} className="text-sm text-muted-foreground leading-relaxed">
                  {para}
                </p>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {detail && (
        <Card className="bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200">
          <CardContent className="p-5 space-y-2">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">你可能已经注意到的一个细节</p>
            <p className="text-sm text-foreground leading-relaxed italic">
              {detail}
            </p>
          </CardContent>
        </Card>
      )}

      {adjustment && (
        <Card>
          <CardContent className="p-5 space-y-2">
            <p className="text-sm font-medium">结合你的描述</p>
            <div className="space-y-2">
              {adjustment.split("\n\n").filter(Boolean).map((para, i) => (
                <p key={i} className="text-sm text-muted-foreground leading-relaxed">
                  {para}
                </p>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PawPrint, RefreshCw, Share2, Home, Sparkles, Loader2 } from "lucide-react";
import { calcMbti, type MbtiResult } from "@/lib/calcMbti";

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

function DimensionBar({
  label,
  value,
  left,
  right,
}: {
  label: string;
  value: number;
  left: string;
  right: string;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">{left}</span>
        <span className="font-medium text-primary">{value}%</span>
        <span className="text-muted-foreground text-right">{right}</span>
      </div>
      <div className="h-2 bg-muted rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-primary/70 to-primary rounded-full transition-all duration-700"
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  );
}

export default function TestResultPage() {
  const router = useRouter();
  const [mbtiResult, setMbtiResult] = useState<MbtiResult | null>(null);
  const [report, setReport] = useState<MBTIReport | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const raw = sessionStorage.getItem("mbtiResult");
    if (!raw) {
      router.push("/test");
      return;
    }

    try {
      const stored = JSON.parse(raw) as MbtiResult;
      setMbtiResult(stored);

      // 调用 API 获取完整报告
      fetch("/api/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: stored.type, percentage: stored.percentage }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.error) throw new Error(data.error);
          setReport(data as MBTIReport);
        })
        .catch((err) => {
          console.error("[Test Result] API error:", err);
        })
        .finally(() => setIsLoading(false));
    } catch {
      router.push("/test");
    }
  }, [router]);

  const handleShare = async () => {
    if (!report) return;
    const text = `我家猫是 ${report.type}｜${report.title}\n${report.closing}\n\n🐱 小猫MBTI测试`;
    if (navigator.share) {
      await navigator.share({ title: "小猫MBTI测试", text });
    } else {
      navigator.clipboard.writeText(text);
      alert("结果已复制到剪贴板！");
    }
  };

  const handleRestart = () => {
    sessionStorage.removeItem("mbtiResult");
    router.push("/test");
  };

  if (!mbtiResult) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </main>
    );
  }

  return (
    <main className="min-h-screen flex flex-col items-center px-4 py-8">
      <div className="max-w-lg w-full space-y-4">

        {/* Header */}
        <div className="text-center space-y-1">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 text-primary mb-2">
            <PawPrint className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold">MBTI 性格报告</h1>
        </div>

        {/* MBTI Type Hero */}
        <Card className="bg-gradient-to-br from-primary/8 to-amber-50 border-primary/20 overflow-hidden">
          <CardContent className="p-6 text-center space-y-3">
            {isLoading ? (
              <div className="flex items-center justify-center py-4 gap-2 text-sm text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>正在生成性格报告...</span>
              </div>
            ) : (
              <>
                <div className="relative inline-block">
                  <span className="text-5xl font-black text-primary tracking-wider">
                    {mbtiResult.type}
                  </span>
                  {report && (
                    <Sparkles className="w-5 h-5 text-amber-500 absolute -top-1 -right-5" />
                  )}
                </div>
                {report ? (
                  <>
                    <p className="text-lg font-semibold text-foreground">
                      {report.type}｜{report.title}
                    </p>
                    <p className="text-sm text-muted-foreground">{report.summary}</p>
                    <div className="flex flex-wrap justify-center gap-2 pt-1">
                      {report.keywords.map((k) => (
                        <span
                          key={k}
                          className="px-3 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium"
                        >
                          {k}
                        </span>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">报告加载中...</p>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Dimension Percentages */}
        {report && (
          <>
            <Card>
              <CardContent className="p-5 space-y-4">
                <p className="text-sm font-medium text-center">性格维度解析</p>
                <DimensionBar label="外向程度" value={report.percentage.EI} left="内向" right="外向" />
                <DimensionBar label="灵敏程度" value={report.percentage.SN} left="务实" right="灵性" />
                <DimensionBar label="情感依赖" value={report.percentage.TF} left="独立" right="情感" />
                <DimensionBar label="规律程度" value={report.percentage.JP} left="随性" right="规律" />
              </CardContent>
            </Card>

            {/* Report Sections */}
            <Card>
              <CardContent className="p-5 space-y-4">
                <ReportSection title="日常状态" icon="🏠" content={report.daily} />
                <div className="border-t border-border" />
                <ReportSection title="情绪表达" icon="💬" content={report.emotion} />
                <div className="border-t border-border" />
                <ReportSection title="相处方式" icon="🤝" content={report.relationship} />
                <div className="border-t border-border" />
                <ReportSection title="细节观察" icon="🔍" content={report.detail} />
              </CardContent>
            </Card>

            {/* Advice */}
            <Card>
              <CardContent className="p-5 space-y-3">
                <p className="text-sm font-medium">相处建议</p>
                <ul className="space-y-2.5">
                  {report.advice.map((s, i) => (
                    <li key={i} className="flex gap-2.5 text-sm text-muted-foreground">
                      <span className="text-primary font-bold shrink-0 mt-0.5">·</span>
                      {s}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            {/* Closing / Share Card */}
            <Card className="bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200">
              <CardContent className="p-5 text-center space-y-2">
                <p className="text-xs text-muted-foreground uppercase tracking-wider">猫设总结</p>
                <p className="text-base font-semibold text-foreground leading-relaxed">
                  {report.closing}
                </p>
              </CardContent>
            </Card>

            {/* Actions */}
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={handleShare}>
                <Share2 className="w-4 h-4 mr-1" />
                分享结果
              </Button>
              <Button variant="outline" className="flex-1" onClick={handleRestart}>
                <RefreshCw className="w-4 h-4 mr-1" />
                重新测试
              </Button>
            </div>

            <Button variant="ghost" className="w-full" onClick={() => router.push("/")}>
              <Home className="w-4 h-4 mr-1" />
              返回首页
            </Button>
          </>
        )}

        {/* Loading skeleton */}
        {isLoading && (
          <>
            <Card>
              <CardContent className="p-5 space-y-3">
                <div className="space-y-2">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-4 bg-muted/60 animate-pulse rounded" />
                  ))}
                </div>
              </CardContent>
            </Card>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" disabled>
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                分享结果
              </Button>
              <Button variant="outline" className="flex-1" onClick={handleRestart}>
                <RefreshCw className="w-4 h-4 mr-1" />
                重新测试
              </Button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function ReportSection({
  title,
  icon,
  content,
}: {
  title: string;
  icon: string;
  content: string;
}) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium flex items-center gap-1.5">
        <span>{icon}</span>
        {title}
      </p>
      <p className="text-sm text-muted-foreground leading-relaxed">{content}</p>
    </div>
  );
}

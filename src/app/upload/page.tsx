"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { VisionResult } from "@/types/cat";
import {
  Upload,
  PawPrint,
  X,
  Loader2,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Eye,
  Cat,
} from "lucide-react";
import { cn } from "@/lib/utils";

// 图片分析结果预览组件
function VisionPreview({ vision }: { vision: VisionResult }) {
  const furLabels = { short: "短毛", medium: "中毛", long: "长毛", uncertain: "不确定" };
  const ageLabels = { kitten: "幼猫", adult: "成猫", senior: "老年猫", uncertain: "不确定" };
  const exprLabels = { relaxed: "放松", alert: "警觉", curious: "好奇", anxious: "焦虑", uncertain: "不确定" };
  const bodyLabels = { skinny: "偏瘦", normal: "正常", chubby: "微胖", uncertain: "不确定" };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm font-medium text-primary">
        <Sparkles className="w-4 h-4" />
        AI 图像分析结果
        {vision.confidence >= 0.7 ? (
          <span className="ml-auto text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
            高置信度
          </span>
        ) : (
          <span className="ml-auto text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">
            低置信度
          </span>
        )}
      </div>

      {!vision.isCat ? (
        <div className="flex items-start gap-2 text-sm text-amber-700 bg-amber-50 rounded-lg p-3">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>未能识别到猫咪，请上传包含清晰猫咪的照片</span>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2 text-sm">
          <InfoChip label="毛发" value={furLabels[vision.furLength]} uncertain={vision.furLength === "uncertain"} />
          <InfoChip label="年龄段" value={ageLabels[vision.ageGroup]} uncertain={vision.ageGroup === "uncertain"} />
          <InfoChip label="面部表情" value={exprLabels[vision.faceExpression]} uncertain={vision.faceExpression === "uncertain"} />
          <InfoChip label="体态" value={bodyLabels[vision.bodyCondition]} uncertain={vision.bodyCondition === "uncertain"} />
        </div>
      )}

      {vision.isCat && vision.primaryColor && vision.primaryColor !== "不确定" && (
        <p className="text-xs text-muted-foreground">
          花色：{vision.primaryColor}
          {vision.notes && vision.notes.length > 0 && (
            <span className="ml-2 text-muted-foreground/70">{vision.notes.join(" · ")}</span>
          )}
        </p>
      )}
    </div>
  );
}

function InfoChip({ label, value, uncertain }: { label: string; value: string; uncertain?: boolean }) {
  return (
    <div className={cn(
      "flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs",
      uncertain
        ? "bg-gray-50 border-gray-200 text-muted-foreground"
        : "bg-primary/5 border-primary/20 text-foreground"
    )}>
      <span className="text-muted-foreground">{label}：</span>
      <span className={cn("font-medium", uncertain ? "text-muted-foreground/70" : "text-primary")}>
        {value}
      </span>
      {uncertain && <span className="text-[10px] text-muted-foreground/50 ml-0.5">(AI不确定)</span>}
    </div>
  );
}

export default function UploadPage() {
  const router = useRouter();
  const [preview, setPreview] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [visionResult, setVisionResult] = useState<VisionResult | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const handleFile = useCallback((f: File) => {
    if (!f.type.startsWith("image/")) return;
    setFile(f);
    setVisionResult(null);
    setAnalyzeError(null);
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target?.result as string);
    reader.readAsDataURL(f);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      handleFile(e.dataTransfer.files[0]);
    },
    [handleFile]
  );

  const handleAnalyze = async () => {
    if (!preview) return;
    setIsAnalyzing(true);
    setAnalyzeError(null);
    setVisionResult(null);

    try {
      const res = await fetch("/api/vision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageData: preview }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setVisionResult(json.data);
      } else {
        setAnalyzeError(json.error || "分析失败，请重试");
      }
    } catch {
      setAnalyzeError("网络错误，请稍后重试");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const clearImage = () => {
    setPreview(null);
    setFile(null);
    setVisionResult(null);
    setAnalyzeError(null);
  };

  const handleContinue = () => {
    if (preview) {
      sessionStorage.setItem("catImage", preview);
      if (visionResult) {
        sessionStorage.setItem("catVision", JSON.stringify(visionResult));
      } else {
        sessionStorage.removeItem("catVision");
      }
      router.push("/form");
    }
  };

  const handleSkip = () => {
    sessionStorage.removeItem("catImage");
    sessionStorage.removeItem("catVision");
    router.push("/form");
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 py-12">
      <div className="max-w-lg w-full space-y-5">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary/10 text-primary mb-2">
            <PawPrint className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold">上传猫咪照片</h1>
          <p className="text-muted-foreground text-sm">
            清晰的照片可以帮助我们更好地了解你的猫
          </p>
        </div>

        {/* Upload Area */}
        <Card className="border-2 border-dashed border-primary/30 bg-white/50">
          <CardContent className="p-0">
            {preview ? (
              <div className="relative p-4">
                <button
                  onClick={clearImage}
                  className="absolute top-6 right-6 z-10 p-1.5 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
                <div className="relative w-full aspect-square rounded-lg overflow-hidden">
                  <Image
                    src={preview}
                    alt="猫咪预览"
                    fill
                    className="object-contain"
                  />
                </div>
              </div>
            ) : (
              <div
                className={cn(
                  "flex flex-col items-center justify-center p-12 cursor-pointer transition-colors",
                  isDragging ? "bg-primary/5" : ""
                )}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => document.getElementById("file-input")?.click()}
              >
                <Upload className="w-12 h-12 text-primary/60 mb-4" />
                <p className="text-base font-medium mb-1">点击或拖拽上传</p>
                <p className="text-xs text-muted-foreground">
                  支持 JPG、PNG、WebP 格式
                </p>
                <input
                  id="file-input"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFile(f);
                  }}
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Vision Analysis Result */}
        {isAnalyzing && (
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="p-4 flex items-center gap-3">
              <Loader2 className="w-5 h-5 text-primary animate-spin shrink-0" />
              <div>
                <p className="text-sm font-medium">AI 正在分析照片...</p>
                <p className="text-xs text-muted-foreground">识别猫咪特征中</p>
              </div>
            </CardContent>
          </Card>
        )}

        {analyzeError && (
          <Card className="bg-amber-50 border-amber-200">
            <CardContent className="p-4 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-sm text-amber-800">{analyzeError}</p>
            </CardContent>
          </Card>
        )}

        {visionResult && !isAnalyzing && (
          <Card className="bg-primary/5 border-primary/20">
            <CardContent className="p-4">
              <VisionPreview vision={visionResult} />
            </CardContent>
          </Card>
        )}

        {/* Primary Action Buttons */}
        {preview && !visionResult && !isAnalyzing && (
          <Button className="w-full" onClick={handleAnalyze}>
            <Sparkles className="w-4 h-4 mr-2" />
            分析照片
          </Button>
        )}

        <p className="text-center text-xs text-muted-foreground">
          {preview ? "可以先分析照片，或直接继续填写问卷" : "也可以跳过照片，直接填写行为问卷"}
        </p>

        {/* Actions Row */}
        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={handleSkip}>
            {preview ? "跳过" : "返回"}
          </Button>
          <Button
            className="flex-1"
            onClick={handleContinue}
            disabled={!preview}
          >
            继续
            <span className="ml-1 text-xs opacity-80">
              {preview && visionResult ? "（含图片分析）" : preview ? "" : ""}
            </span>
          </Button>
        </div>

        <Button variant="ghost" className="w-full" onClick={() => router.push("/")}>
          返回首页
        </Button>
      </div>
    </main>
  );
}

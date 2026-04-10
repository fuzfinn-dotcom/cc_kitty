import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PawPrint, Heart, Brain, Sparkles } from "lucide-react";

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 py-12">
      <div className="max-w-2xl w-full text-center space-y-8">
        {/* Logo / Hero */}
        <div className="space-y-4">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary/10 text-primary mb-2">
            <PawPrint className="w-10 h-10" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-foreground">
            猫咪性格分析器
          </h1>
          <p className="text-lg text-muted-foreground max-w-md mx-auto">
            上传你家猫咪的照片，填写简单的行为问卷<br />
            AI 将生成一份专属于它的性格分析报告
          </p>
        </div>

        {/* Feature Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card className="bg-white/60 backdrop-blur border-primary/20">
            <CardContent className="pt-6 pb-4 text-center space-y-2">
              <Sparkles className="w-6 h-6 mx-auto text-primary" />
              <p className="text-sm font-medium">AI 智能分析</p>
              <p className="text-xs text-muted-foreground">基于行为科学研究</p>
            </CardContent>
          </Card>
          <Card className="bg-white/60 backdrop-blur border-primary/20">
            <CardContent className="pt-6 pb-4 text-center space-y-2">
              <Heart className="w-6 h-6 mx-auto text-primary" />
              <p className="text-sm font-medium">更懂你的猫</p>
              <p className="text-xs text-muted-foreground">发现隐藏的性格特点</p>
            </CardContent>
          </Card>
          <Card className="bg-white/60 backdrop-blur border-primary/20">
            <CardContent className="pt-6 pb-4 text-center space-y-2">
              <Brain className="w-6 h-6 mx-auto text-primary" />
              <p className="text-sm font-medium">相处建议</p>
              <p className="text-xs text-muted-foreground">科学养猫小贴士</p>
            </CardContent>
          </Card>
        </div>

        {/* CTA Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/upload">
            <Button size="lg" className="text-base px-8 py-6 rounded-full shadow-lg hover:shadow-xl transition-all">
              <PawPrint className="w-5 h-5 mr-2" />
              拍照分析
            </Button>
          </Link>
          <Link href="/test">
            <Button size="lg" variant="outline" className="text-base px-8 py-6 rounded-full shadow-sm hover:shadow-md transition-all">
              <Sparkles className="w-5 h-5 mr-2" />
              MBTI 测试
            </Button>
          </Link>
        </div>

        {/* Disclaimer */}
        <p className="text-xs text-muted-foreground">
          本分析仅供娱乐参考，不构成兽医行为诊断
        </p>
      </div>
    </main>
  );
}

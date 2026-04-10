"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { questions } from "@/lib/questions";
import { calcMbti } from "@/lib/calcMbti";
import { PawPrint, ArrowRight, Loader2, ArrowLeft } from "lucide-react";

const SCALE_LABELS = ["", "完全不符合", "比较不符合", "一般", "比较符合", "非常符合"];

export default function TestPage() {
  const router = useRouter();
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>(new Array(questions.length).fill(null));
  const [isSubmitting, setIsSubmitting] = useState(false);

  const q = questions[current];
  const answeredCount = answers.filter((v) => v !== null).length;

  const handleSelect = (value: number) => {
    const newAnswers = [...answers];
    newAnswers[current] = value;
    setAnswers(newAnswers);
  };

  const handleNext = () => {
    if (answers[current] === null) return;

    if (current < questions.length - 1) {
      setCurrent(current + 1);
    } else {
      handleSubmit();
    }
  };

  const handlePrev = () => {
    if (current > 0) {
      setCurrent(current - 1);
    }
  };

  const handleSubmit = () => {
    if (answers.includes(null)) return;
    setIsSubmitting(true);

    const result = calcMbti(answers as number[]);
    sessionStorage.setItem("mbtiResult", JSON.stringify(result));

    setTimeout(() => {
      router.push("/test/result");
    }, 300);
  };

  return (
    <main className="min-h-screen flex flex-col items-center px-4 py-8">
      <div className="max-w-lg w-full space-y-5">

        {/* Header */}
        <div className="text-center space-y-1">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary/10 text-primary mb-2">
            <PawPrint className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold">小猫 MBTI 测试</h1>
          <p className="text-muted-foreground text-sm">
            根据你家猫的真实表现打分，1-5分
          </p>
        </div>

        {/* Progress */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>第 {current + 1} / {questions.length} 题</span>
            <span>{answeredCount} 题已答</span>
          </div>
          <div className="h-2 bg-primary/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-300"
              style={{
                width: `${((current + (answers[current] !== null ? 1 : 0)) / questions.length) * 100}%`,
              }}
            />
          </div>
        </div>

        {/* Question Card */}
        <Card>
          <CardContent className="p-6 space-y-5">
            <p className="text-base font-medium text-center leading-relaxed">
              {q.question}
            </p>

            {/* 1-5 Scale Buttons */}
            <div className="grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((val) => {
                const isSelected = answers[current] === val;
                return (
                  <button
                    key={val}
                    onClick={() => handleSelect(val)}
                    className={`flex flex-col items-center justify-center py-3 rounded-xl border-2 text-sm font-medium transition-all duration-150 ${
                      isSelected
                        ? "border-primary bg-primary text-primary -translate-y-0.5 shadow-sm"
                        : "border-border bg-background hover:border-primary/40 text-muted-foreground"
                    }`}
                  >
                    <span className="text-base font-bold">{val}</span>
                    <span className="text-[10px] leading-tight mt-0.5 text-center opacity-80">
                      {SCALE_LABELS[val]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Scale hint */}
            <div className="flex justify-between text-[10px] text-muted-foreground px-1">
              <span>完全不符合</span>
              <span>非常符合</span>
            </div>
          </CardContent>
        </Card>

        {/* Navigation */}
        <Button
          className="w-full"
          size="lg"
          onClick={handleNext}
          disabled={answers[current] === null || isSubmitting}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              计算中...
            </>
          ) : current === questions.length - 1 ? (
            <>
              查看结果
              <ArrowRight className="w-4 h-4 ml-2" />
            </>
          ) : (
            <>
              下一题
              <ArrowRight className="w-4 h-4 ml-2" />
            </>
          )}
        </Button>

        {/* Back */}
        {current > 0 && (
          <button
            onClick={handlePrev}
            className="w-full text-sm text-muted-foreground hover:text-primary transition-colors flex items-center justify-center gap-1"
          >
            <ArrowLeft className="w-3 h-3" />
            上一题
          </button>
        )}
      </div>
    </main>
  );
}

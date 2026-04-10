/**
 * MBTI 计算逻辑（1-5 分制）
 *
 * 输入：用户每个问题的得分 { dimension: "EI" | "SN" | "TF" | "JP", value: 1-5 }
 * 处理：delta = value - 3，reverse 时取反，累加到对应维度
 * 输出：MBTI类型、原始分、百分比
 */

import { questions, type Question } from "@/lib/questions";

export type Dimension = "EI" | "SN" | "TF" | "JP";
export type MbtiLetter = "E" | "I" | "S" | "N" | "T" | "F" | "J" | "P";

export interface RawScore {
  EI: number;
  SN: number;
  TF: number;
  JP: number;
}

export interface MbtiResult {
  type: string;       // 如 "ENFP"
  title: string;      // 如 "热情冒险派"
  rawScore: RawScore;
  percentage: {
    EI: number;       // 0-100，外向程度
    SN: number;       // 0-100，务实程度
    TF: number;       // 0-100，理性程度
    JP: number;       // 0-100，规律程度
  };
}

const DIMENSION_LETTERS: Record<Dimension, [MbtiLetter, MbtiLetter]> = {
  EI: ["E", "I"],
  SN: ["S", "N"],
  TF: ["T", "F"],
  JP: ["J", "P"],
};

/**
 * 将 1-5 分答案数组转换为 MBTI 结果
 *
 * @param answers - 长度为20的数组，每项为 1-5
 */
export function calcMbti(answers: number[]): MbtiResult {
  const rawScore: RawScore = { EI: 0, SN: 0, TF: 0, JP: 0 };

  for (let i = 0; i < questions.length; i++) {
    const q: Question = questions[i];
    const value = answers[i]; // 1-5

    let delta = value - 3; // -2, -1, 0, 1, 2
    if (q.reverse) delta = -delta;

    rawScore[q.dimension] += delta;
  }

  // 各维度字母：>=0 取前者，<0 取后者
  const letters: MbtiLetter[] = (
    (["EI", "SN", "TF", "JP"] as Dimension[]).map((dim) => {
      const [pos, neg] = DIMENSION_LETTERS[dim];
      return rawScore[dim] >= 0 ? pos : neg;
    }) as MbtiLetter[]
  );

  const type = letters.join("");

  // 百分比换算：
  // 每维度最大绝对值 = 5题 × 2 = 10
  // 百分比 = (rawScore + 10) / 20 * 100 → 映射到 0-100
  // 正分越高 → 越接近 100；负分越低 → 越接近 0
  const percentage = {
    EI: Math.round(((rawScore.EI + 10) / 20) * 100),
    SN: Math.round(((rawScore.SN + 10) / 20) * 100),
    TF: Math.round(((rawScore.TF + 10) / 20) * 100),
    JP: Math.round(((rawScore.JP + 10) / 20) * 100),
  };

  return {
    type,
    title: "",           // title 由 API/模板填充
    rawScore,
    percentage,
  };
}

/**
 * 根据 MBTI 字母，获取维度的正项标签
 */
export function dimensionPositiveLabel(dim: Dimension, letter: MbtiLetter): string {
  const labels: Record<Dimension, Record<string, string>> = {
    EI: { E: "外向", I: "内向" },
    SN: { S: "务实", N: "灵性" },
    TF: { T: "理性", F: "情感" },
    JP: { J: "规律", P: "随性" },
  };
  return labels[dim][letter] ?? "";
}

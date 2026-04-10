/**
 * 猫咪性格分析 API 调用示例
 *
 * 本文件展示如何从任意前端组件调用 /api/cat-personality 接口
 *
 * 使用方式：
 *   import { submitCatPersonalityAnalysis } from "@/lib/cat-personality-api";
 *   const result = await submitCatPersonalityAnalysis(formData);
 */

import { CatPersonalityResponse } from "@/app/api/cat-personality/route";

/**
 * 提交猫咪性格分析
 *
 * @param data - 表单数据（包含图片文件和各评分字段）
 * @returns AI 分析结果
 * @throws 请求失败时抛出错误，错误消息为服务器返回的 error 字段
 */
export async function submitCatPersonalityAnalysis(
  data: {
    image: File | null;
    name?: string;
    ageStage: "kitten" | "adult" | "senior";
    furLength: "short" | "medium" | "long";
    friendliness: number;
    shyness: number;
    activity: number;
    likesHolding: number;
    vocal: number;
    destructive: number;
  }
): Promise<CatPersonalityResponse> {
  const formData = new FormData();

  if (data.image) {
    formData.append("image", data.image);
  }

  formData.append("name", data.name || "我的猫咪");
  formData.append("ageStage", data.ageStage);
  formData.append("furLength", data.furLength);
  formData.append("friendliness", String(data.friendliness));
  formData.append("shyness", String(data.shyness));
  formData.append("activity", String(data.activity));
  formData.append("likesHolding", String(data.likesHolding));
  formData.append("vocal", String(data.vocal));
  formData.append("destructive", String(data.destructive));

  const response = await fetch("/api/cat-personality", {
    method: "POST",
    body: formData,
    // 注意：不要手动设置 Content-Type，浏览器会自动附加正确的 multipart/form-data 及 boundary
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: "请求失败" }));
    throw new Error(error.error || `请求失败 (${response.status})`);
  }

  return response.json() as Promise<CatPersonalityResponse>;
}

// ============================================================
// 使用示例
// ============================================================
//
// 方式一：在 React 组件中使用
//
// async function handleSubmit() {
//   const fileInput = document.getElementById("image") as HTMLInputElement;
//   const file = fileInput.files?.[0];
//
//   const formData = {
//     image: file ?? null,
//     name: "团子",
//     ageStage: "adult",
//     furLength: "short",
//     friendliness: 4,
//     shyness: 2,
//     activity: 5,
//     likesHolding: 3,
//     vocal: 4,
//     destructive: 2,
//   };
//
//   try {
//     const result = await submitCatPersonalityAnalysis(formData);
//     console.log("性格类型：", result.basic_summary);
//     console.log("性格标签：", result.personality_tags);
//     console.log("分析内容：", result.analysis);
//     console.log("相处建议：", result.advice);
//     console.log("趣味旁白：", result.fun_line);
//   } catch (err) {
//     alert(err instanceof Error ? err.message : "分析失败");
//   }
// }
//
// ============================================================
//
// 方式二：从 sessionStorage 中的 base64 图片发起请求
//
// async function submitFromSession() {
//   const base64Image = sessionStorage.getItem("catImage");
//   if (!base64Image) throw new Error("未找到猫咪图片");
//
//   // base64 → File
//   const res = await fetch(base64Image);
//   const blob = await res.blob();
//   const file = new File([blob], "cat.jpg", { type: "image/jpeg" });
//
//   const result = await submitCatPersonalityAnalysis({
//     image: file,
//     name: "团子",
//     ageStage: "adult",
//     furLength: "medium",
//     friendliness: 4,
//     shyness: 2,
//     activity: 3,
//     likesHolding: 5,
//     vocal: 2,
//     destructive: 1,
//   });
//
//   // result.scores 是雷达图数据
//   // result.personality_tags 可直接渲染为标签
// }

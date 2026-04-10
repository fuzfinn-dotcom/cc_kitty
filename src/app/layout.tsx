import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "猫咪性格分析器",
  description: "上传猫咪照片，填写行为问卷，生成专属性格分析报告",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-gradient-to-br from-orange-50 via-amber-50 to-yellow-50 antialiased">
        {children}
      </body>
    </html>
  );
}

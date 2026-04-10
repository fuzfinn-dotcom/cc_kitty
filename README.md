# 猫咪性格分析器

上传猫咪照片，填写行为问卷，AI 生成专属于你家猫的性格分析报告。

## 特性

- 上传猫咪照片，AI 视觉分析外貌特征
- 填写 6 道行为问卷
- 生成性格类型 + 雷达图评分 + 分析文案 + 相处建议
- 无需 API Key 即可运行（内置本地规则引擎）
- 可选接入 Claude AI 进行更精准的多模态分析

## 快速开始

### 方式一：本地运行（无需 API Key）

```bash
cd CC_Kitty
npm install
npm run dev
```

打开 http://localhost:3000（或其他显示的端口）即可使用。

### 方式二：接入 Claude AI

1. 获取 [Anthropic API Key](https://console.anthropic.com/)
2. 复制环境变量文件并填入 Key：

```bash
cp .env.example .env.local
# 编辑 .env.local，填入 ANTHROPIC_API_KEY=sk-ant-...
```

3. 重启开发服务器

## 页面流程

```
首页 → 上传照片（可选跳过）→ 填写问卷 → 查看报告
```

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端框架 | Next.js 14 (App Router) + TypeScript |
| 样式 | Tailwind CSS |
| UI 组件 | Radix UI + shadcn/ui 风格 |
| 图表 | Recharts |
| AI（可选） | Anthropic Claude API (Messages API) |
| 部署 | Vercel（推荐）或 Cloudflare Pages |

## 目录结构

```
src/
├── app/
│   ├── page.tsx                    # 首页
│   ├── upload/page.tsx             # 上传照片页
│   ├── form/page.tsx               # 行为问卷页
│   ├── result/page.tsx             # 分析结果页
│   └── api/
│       └── cat-personality/
│           └── route.ts            # 性格分析 API（含规则引擎 + AI）
├── components/ui/                   # UI 组件
├── types/cat.ts                    # 类型定义
└── lib/
    ├── utils.ts                    # 工具函数
    └── cat-personality-api.ts      # 前端 API 调用示例
```

## API 接口

### `POST /api/cat-personality`

**请求**（multipart/form-data）：

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `image` | File | 否 | 猫咪照片，不传则仅用规则引擎分析 |
| `name` | string | 否 | 猫咪名字 |
| `ageStage` | string | 是 | `kitten` / `adult` / `senior` |
| `furLength` | string | 是 | `short` / `medium` / `long` |
| `friendliness` | number | 是 | 亲人程度 1-5 |
| `shyness` | number | 是 | 怕生程度 1-5 |
| `activity` | number | 是 | 活跃程度 1-5 |
| `likesHolding` | number | 是 | 喜欢被抱程度 1-5 |
| `vocal` | number | 是 | 爱叫程度 1-5 |
| `destructive` | number | 是 | 拆家程度 1-5 |

**响应**：

```json
{
  "basic_summary": "黏人陪伴型",
  "visual_observations": ["观察1", "观察2", "观察3"],
  "personality_tags": ["黏人", "亲人", "话多", "活跃"],
  "scores": {
    "sociability": 4,
    "activity_level": 5,
    "curiosity": 4,
    "expressiveness": 3,
    "independence": 2
  },
  "analysis": "这是一只精力充沛的小猫咪...",
  "advice": ["建议1", "建议2", "建议3"],
  "fun_line": "精力比主人还旺盛的那种！"
}
```

## 部署到 Vercel

### 自动部署（推荐）

1. 将项目推送到 GitHub
2. 在 [vercel.com](https://vercel.com) 导入项目
3. 添加环境变量（可选）：
   - `ANTHROPIC_API_KEY` — 你的 Anthropic API Key
4. 点击 Deploy

### 手动部署

```bash
npm install
npm run build
npm start
```

### 部署环境变量（Vercel）

在 Vercel 项目设置中添加：

| Key | Value | 说明 |
|-----|-------|------|
| `ANTHROPIC_API_KEY` | `sk-ant-...` | Anthropic API Key（选填） |

不填则使用内置规则引擎，功能正常可用。

## 环境变量说明

| 变量 | 必填 | 默认值 | 说明 |
|------|------|--------|------|
| `ANTHROPIC_API_KEY` | 否 | 空 | Anthropic API Key，不填则用本地规则引擎 |
| `ANTHROPIC_MODEL` | 否 | `claude-sonnet-4-7-20250514` | AI 模型名称 |
| `FORCE_AI_MODE` | 否 | `false` | 是否强制使用 AI |

## 前端调用示例

```typescript
import { submitCatPersonalityAnalysis } from "@/lib/cat-personality-api";

const result = await submitCatPersonalityAnalysis({
  image: fileInput.files?.[0] ?? null,
  name: "团子",
  ageStage: "adult",
  furLength: "short",
  friendliness: 4,
  shyness: 2,
  activity: 5,
  likesHolding: 3,
  vocal: 4,
  destructive: 2,
});

console.log(result.personality_tags); // ["黏人", "亲人", "话多", "活跃"]
console.log(result.advice);          // ["每天陪它玩耍...", ...]
console.log(result.fun_line);        // "精力比主人还旺盛的那种！"
```

## 本地开发

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 构建生产版本
npm run build

# 本地预览生产版本
npm start
```

## 免责声明

本产品生成的性格分析报告仅供娱乐参考，不构成专业兽医行为诊断。每只猫都是独特的个体，实际性格可能与报告有所差异。

# 校园活动汇 Campus Event Hub

> 郑州工商学院《低代码开发实践》课程考核作品
> 面向校园场景的**活动发布 + 票务核销 + 志愿者管理 + AI 智能匹配**综合平台

## 一、项目简介

校园活动汇把「发布活动 → 学生报名 → 领电子票 → 现场核销 → 数据复盘」的完整链路搬到线上，
并在活动发布的基础上做了三个方向的纵深扩展：

| 模块 | 能力 |
| --- | --- |
| 活动发布与票务 | 活动 CRUD、名额上限、报名截止、抢票并发控制、电子票二维码、取消报名释放名额 |
| 现场核销 | 扫码枪 / 手工输入票号核销、重复核销拦截、核销流水留痕、名单导出 CSV |
| 志愿者管理 | 岗位发布、名额与志愿时长、报名/退出、录用状态流转 |
| AI 智能匹配 | 兴趣标签 Jaccard 相似度 + 历史分类偏好 + 活动热度 + 时间新鲜度四因子加权打分，输出匹配度与推荐理由 |
| AI 咨询 | 导航栏常驻入口，右侧抽屉对话面板；接入硅基流动大模型，注入真实活动数据与用户画像作答，SSE 流式输出 |
| 数据看板 | 报名/核销 KPI、分类分布、近 7 天报名趋势、活动热度 TOP5 |

## 二、技术栈

- 前端：React 18 + TypeScript + Vite 5 + Tailwind CSS 3 + React Router 6
- 后端：Supabase（PostgreSQL 15 + Auth + Row Level Security + PL/pgSQL RPC）
- AI 能力：硅基流动 SiliconFlow（OpenAI 兼容接口，默认 `deepseek-ai/DeepSeek-V4.1-Flash`）+ Vercel Serverless Function 服务端代理
- 部署：Vercel（静态托管 + SPA 路由重写 + Serverless Function）+ GitHub（源码托管）
- 二维码：qrcode.react

## 三、目录结构

```
campus-event-hub/
├─ src/
│  ├─ components/        # 布局、活动卡片、通用 UI（Toast/Modal/KPI/进度条）
│  ├─ context/Auth.tsx   # 登录态、个人档案、注册登录
│  ├─ lib/
│  │  ├─ supabase.ts     # Supabase 客户端与错误文案映射
│  │  ├─ types.ts        # 数据模型类型定义
│  │  ├─ recommend.ts    # AI 智能匹配推荐引擎（可解释多因子模型）
│  │  └─ utils.ts        # 日期/CSV/状态等工具函数
│  ├─ pages/             # 首页、活动详情、电子票、我的票夹、管理后台、核销台、数据看板
│  ├─ App.tsx            # 路由与登录守卫
│  └─ main.tsx
├─ supabase/
│  ├─ schema.sql         # 建表 / 索引 / 触发器 / RLS 策略 / RPC 函数（可重复执行）
│  └─ seed.sql           # 演示账号、7 场活动、报名、志愿岗位与评价数据
├─ api/
│  └─ ai-consult.ts      # AI 咨询服务端代理：注入系统提示词 + SSE 流式转发（密钥只在服务端）
├─ vercel.json           # SPA 路由重写（排除 /api）与安全响应头
└─ .env.example          # 环境变量样例
```

## 四、本地运行

```bash
npm install
cp .env.example .env      # 填入 Supabase URL 与 anon key
npm run dev               # http://localhost:5173
npm run build             # 产物输出到 dist/
```

## 五、数据库初始化

1. 打开 Supabase 控制台 → **SQL Editor**；
2. 依次执行 `supabase/schema.sql`、`supabase/seed.sql`；
3. 在 **Project Settings → API** 复制 `Project URL` 与 `anon public` key 填入环境变量。

## 六、演示账号

| 角色 | 邮箱 | 密码 | 能做什么 |
| --- | --- | --- | --- |
| 学生 | student@campus.edu.cn | 123456 | 浏览/报名/领票/评价/志愿报名 |
| 主办方 | club@campus.edu.cn | 123456 | 发布活动、核销、志愿者录用、数据看板 |
| 管理员 | admin@campus.edu.cn | 123456 | 同主办方且可见全部活动 |

## 七、关键设计

1. **防超卖**：`register_event()` 使用 `select ... for update` 锁定活动行再统计已报名数，
   把「查名额 + 写报名」放进同一事务，避免并发下超出容量。
2. **RPC 收敛写操作**：报名、取消、核销三类写操作全部通过 `security definer` 函数完成，
   业务规则集中在数据库层，前端无法绕过校验直接改表。
3. **RLS 兜底**：8 张表全部开启行级安全。学生只能看到自己的票与已发布活动；
   主办方按 `organizer_id` 隔离；统计口径通过 `event_stats()` 只返回聚合数字，不泄露个人信息。
4. **票号规则**：`CEH + YYMMDD + 6 位随机码`，全局唯一并由数据库唯一索引兜底。
5. **推荐可解释**：每个推荐项都附带「匹配度 + 理由 + 命中标签」，避免黑箱推荐。
6. **AI 咨询不裸奔**：前端只 POST 到 `/api/ai-consult`，硅基流动 API Key 存在 Vercel 环境变量
   `SILICONFLOW_API_KEY` 中，由 Node Serverless Function 读取并转发；系统提示词把"在售活动 +
   用户兴趣 + 推荐 Top3"作为事实上下文注入，模型只允许引用给定数据，杜绝编造活动与名额；
   上游 SSE 增量在函数内解析后以纯文本流写回，首字延迟约 1 秒，失败时返回可读错误而不是白屏。

## 八、线上部署信息

| 项 | 值 |
| --- | --- |
| 源码仓库 | https://github.com/meijiaheng/campus-event-hub （public，main 分支） |
| 线上演示 | https://campus-event-hub-roan.vercel.app |
| 自定义域名 | https://campus-event.rangzijigenghao.online （需在 Namecheap 添加 CNAME 后生效） |
| Supabase 项目 | 名称 `campus-event-hub`，区域 Singapore（ap-southeast-1），引用 `rgncklmxxrcdvncjqypk` |
| 数据库直连 | `aws-1-ap-southeast-1.pooler.supabase.com:5432`（`postgres.rgncklmxxrcdvncjqypk`） |
| 课程报告 | `docs/《低代码开发实践》课程实践报告-校园活动汇.docx`（15 页 / 1.1 万字） |

> 说明：`src/lib/supabase.ts` 内置了公共项目地址与 anon key 作为兜底，因此 Vercel 不配置环境变量也能构建；
> 如需切换到自己的项目，配置 `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` 即可覆盖。
> anon key 本就随前端下发，数据安全由 8 张表的 RLS 策略保证，请勿在前端使用 service_role key。

## 九、AI 咨询功能配置

1. 登录 [cloud.siliconflow.cn](https://cloud.siliconflow.cn) → **API 密钥** → 新建，复制以 `sk-`/`pk-` 开头的密钥；
2. Vercel 项目 → **Settings → Environment Variables** 新增 `SILICONFLOW_API_KEY`（Production / Preview / Development 全选）；
3. 可选 `SILICONFLOW_MODEL` 覆盖默认模型（默认 `deepseek-ai/DeepSeek-V4.1-Flash`，实测首字约 1.3 秒）；
4. 本地开发时把同样两行写进 `.env.local`（该文件已被 `.gitignore` 忽略）。

> 密钥绝对不要加 `VITE_` 前缀 —— 加了会被 Vite 打进前端产物，等于公开泄露。
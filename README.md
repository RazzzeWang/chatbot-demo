# 🤖 AI Chat - Intelligent Assistant

一个基于 **React + Node.js** 全栈的智能 AI 对话系统，集成了阿里云 DashScope 平台的 **Qwen** 大语言模型，支持实时流式对话、文件上传分析、Markdown 渲染、文件管理等功能。

---

## ✨ 功能特性

### 💬 智能对话
- 基于 Qwen 大模型的实时对话
- **SSE (Server-Sent Events) 流式消息渲染**，所见即所得
- Markdown 格式响应，支持代码高亮、表格、图片
- 对话历史管理（创建、切换、删除对话）

### 📁 文件管理
- **多格式文件上传**：图片、PDF、Word、Excel、PPT、文本文件
- **拖拽/粘贴**上传 — 支持截图的直接粘贴（Ctrl+V）
- 文件列表查看（卡片网格布局）
- 文件操作：**重命名、下载、删除**
- 文件信息展示（类型、大小、上传时间、处理状态）

### 🎨 界面设计
- 深色 AI 主题，渐变与发光效果
- **毛玻璃（Glassmorphism）** 设计语言
- 流畅的动画与过渡
- 响应式布局

### 🧠 AI 能力
- Qwen 大模型对话
- 图片/PDF 内容分析（OCR）
- Office 文档内容提取

---

## 🏗️ 项目架构

```
chatbot/
├── server/                     # 后端服务 (Node.js + Express)
│   ├── src/
│   │   ├── index.js            # 入口文件，Express 服务器
│   │   ├── config.js           # 配置（端口、API Key、模型等）
│   │   ├── routes/
│   │   │   ├── files.js        # 文件 CRUD API（上传/列表/重命名/删除/下载）
│   │   │   ├── conversations.js # 对话管理 API
│   │   │   └── chat.js         # 聊天 API（SSE 流式响应）
│   │   └── services/
│   │       ├── aiService.js    # DashScope AI 接口（Qwen + 文件处理）
│   │       ├── database.js     # SQLite 数据库操作（sql.js）
│   │       └── fileProcessor.js# 文件内容提取（Word/Excel/图片等）
│   ├── data/
│   │   └── chat.db             # SQLite 数据库文件
│   ├── uploads/                # 上传文件存储目录
│   │   ├── images/             # 图片文件
│   │   ├── docs/               # PDF 文档
│   │   └── files/              # 其他文件
│   └── package.json
│
├── client/                     # 前端应用 (React + Vite + TypeScript)
│   ├── src/
│   │   ├── components/
│   │   │   ├── Chat/           # 聊天相关组件
│   │   │   │   ├── ChatView.tsx          # 聊天视图
│   │   │   │   ├── MessageList.tsx       # 消息列表
│   │   │   │   ├── MessageItem.tsx       # 单条消息
│   │   │   │   ├── MessageInput.tsx      # 消息输入（含拖拽上传）
│   │   │   │   ├── MarkdownRenderer.tsx  # Markdown 实时渲染
│   │   │   │   ├── FilePreviewInline.tsx # 文件内联预览
│   │   │   │   └── EmptyState.tsx        # 空状态
│   │   │   ├── Files/          # 文件管理组件
│   │   │   │   ├── FileManagerView.tsx   # 文件管理视图
│   │   │   │   ├── FileUploader.tsx      # 拖拽上传区域
│   │   │   │   ├── FileGrid.tsx          # 文件网格
│   │   │   │   ├── FileCard.tsx          # 文件卡片
│   │   │   │   └── FileInfoModal.tsx     # 文件信息弹窗
│   │   │   ├── Sidebar/        # 侧边栏
│   │   │   │   ├── Sidebar.tsx           # 侧边栏容器
│   │   │   │   └── ConversationList.tsx  # 对话列表
│   │   │   ├── Layout/         # 布局组件
│   │   │   │   ├── AppLayout.tsx         # 主布局
│   │   │   │   └── Header.tsx            # 顶部导航栏
│   │   │   └── UI/             # 基础 UI 组件
│   │   │       ├── Button.tsx
│   │   │       ├── Modal.tsx
│   │   │       └── Spinner.tsx
│   │   ├── hooks/
│   │   │   ├── useChat.ts      # 聊天状态管理（SSE）
│   │   │   └── useFileManager.ts # 文件管理状态
│   │   ├── services/
│   │   │   ├── api.ts          # HTTP API 客户端
│   │   │   ├── chatStream.ts   # SSE 流式聊天客户端
│   │   │   └── config.ts       # API 配置
│   │   ├── types/
│   │   │   └── index.ts        # TypeScript 类型定义
│   │   └── styles/
│   │       └── globals.css     # 全局样式 + AI 主题
│   └── package.json
│
├── start.sh                    # 一键启动脚本
├── .gitignore                  # Git 忽略规则
└── README.md
```

---

## 📊 数据流设计

```
┌──────────┐   SSE/HTTP    ┌──────────┐   HTTP/REST    ┌─────────────┐
│          │ ◄───────────► │          │ ◄─────────────► │             │
│  React   │   流式消息      │  Node.js  │   文件管理     │  DashScope  │
│  Frontend│   聊天请求      │  Backend  │   对话历史     │  Qwen API   │
│          │                │          │                │             │
└──────────┘                └──────────┘                └─────────────┘
     │                           │                          │
     │ 粘贴截图/拖拽文件          │ 文件处理                  │
     ▼                           ▼                          ▼
  Clipboard API              fileProcessor.js          AI 响应流式返回
  Drag & Drop API            (OCR/文本提取)
```

### 消息流
1. 用户输入消息 → `MessageInput` 组件
2. 通过 `POST /chatbot-api/chat/stream` 发送请求
3. 后端接收后调用 `aiService.streamChat()` → Qwen API
4. AI 响应通过 SSE 分块推送（`chat:chunk`）
5. 前端 `MessageItem` 组件实时渲染 Markdown 内容
6. 完成后发送 `chat:done` 事件，消息持久化

### 文件流
1. 用户拖拽/粘贴/选择文件 → `FileUploader` 组件
2. 通过 `POST /chatbot-api/files/upload` 上传至后端
3. 后端存储文件并提取内容（文本/OCR）
4. 返回文件元信息，前端显示文件预览
5. 文件可附加到聊天消息中，作为 AI 对话上下文

---

## 🚀 快速开始

### 前置要求
- **Node.js** >= 18.0.0
- **npm** >= 9.0.0

### 1. 安装依赖

```bash
# 安装后端依赖
cd server && npm install

# 安装前端依赖
cd ../client && npm install
```

### 2. 配置环境变量（可选）

服务端默认配置了提供的 API Key，如需修改：

```bash
# 编辑 server/src/config.js 或设置环境变量
export DASHSCOPE_API_KEY=your-api-key
export PORT=3002
```

### 3. 启动服务

**启动后端：**

```bash
cd server
npm run dev
```

后端将在 `http://localhost:3002` 启动。

**启动前端：**

```bash
cd client
npm run dev
```

前端将在 `http://localhost:5173` 启动（自动代理 API 请求到后端）。

### 4. 验证服务

```bash
# 健康检查
curl http://localhost:3002/chatbot-api/health
```

### 5. 访问应用

打开浏览器访问 **http://localhost:5173**

---

## 🔌 API 接口

### REST API

| 方法   | 路径                               | 说明         |
|--------|-----------------------------------|-------------|
| GET    | `/chatbot-api/health`             | 健康检查     |
| POST   | `/chatbot-api/files/upload`       | 上传文件     |
| GET    | `/chatbot-api/files`              | 文件列表     |
| GET    | `/chatbot-api/files/:id`          | 文件信息     |
| PUT    | `/chatbot-api/files/:id`          | 重命名文件   |
| DELETE | `/chatbot-api/files/:id`          | 删除文件     |
| GET    | `/chatbot-api/files/:id/download` | 下载文件     |
| GET    | `/chatbot-api/conversations`      | 对话列表     |
| POST   | `/chatbot-api/conversations`      | 创建对话     |
| GET    | `/chatbot-api/conversations/:id`  | 对话详情     |
| DELETE | `/chatbot-api/conversations/:id`  | 删除对话     |

### SSE API

| 端点                               | 方法   | 说明                 |
|-----------------------------------|--------|---------------------|
| `/chatbot-api/chat/stream`        | POST   | 发送消息并接收流式响应 |

#### SSE 事件类型

| 事件类型                    | 说明                 |
|---------------------------|---------------------|
| `chat:userMessage`        | 用户消息确认           |
| `chat:aiStart`            | AI 开始响应           |
| `chat:chunk`              | AI 流式响应片段        |
| `chat:done`               | AI 响应完成           |
| `chat:error`              | 错误信息              |

---

## 🛠️ 技术栈

### 前端
- **React 19** + **TypeScript**
- **Vite** 构建工具
- **Tailwind CSS v3** 样式框架
- **react-markdown** + **remark-gfm** Markdown 渲染
- **rehype-highlight** 代码高亮
- **SSE (Server-Sent Events)** 实时通信
- **lucide-react** 图标库

### 后端
- **Node.js** + **Express**
- **sql.js** SQLite 数据库
- **OpenAI SDK** (兼容 DashScope API)
- **Multer** 文件上传
- **Mammoth** Word 文档解析
- **xlsx** Excel 文档解析
- **pdf-parse** PDF 解析
- **sharp** 图片处理

### AI 平台
- **阿里云 DashScope**
- **Qwen (通义千问)** 大语言模型

---

## 📸 界面预览

### 聊天界面
- 左侧：对话列表侧边栏
- 顶部：视图切换（聊天/文件管理）
- 中央：消息流式渲染区域
- 底部：消息输入框（支持拖拽/粘贴上传）

### 文件管理
- 卡片网格布局展示文件
- 拖拽上传区域
- 文件信息查看弹窗
- 支持重命名、下载、删除操作

## 📝 License

MIT
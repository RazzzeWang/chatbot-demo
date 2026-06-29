// API route prefix — change this to switch all backend API paths
export const API_PREFIX = '/chatbot-api';

export const config = {
  port: 3002,
  // DashScope configuration
  dashscope: {
    apiKey: process.env.DASHSCOPE_API_KEY || 'sk-6c51b8e6cca7415ebb23ef86d3bb73e9',
    baseUrl: 'https://ws-qzpqqck00ixk4vgu.cn-beijing.maas.aliyuncs.com',
    openAiCompatible: 'https://ws-qzpqqck00ixk4vgu.cn-beijing.maas.aliyuncs.com/compatible-mode/v1',
    dashScope: 'https://ws-qzpqqck00ixk4vgu.cn-beijing.maas.aliyuncs.com/api/v1',
    workspaceId: 'ws-qzpqqck00ixk4vgu',
  },
  // Qwen model name
  qwenModel: 'qwen-plus',
  // File upload configuration
  upload: {
    baseDir: new URL('../uploads', import.meta.url).pathname,
    maxFileSize: 50 * 1024 * 1024, // 50MB
    allowedTypes: [
      'image/jpeg', 'image/png', 'image/gif', 'image/webp',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-powerpoint',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'text/plain', 'text/markdown',
    ],
  },
};

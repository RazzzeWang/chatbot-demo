// API route prefix — change this to switch all backend API paths
export const API_PREFIX = '/chatbot-api';

export const config = {
  port: process.env.PORT || 3002,
  dashscope: {
    apiKey: process.env.DASHSCOPE_API_KEY || 'sk-6c51b8e6cca7415ebb23ef86d3bb73e9',
    baseUrl: 'https://ws-qzpqqck00ixk4vgu.cn-beijing.maas.aliyuncs.com',
    openAiCompatible: 'https://ws-qzpqqck00ixk4vgu.cn-beijing.maas.aliyuncs.com/compatible-mode/v1',
    dashScope: 'https://ws-qzpqqck00ixk4vgu.cn-beijing.maas.aliyuncs.com/api/v1',
    workspaceId: 'ws-qzpqqck00ixk4vgu',
  },
  qwenModel: 'qwen-plus',
  upload: {
    baseDir: new URL('../uploads', import.meta.url).pathname,
    maxFileSize: 50 * 1024 * 1024,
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
  wechat: {
    corpId: 'wwc8eb00db69ed05d5',
    agentId: '1000003',
    secret: 'eSyee0k-qdnEGgd45Qa52DLxqcR8ZHUDkLRmZh1IaDU',
    token: 'NHY3uBJrdd8oNmPL',
    encodingAESKey: 'eMPQKHQvHh9a8NKESGCkEPTJdBl8qmGk85I7yq5GRtZ',
    apiBase: 'https://qyapi.weixin.qq.com',
    callbackTimeout: 5000,
    thumbMediaId: '29bC87pMi09u-TWcSsfN_7L1edQZF4ulKQSKoOAS4oReCNR0wNj5S8YVbvzkb7MA0vmoHVprnZaaMiUkbBEJb_A',
  },
  miniApp: {
    appId: 'wx98a67fdd58dad7d5',
    secret: '549de7ddb3cc618a05192769776a3bec',
    originalId: 'gh_b46679ae8ac3',
    kfId: 'kfca8ea64c020530846',
    useMiniprogramCard: false,
  },
};

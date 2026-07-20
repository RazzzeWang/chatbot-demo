import express, { Router } from 'express';
import cors from 'cors';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
import { config, API_PREFIX } from './config.js';
import { fileRouter } from './routes/files.js';
import { conversationRouter } from './routes/conversations.js';
import { chatRouter } from './routes/chat.js';
import { wechatRouter } from './routes/wechat.js';
import { initDatabase } from './services/database.js';
import { authRouter } from './middleware/authMiddleware.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Middleware
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174', 'http://127.0.0.1:5173', 'https://qyapi.weixin.qq.com'],
  credentials: true,
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Ensure upload directories exist
const uploadDirs = ['images', 'files', 'docs'];
uploadDirs.forEach(dir => {
  const dirPath = path.join(config.upload.baseDir, dir);
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
});

// API Routes
app.use(`${API_PREFIX}/files`, fileRouter);
app.use(`${API_PREFIX}/conversations`, conversationRouter);
app.use(`${API_PREFIX}/chat`, chatRouter);
app.use(`${API_PREFIX}/uploads`, express.static(config.upload.baseDir));

// WeChat routes
app.use(`${API_PREFIX}/wechat`, wechatRouter);

// Auth routes
app.use(`${API_PREFIX}/auth`, authRouter(Router()));

// Health check
app.get(`${API_PREFIX}/health`, (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: err.message,
  });
});

// Initialize database then start server
initDatabase().then(() => {
  app.listen(config.port, () => {
    const wechatEnabled = config.wechat.corpId && config.wechat.secret;
    console.log(`
╔══════════════════════════════════════════════╗
║         🤖 AI Chatbot Server Ready           ║
║──────────────────────────────────────────────║
║  Port:        ${String(config.port).padEnd(30)}║
║  API:         http://localhost:${String(config.port).padEnd(21)}║
║  Model:       ${config.qwenModel.padEnd(33)}║
║  WeChat:      ${(wechatEnabled ? '✅ Enabled' : '❌ Disabled').padEnd(30)}║
║──────────────────────────────────────────────║
║  Health:      /chatbot-api/health            ║
║  WeChat CB:   /chatbot-api/wechat/callback   ║
╚══════════════════════════════════════════════╝
    `);
  });
});

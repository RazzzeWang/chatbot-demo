import { sendTextMessage, sendFileMessage } from './wechatService.js';
import { streamChat } from './aiService.js';
import * as db from './database.js';
import { v4 as uuidv4 } from 'uuid';

const queue = [];
let isProcessing = false;

export function enqueueMessage(message) {
  queue.push(message);
  processQueue();
}

async function processQueue() {
  if (isProcessing || queue.length === 0) return;
  
  isProcessing = true;
  
  while (queue.length > 0) {
    const message = queue.shift();
    try {
      await handleMessage(message);
    } catch (error) {
      console.error('Message processing error:', error);
    }
    await new Promise(r => setTimeout(r, 100));
  }
  
  isProcessing = false;
}

async function handleMessage(message) {
  const { userId, content, messageType, mediaId, rawMessage } = message;
  
  let conversationId = db.getConversationByUserId(userId);
  
  if (!conversationId) {
    conversationId = db.createConversation(
      uuidv4(),
      content ? content.slice(0, 50) : 'File Analysis',
      userId
    ).id;
  }
  
  const userMessage = {
    id: uuidv4(),
    role: 'user',
    content: content || '[Attachment]',
    files: [],
    timestamp: new Date().toISOString(),
  };
  
  db.addMessage(conversationId, userMessage);
  
  let resolvedFiles = [];
  
  if (messageType === 'image' && mediaId) {
    try {
      resolvedFiles = await processImageMessage(mediaId);
    } catch (error) {
      console.error('Image processing error:', error);
    }
  } else if (messageType === 'file' && mediaId) {
    try {
      resolvedFiles = await processFileMessage(mediaId);
    } catch (error) {
      console.error('File processing error:', error);
    }
  }
  
  const conversation = db.getConversation(conversationId);
  const msgsForAI = conversation.messages.concat(userMessage).map(m => ({
    role: m.role,
    content: m.content || '[Attachment]',
  }));
  
  let fullContent = '';
  
  await new Promise((resolve) => {
    streamChat(msgsForAI, {
      files: resolvedFiles,
      onChunk: (chunk) => {
        fullContent += chunk;
      },
      onDone: async (content) => {
        fullContent = content;
        
        const aiMessage = {
          id: uuidv4(),
          role: 'assistant',
          content: fullContent,
          timestamp: new Date().toISOString(),
        };
        db.addMessage(conversationId, aiMessage);
        
        await sendTextMessage(userId, formatReply(fullContent));
        resolve();
      },
      onError: async (error) => {
        console.error('AI error:', error);
        await sendTextMessage(userId, `抱歉，处理失败：${error}`);
        resolve();
      },
    });
  });
}

async function processImageMessage(mediaId) {
  return [];
}

async function processFileMessage(mediaId) {
  return [];
}

function formatReply(content) {
  let formatted = content;
  
  formatted = formatted.replace(/```[\s\S]*?```/g, '[代码块]');
  formatted = formatted.replace(/`([^`]+)`/g, '$1');
  formatted = formatted.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  formatted = formatted.replace(/[#*_~`]/g, '');
  
  const maxLength = 2000;
  if (formatted.length > maxLength) {
    formatted = formatted.slice(0, maxLength) + '\n\n...（内容过长，已截断）';
  }
  
  return formatted;
}
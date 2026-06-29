import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { streamChat } from '../services/aiService.js';
import * as db from '../services/database.js';

const router = Router();

/**
 * POST /api/chat/stream
 * Send a message and stream AI response via SSE
 */
router.post('/stream', (req, res) => {
  const { conversationId, content, files } = req.body;

  if (!content && (!files || files.length === 0)) {
    return res.status(400).json({ error: 'Message content is required' });
  }

  // SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const sendEvent = (type, data) => {
    res.write(`data: ${JSON.stringify({ type, data })}\n\n`);
  };

  // Get or create conversation
  let conversation;
  if (conversationId && db.getConversation(conversationId)) {
    conversation = db.getConversation(conversationId);
  } else {
    conversation = db.createConversation(
      uuidv4(),
      content ? content.slice(0, 50) : 'File Analysis'
    );
  }

  // Resolve file details from database
  const resolvedFiles = (files || [])
    .map(f => db.getFile(f.id))
    .filter(Boolean)
    .map(f => ({
      id: f.id,
      originalName: f.originalName,
      mimeType: f.mimeType,
      size: f.size,
      relativePath: f.relativePath,
      uploadedAt: f.uploadedAt,
      processed: f.processed,
      extractedContent: f.extractedContent,
    }));

  // Add user message
  const userMessage = {
    id: uuidv4(),
    role: 'user',
    content,
    files: resolvedFiles.map(f => ({
      id: f.id,
      originalName: f.originalName,
      mimeType: f.mimeType,
      size: f.size,
      relativePath: f.relativePath,
      uploadedAt: f.uploadedAt,
      processed: f.processed,
    })),
    timestamp: new Date().toISOString(),
  };
  db.addMessage(conversation.id, userMessage);

  // Send user message confirmation
  sendEvent('chat:userMessage', {
    conversationId: conversation.id,
    message: userMessage,
  });

  // Prepare AI message
  const aiMessageId = uuidv4();
  sendEvent('chat:aiStart', {
    messageId: aiMessageId,
    conversationId: conversation.id,
  });

  // Stream AI response
  (async () => {
    try {
      const msgsForAI = conversation.messages.concat(userMessage).map(m => ({
        role: m.role,
        content: m.content || '[File attached]',
      }));

      await streamChat(msgsForAI, {
        files: resolvedFiles,
        onChunk: (chunk) => {
          sendEvent('chat:chunk', { messageId: aiMessageId, content: chunk });
        },
        onDone: (fullContent) => {
          const aiMessage = {
            id: aiMessageId,
            role: 'assistant',
            content: fullContent,
            timestamp: new Date().toISOString(),
          };
          db.addMessage(conversation.id, aiMessage);

          const updatedConv = db.getConversation(conversation.id);

          sendEvent('chat:done', {
            messageId: aiMessageId,
            conversationId: conversation.id,
            conversation: updatedConv,
            message: aiMessage,
          });
          res.end();
        },
        onError: (error) => {
          sendEvent('chat:error', { messageId: aiMessageId, error });
          res.end();
        },
      });
    } catch (error) {
      sendEvent('chat:error', { messageId: aiMessageId, error: error.message });
      res.end();
    }
  })();

  req.on('close', () => {});
});

export { router as chatRouter };

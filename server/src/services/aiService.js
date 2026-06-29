import fs from 'fs';
import { config } from '../config.js';

const BASE = config.dashscope.openAiCompatible;
const API_KEY = config.dashscope.apiKey;

function buildHeaders() {
  return {
    'Authorization': `Bearer ${API_KEY}`,
    'Content-Type': 'application/json',
  };
}

/**
 * Merge user question with pre-extracted file content.
 * All files (images via OCR, PDFs, documents) have extractedContent cached at upload time.
 * No base64 images are sent — just text from OCR.
 */
function buildUserText(userText, files) {
  if (!files || files.length === 0) {
    return userText || '[Message]';
  }

  let result = userText || '';

  for (const file of files) {
    const content = file.extractedContent
      ? file.extractedContent
      : `[File: ${file.originalName} - no content extracted]`;

    result += `\n\n--- Content from "${file.originalName}" ---\n${content}\n--- End of file ---`;
  }

  return result.trim();
}

/**
 * Stream chat: call Qwen with user question + extracted file text.
 */
export async function streamChat(messages, options = {}) {
  const { onChunk, onDone, onError, files } = options;

  try {
    const apiMessages = [
      {
        role: 'system',
        content: 'You are a helpful AI assistant. You can analyze file contents including OCR text from images. Respond in Markdown when appropriate.',
      },
    ];

    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i];
      const isLastUser = msg.role === 'user' && i === messages.length - 1;

      if (isLastUser && files?.length > 0) {
        apiMessages.push({
          role: 'user',
          content: buildUserText(msg.content, files),
        });
      } else {
        apiMessages.push({
          role: msg.role,
          content: msg.content || '[Attachment]',
        });
      }
    }

    const response = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      headers: buildHeaders(),
      body: JSON.stringify({
        model: config.qwenModel,
        messages: apiMessages,
        stream: false,
        temperature: 0.7,
        max_tokens: 4096,
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => response.statusText);
      throw new Error(`API error (${response.status}): ${errText}`);
    }

    const result = await response.json();
    const fullContent = result.text || result.choices?.[0]?.message?.content || '';

    // Simulate streaming with throttled chunk emission
    if (fullContent) {
      const MIN_INTERVAL = 120; // ms — minimum time between chunk emissions
      const MAX_CHUNK_SIZE = 50; // chars — max chars per flush

      if (fullContent.length < MAX_CHUNK_SIZE) {
        if (onChunk) onChunk(fullContent);
      } else {
        let pos = 0;
        let lastEmit = 0;

        while (pos < fullContent.length) {
          const now = Date.now();
          const elapsed = now - lastEmit;

          if (elapsed >= MIN_INTERVAL) {
            const size = Math.min(20 + Math.floor(Math.random() * 20), fullContent.length - pos, MAX_CHUNK_SIZE);
            if (onChunk) onChunk(fullContent.slice(pos, pos + size));
            pos += size;
            lastEmit = now;
          }

          if (pos < fullContent.length) {
            await new Promise(r => setTimeout(r, 10));
          }
        }
      }
    }

    if (onDone) onDone(fullContent);
    return fullContent;
  } catch (error) {
    console.error('AI Service error:', error);
    if (onError) onError(error.message);
    throw error;
  }
}

/**
 * OCR via DashScope — kept for ad-hoc use
 */
export async function processOCR(imagePath) {
  try {
    const { extractTextFromImage } = await import('./fileProcessor.js');
    return await extractTextFromImage(imagePath);
  } catch (error) {
    console.error('OCR error:', error);
    return `OCR failed: ${error.message}`;
  }
}

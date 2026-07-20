import fs from 'fs/promises';
import path from 'path';
import mammoth from 'mammoth';
import sharp from 'sharp';
import OpenAI from 'openai';
import { config } from '../config.js';

/**
 * Lazy-initialized DashScope client for OCR
 */
let _dashscopeClient = null;
function getDashScopeClient() {
  if (!_dashscopeClient) {
    _dashscopeClient = new OpenAI({
      apiKey: config.dashscope.apiKey,
      baseURL: config.dashscope.openAiCompatible,
    });
  }
  return _dashscopeClient;
}

/**
 * Extract text from a PDF file using pdf-parse
 */
async function extractTextFromPDF(filePath) {
  try {
    // Import pdf-parse's core directly to avoid the debug-mode side effect
    // (the main index.js reads a test file when module.parent is null in ESM)
    const pdfParse = await import('pdf-parse/lib/pdf-parse.js');
    const parseFn = pdfParse.default || pdfParse;
    const dataBuffer = await fs.readFile(filePath);
    const data = await parseFn(dataBuffer);
    return data.text;
  } catch (error) {
    console.error('PDF extraction error:', error);
    return `[Error extracting PDF: ${error.message}]`;
  }
}

/**
 * Extract text from a DOCX file using mammoth
 */
async function extractTextFromDOCX(filePath) {
  try {
    const buffer = await fs.readFile(filePath);
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  } catch (error) {
    console.error('DOCX extraction error:', error);
    return `[Error extracting DOCX: ${error.message}]`;
  }
}

/**
 * Extract text from an image using DashScope OCR API (qwen-vl-ocr)
 */
export async function extractTextFromImage(filePath) {
  try {
    const client = getDashScopeClient();
    const imageBuffer = await fs.readFile(filePath);

    // Check image size and compress if needed
    const metadata = await sharp(imageBuffer).metadata();
    let processedBuffer = imageBuffer;

    // If image is very large, compress it
    if (metadata.width > 2000 || metadata.height > 2000 || imageBuffer.length > 4 * 1024 * 1024) {
      processedBuffer = await sharp(imageBuffer)
        .resize(2000, 2000, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer();
    }

    const base64Image = processedBuffer.toString('base64');
    const mimeType = metadata.format ? `image/${metadata.format}` : 'image/png';

    // Call DashScope OCR API
    const response = await client.chat.completions.create({
      model: 'qwen-vl-ocr',
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image_url',
              image_url: { url: `data:${mimeType};base64,${base64Image}` },
            },
            { type: 'text', text: '请完整提取图片中的所有文字内容，包括标题、正文、表格、页眉页脚等。保持原始排版格式。' },
          ],
        },
      ],
    });

    const text = response.choices[0]?.message?.content || '';
    return text;
  } catch (error) {
    console.error('Image OCR extraction error:', error);
    return `[Error performing OCR: ${error.message}]`;
  }
}

/**
 * Main document extraction dispatcher
 * Follows the same pattern as the working documentProcessor.js
 */
export async function extractDocumentText(filePath, mimeType) {
  const ext = path.extname(filePath).toLowerCase();

  console.log(`Extracting text from ${filePath} (type: ${ext}, mime: ${mimeType})`);

  if (ext === '.pdf' || mimeType?.includes('pdf')) {
    return await extractTextFromPDF(filePath);
  } else if (ext === '.docx' || mimeType?.includes('word') || mimeType?.includes('docx')) {
    return await extractTextFromDOCX(filePath);
  } else if (['.png', '.jpg', '.jpeg', '.gif', '.bmp', '.webp', '.tiff', '.tif'].includes(ext) ||
             mimeType?.startsWith('image/')) {
    return await extractTextFromImage(filePath);
  } else if (ext === '.txt' || mimeType?.includes('text')) {
    return await fs.readFile(filePath, 'utf-8');
  } else {
    // Excel fallback via xlsx
    try {
      const XLSX = await import('xlsx');
      const workbook = XLSX.readFile(filePath);
      let text = '';
      workbook.SheetNames.forEach(name => {
        const sheet = workbook.Sheets[name];
        const csv = XLSX.utils.sheet_to_csv(sheet);
        text += `--- Sheet: ${name} ---\n${csv}\n`;
      });
      return text;
    } catch {
      return `[Unsupported file type: ${ext}]`;
    }
  }
}

/**
 * Get a preview/summary of the document text (first N chars)
 */
export function getTextPreview(text, maxLength = 500) {
  if (!text) return '';
  const trimmed = text.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return trimmed.substring(0, maxLength) + '...\n\n[文档较长，已截取前' + maxLength + '字符]';
}

// All file content extraction is done via extractDocumentText() at upload time.
// Images and PDFs use DashScope qwen-vl-ocr via OpenAI SDK.
// Text/DOCX/Excel use direct parsing.

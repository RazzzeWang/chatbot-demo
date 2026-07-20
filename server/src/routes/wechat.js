import express, { Router } from 'express';
import { verifyURL, decryptMessage, sendTextMessage, syncKFMessage, sendKFTextMessage, sendKFLinkMessage, sendKFMiniprogramMessage, sendGroupMessage, getUserInfo, downloadAndProcessImage, downloadMediaFile } from '../services/wechatService.js';
import { streamChat } from '../services/aiService.js';
import { parseStringPromise } from 'xml2js';
import { createOrUpdateWechatUser, createWechatMessage, updateWechatMessageAgentResponse, createFile, checkAuthorization, createOrUpdateUserMapping } from '../services/database.js';
import { API_PREFIX, config } from '../config.js';
import { extractDocumentText } from '../services/fileProcessor.js';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

async function handleUnauthorized(userId, toUserName, isGroupChat, chatId) {
  const message = '您尚未开通服务，请联系管理员开通后再使用。';
  try {
    if (isGroupChat) {
      const targetChatId = chatId || toUserName;
      await sendGroupMessage(targetChatId, message, [userId]);
    } else {
      await sendTextMessage(userId, message);
    }
    console.log('[WeChat] Unauthorized user message sent');
  } catch (err) {
    console.error('[WeChat] Failed to send unauthorized message:', err);
  }
}

router.get('/callback', (req, res) => {
  try {
    const { msg_signature, timestamp, nonce, echostr } = req.query;
    console.log('[WeChat] GET callback:', { msg_signature, timestamp, nonce, echostr: echostr?.slice(0, 50) });
    
    const result = verifyURL(msg_signature, timestamp, nonce, echostr);
    
    if (result) {
      console.log('[WeChat] URL verification success');
      res.send(result);
    } else {
      console.error('[WeChat] URL verification failed');
      res.status(403).send('Verification failed');
    }
  } catch (error) {
    console.error('[WeChat] GET callback error:', error);
    res.status(500).send('Error');
  }
});

router.post('/callback', express.raw({ type: '*/*', limit: '10mb' }), async (req, res) => {
  res.send('success');
  
  processMessageAsync(req).catch(err => {
    console.error('[WeChat] Async message processing error:', err);
  });
});

async function processMessageAsync(req) {
  try {
    const { msg_signature, timestamp, nonce } = req.query;
    const rawContent = req.body.toString('utf-8');
    
    console.log('[WeChat] POST callback:', { 
      msg_signature, 
      timestamp, 
      nonce,
      contentLength: rawContent.length,
      contentPreview: rawContent.slice(0, 500),
      contentType: req.headers['content-type'],
    });
    
    const decryptedResult = await decryptMessage(msg_signature, timestamp, nonce, rawContent);
    
    if (!decryptedResult) {
      console.warn('[WeChat] Failed to decrypt message');
      return;
    }
    
    const decryptedContent = typeof decryptedResult === 'string' 
      ? decryptedResult 
      : decryptedResult.message;
    
    console.log('[WeChat] Decrypted content:', decryptedContent);
    
    if (!decryptedContent || !decryptedContent.startsWith('<xml')) {
      console.warn('[WeChat] Decrypted content is not XML');
      return;
    }
    
    let parsed;
    try {
      parsed = await parseStringPromise(decryptedContent, { explicitArray: false });
    } catch (e) {
      console.error('[WeChat] XML parse error:', e.message);
      return;
    }
    
    const msgType = parsed.xml?.MsgType;
    const userId = parsed.xml?.FromUserName;
    const content = parsed.xml?.Content;
    const toUserName = parsed.xml?.ToUserName;
    const chatId = parsed.xml?.ChatId;
    const mentionedList = parsed.xml?.MentionedList;
    const mediaId = parsed.xml?.MediaId;
    
    console.log(`[WeChat] Message parsed: msgType=${msgType}, userId=${userId}, content=${content?.slice(0, 100)}, toUserName=${toUserName}, chatId=${chatId}, mediaId=${mediaId}`);
    
    if (msgType === 'text' && userId && content) {
      console.log(`[WeChat] Processing message from ${userId}: ${content}`);
      
      const isGroupChat = toUserName?.startsWith('@') || chatId;
      const isMentioned = mentionedList || content.includes('@');
      
      if (isGroupChat && !isMentioned) {
        console.log('[WeChat] Group message without @, ignoring');
        return;
      }
      
      const authResult = checkAuthorization(userId);
      if (!authResult.authorized) {
        console.log(`[WeChat] User ${userId} not authorized: ${authResult.reason}`);
        await handleUnauthorized(userId, toUserName, isGroupChat, chatId);
        return;
      }
      console.log(`[WeChat] User ${userId} authorized, corpAccount=${authResult.corpAccount}`);
      
      const messageId = uuidv4();
      const createdAt = new Date().toISOString();
      
      try {
        const userInfo = await getUserInfo(userId);
        if (userInfo) {
          await createOrUpdateWechatUser({
            userId: userId,
            name: userInfo.name || null,
            avatarUrl: userInfo.avatar || null,
            department: userInfo.department ? userInfo.department.join(',') : null,
            position: userInfo.position || null,
            mobile: userInfo.mobile || null,
            email: userInfo.email || null,
            status: userInfo.status || 1,
          });
          console.log(`[WeChat] User info saved: ${userInfo.name}`);
        }
      } catch (userErr) {
        console.warn('[WeChat] Failed to get user info:', userErr.message);
      }
      
      await createWechatMessage({
        id: messageId,
        userId: userId,
        msgType: msgType,
        content: content,
        fromUser: userId,
        toUser: toUserName,
        chatId: chatId || null,
        messageId: parsed.xml?.MsgId || null,
        isGroup: isGroupChat,
        mentionedList: Array.isArray(mentionedList) ? mentionedList : [],
        createdAt: createdAt,
      });
      console.log('[WeChat] Message logged to database');
      
      const aiResponse = await streamChat([{ role: 'user', content }]);
      console.log('[WeChat] AI response:', aiResponse);
      
      await updateWechatMessageAgentResponse(messageId, aiResponse);
      console.log('[WeChat] AI response logged to database');
      
      if (isGroupChat) {
        const targetChatId = chatId || toUserName;
        const replyResult = await sendGroupMessage(targetChatId, aiResponse, [userId]);
        console.log('[WeChat] Group reply sent:', replyResult);
      } else {
        const replyResult = await sendTextMessage(userId, aiResponse);
        console.log('[WeChat] Reply sent:', replyResult);
      }
    } else if (msgType === 'image' && userId && mediaId) {
      console.log(`[WeChat] Processing image message from ${userId}, mediaId=${mediaId}`);
      
      const isGroupChat = toUserName?.startsWith('@') || chatId;
      const isMentioned = mentionedList || content?.includes('@');
      
      if (isGroupChat && !isMentioned) {
        console.log('[WeChat] Group image message without @, ignoring');
        return;
      }
      
      const authResult = checkAuthorization(userId);
      if (!authResult.authorized) {
        console.log(`[WeChat] User ${userId} not authorized: ${authResult.reason}`);
        await handleUnauthorized(userId, toUserName, isGroupChat, chatId);
        return;
      }
      
      const messageId = uuidv4();
      const createdAt = new Date().toISOString();
      
      try {
        const userInfo = await getUserInfo(userId);
        if (userInfo) {
          await createOrUpdateWechatUser({
            userId: userId,
            name: userInfo.name || null,
            avatarUrl: userInfo.avatar || null,
            department: userInfo.department ? userInfo.department.join(',') : null,
            position: userInfo.position || null,
            mobile: userInfo.mobile || null,
            email: userInfo.email || null,
            status: userInfo.status || 1,
          });
          console.log(`[WeChat] User info saved: ${userInfo.name}`);
        }
      } catch (userErr) {
        console.warn('[WeChat] Failed to get user info:', userErr.message);
      }
      
      let ocrText = '';
      let fileRecord = null;
      try {
        const imageResult = await downloadAndProcessImage(mediaId);
        ocrText = imageResult.ocrText;
        console.log(`[WeChat] OCR result: ${ocrText.slice(0, 200)}`);
        
        const fileInfo = {
          id: uuidv4(),
          originalName: imageResult.originalName,
          fileName: imageResult.fileName,
          mimeType: imageResult.contentType,
          size: imageResult.size,
          path: imageResult.filePath,
          relativePath: `${API_PREFIX}/uploads/${imageResult.subDir}/${imageResult.fileName}`,
          extractedContent: ocrText,
          processed: true,
          uploadedAt: createdAt,
        };
        fileRecord = createFile(fileInfo);
        console.log(`[WeChat] File saved to database: ${fileRecord.id}`);
      } catch (ocrErr) {
        console.error('[WeChat] OCR processing failed:', ocrErr.message);
        ocrText = `[OCR处理失败: ${ocrErr.message}]`;
      }
      
      await createWechatMessage({
        id: messageId,
        userId: userId,
        msgType: msgType,
        content: ocrText || '[图片消息]',
        fromUser: userId,
        toUser: toUserName,
        chatId: chatId || null,
        messageId: parsed.xml?.MsgId || null,
        isGroup: isGroupChat,
        mentionedList: Array.isArray(mentionedList) ? mentionedList : [],
        createdAt: createdAt,
      });
      console.log('[WeChat] Image message logged to database');
      
      const aiResponse = await streamChat([{ role: 'user', content: `图片OCR识别结果如下：\n${ocrText}\n\n请根据图片内容进行回答。` }]);
      console.log('[WeChat] AI response:', aiResponse);
      
      await updateWechatMessageAgentResponse(messageId, aiResponse);
      console.log('[WeChat] AI response logged to database');
      
      if (isGroupChat) {
        const targetChatId = chatId || toUserName;
        const replyResult = await sendGroupMessage(targetChatId, aiResponse, [userId]);
        console.log('[WeChat] Group reply sent:', replyResult);
      } else {
        const replyResult = await sendTextMessage(userId, aiResponse);
        console.log('[WeChat] Reply sent:', replyResult);
      }
    } else if (msgType === 'file' && userId && mediaId) {
      console.log(`[WeChat] Processing file message from ${userId}, mediaId=${mediaId}`);
      
      const isGroupChat = toUserName?.startsWith('@') || chatId;
      const isMentioned = mentionedList || content?.includes('@');
      
      if (isGroupChat && !isMentioned) {
        console.log('[WeChat] Group file message without @, ignoring');
        return;
      }
      
      const authResult = checkAuthorization(userId);
      if (!authResult.authorized) {
        console.log(`[WeChat] User ${userId} not authorized: ${authResult.reason}`);
        await handleUnauthorized(userId, toUserName, isGroupChat, chatId);
        return;
      }
      
      const messageId = uuidv4();
      const createdAt = new Date().toISOString();
      
      try {
        const userInfo = await getUserInfo(userId);
        if (userInfo) {
          await createOrUpdateWechatUser({
            userId: userId,
            name: userInfo.name || null,
            avatarUrl: userInfo.avatar || null,
            department: userInfo.department ? userInfo.department.join(',') : null,
            position: userInfo.position || null,
            mobile: userInfo.mobile || null,
            email: userInfo.email || null,
            status: userInfo.status || 1,
          });
          console.log(`[WeChat] User info saved: ${userInfo.name}`);
        }
      } catch (userErr) {
        console.warn('[WeChat] Failed to get user info:', userErr.message);
      }
      
      let extractedContent = '';
      let fileRecord = null;
      try {
        const fileResult = await downloadMediaFile(mediaId, parsed.xml?.FileName);
        console.log(`[WeChat] File downloaded: ${fileResult.fileName}, size=${fileResult.size}`);
        
        try {
          extractedContent = await extractDocumentText(fileResult.filePath, fileResult.contentType);
          console.log(`[WeChat] File content extracted: ${extractedContent.slice(0, 200)}`);
        } catch (extractErr) {
          console.warn('[WeChat] Content extraction failed:', extractErr.message);
          extractedContent = `[Content extraction not available for this file type]`;
        }
        
        const fileInfo = {
          id: uuidv4(),
          originalName: fileResult.originalName,
          fileName: fileResult.fileName,
          mimeType: fileResult.contentType,
          size: fileResult.size,
          path: fileResult.filePath,
          relativePath: `${API_PREFIX}/uploads/${fileResult.subDir}/${fileResult.fileName}`,
          extractedContent: extractedContent,
          processed: true,
          uploadedAt: createdAt,
        };
        fileRecord = createFile(fileInfo);
        console.log(`[WeChat] File saved to database: ${fileRecord.id}`);
      } catch (fileErr) {
        console.error('[WeChat] File download failed:', fileErr.message);
        extractedContent = `[文件下载失败: ${fileErr.message}]`;
      }
      
      await createWechatMessage({
        id: messageId,
        userId: userId,
        msgType: msgType,
        content: extractedContent || '[文件消息]',
        fromUser: userId,
        toUser: toUserName,
        chatId: chatId || null,
        messageId: parsed.xml?.MsgId || null,
        isGroup: isGroupChat,
        mentionedList: Array.isArray(mentionedList) ? mentionedList : [],
        createdAt: createdAt,
      });
      console.log('[WeChat] File message logged to database');
      
      const aiResponse = await streamChat([{ role: 'user', content: `文件内容如下：\n${extractedContent}\n\n请根据文件内容进行回答。` }]);
      console.log('[WeChat] AI response:', aiResponse);
      
      await updateWechatMessageAgentResponse(messageId, aiResponse);
      console.log('[WeChat] AI response logged to database');
      
      if (isGroupChat) {
        const targetChatId = chatId || toUserName;
        const replyResult = await sendGroupMessage(targetChatId, aiResponse, [userId]);
        console.log('[WeChat] Group reply sent:', replyResult);
      } else {
        const replyResult = await sendTextMessage(userId, aiResponse);
        console.log('[WeChat] Reply sent:', replyResult);
      }
    } else if (msgType === 'event') {
      const eventType = parsed.xml?.Event;
      console.log('[WeChat] Received event:', eventType);
      
      if (eventType === 'kf_msg_or_event') {
        const token = parsed.xml?.Token;
        const openKfId = parsed.xml?.OpenKfId;
        console.log(`[WeChat] kf_msg_or_event: token=${token?.slice(0, 20)}..., openKfId=${openKfId}`);
        
        if (token && openKfId) {
          await processKFMessageSync(token, openKfId);
        }
      }
    }
  } catch (error) {
    console.error('[WeChat] POST callback processing error:', error);
  }
}

router.post('/send', async (req, res) => {
  try {
    const { toUser, content } = req.body;
    
    if (!toUser || !content) {
      return res.status(400).json({ error: 'toUser and content are required' });
    }
    
    const result = await sendTextMessage(toUser, content);
    res.json({ success: true, result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/kf/callback', (req, res) => {
  try {
    const { msg_signature, timestamp, nonce, echostr } = req.query;
    console.log('[WeChat KF] GET callback:', { msg_signature, timestamp, nonce, echostr: echostr?.slice(0, 50) });
    
    const result = verifyURL(msg_signature, timestamp, nonce, echostr);
    
    if (result) {
      console.log('[WeChat KF] URL verification success');
      res.send(result);
    } else {
      console.error('[WeChat KF] URL verification failed');
      res.status(403).send('Verification failed');
    }
  } catch (error) {
    console.error('[WeChat KF] GET callback error:', error);
    res.status(500).send('Error');
  }
});

router.post('/kf/callback', express.raw({ type: '*/*', limit: '10mb' }), async (req, res) => {
  res.send('success');
  
  processKFMessageAsync(req).catch(err => {
    console.error('[WeChat KF] Async message processing error:', err);
  });
});

async function processKFMessageAsync(req) {
  try {
    const { msg_signature, timestamp, nonce } = req.query;
    const rawContent = req.body.toString('utf-8');
    
    console.log('[WeChat KF] POST callback:', { 
      msg_signature, 
      timestamp, 
      nonce,
      contentLength: rawContent.length,
      contentPreview: rawContent.slice(0, 500),
    });
    
    const decryptedResult = await decryptMessage(msg_signature, timestamp, nonce, rawContent);
    
    if (!decryptedResult) {
      console.warn('[WeChat KF] Failed to decrypt message');
      return;
    }
    
    const decryptedContent = typeof decryptedResult === 'string' 
      ? decryptedResult 
      : decryptedResult.message;
    
    console.log('[WeChat KF] Decrypted content:', decryptedContent);
    
    if (!decryptedContent || !decryptedContent.startsWith('<xml')) {
      console.warn('[WeChat KF] Decrypted content is not XML');
      return;
    }
    
    let parsed;
    try {
      parsed = await parseStringPromise(decryptedContent, { explicitArray: false });
    } catch (e) {
      console.error('[WeChat KF] XML parse error:', e.message);
      return;
    }
    
    const msgType = parsed.xml?.MsgType;
    const eventType = parsed.xml?.Event;
    
    console.log(`[WeChat KF] Event parsed: msgType=${msgType}, event=${eventType}`);
    
    if (msgType === 'event' && eventType === 'kf_msg_or_event') {
      const token = parsed.xml?.Token;
      const openKfId = parsed.xml?.OpenKfId;
      
      console.log(`[WeChat KF] kf_msg_or_event: token=${token?.slice(0, 20)}..., openKfId=${openKfId}`);
      
      if (token && openKfId) {
        await processKFMessageSync(token, openKfId);
      }
    }
  } catch (error) {
    console.error('[WeChat KF] POST callback processing error:', error);
  }
}

async function processKFMessageSync(token, openKfId) {
  try {
    console.log(`[WeChat KF] Syncing messages for ${openKfId}`);
    
    const result = await syncKFMessage(token, openKfId);
    console.log('[WeChat KF] Sync result:', JSON.stringify(result).slice(0, 500));
    
    if (!result.msg_list || result.msg_list.length === 0) {
      console.log('[WeChat KF] No messages to process');
      return;
    }
    
    const textMessages = result.msg_list.filter(
      msg => msg.msgtype === 'text' && msg.text?.content && msg.external_userid
    );
    
    const imageMessages = result.msg_list.filter(
      msg => msg.msgtype === 'image' && msg.image?.media_id && msg.external_userid
    );
    
    const fileMessages = result.msg_list.filter(
      msg => msg.msgtype === 'file' && msg.file?.media_id && msg.external_userid
    );
    
    let latestMessage = null;
    let content = '';
    let msgType = 'text';
    let mediaId = null;
    let fileName = '';
    
    if (fileMessages.length > 0) {
      latestMessage = fileMessages[fileMessages.length - 1];
      msgType = 'file';
      mediaId = latestMessage.file.media_id;
      fileName = latestMessage.file.name || '';
      content = '[文件消息]';
      console.log(`[WeChat KF] Processing latest file message from ${latestMessage.external_userid}, mediaId=${mediaId}, fileName=${fileName}`);
    } else if (imageMessages.length > 0) {
      latestMessage = imageMessages[imageMessages.length - 1];
      msgType = 'image';
      mediaId = latestMessage.image.media_id;
      content = '[图片消息]';
      console.log(`[WeChat KF] Processing latest image message from ${latestMessage.external_userid}, mediaId=${mediaId}`);
    } else if (textMessages.length > 0) {
      latestMessage = textMessages[textMessages.length - 1];
      content = latestMessage.text.content;
      console.log(`[WeChat KF] Processing latest text message from ${latestMessage.external_userid}: ${content}`);
    } else {
      console.log('[WeChat KF] No user messages');
      return;
    }
    
    const externalUserId = latestMessage.external_userid;
    const msgId = latestMessage.msgid;
    
    const authResult = checkAuthorization(externalUserId);
    if (!authResult.authorized) {
      console.log(`[WeChat KF] User ${externalUserId} not authorized: ${authResult.reason}`);
      try {
        const { miniApp } = config;
        if (miniApp.useMiniprogramCard && miniApp.appId && miniApp.kfId) {
          const fs = await import('fs');
          const path = await import('path');
          const { fileURLToPath } = await import('url');
          const dirname = path.dirname(fileURLToPath(import.meta.url));
          const thumbPath = path.resolve(dirname, '../../public/images/logo.png');
          if (fs.existsSync(thumbPath)) {
            await sendKFMiniprogramMessage(openKfId, externalUserId, '服务授权', '/pages/auth/index', miniApp.appId, thumbPath);
            console.log('[WeChat KF] Unauthorized user miniprogram card sent');
          } else {
            console.warn('[WeChat KF] Thumbnail not found, falling back to link message');
            await sendKFLinkMessage(openKfId, externalUserId, '服务授权', '请点击链接完成授权后使用智能客服', 'https://www.razzze.wang', 'https://www.razzze.wang/logo.png');
          }
        } else {
          await sendKFLinkMessage(openKfId, externalUserId, '服务授权', '请点击链接完成授权后使用智能客服', 'https://www.razzze.wang', 'https://www.razzze.wang/logo.png');
          console.log('[WeChat KF] Unauthorized user link message sent');
        }
      } catch (err) {
        console.error('[WeChat KF] Failed to send unauthorized message:', err);
        await sendKFTextMessage(openKfId, externalUserId, '您尚未开通服务，请联系管理员开通后再使用。');
      }
      return;
    }
    console.log(`[WeChat KF] User ${externalUserId} authorized, corpAccount=${authResult.corpAccount}`);
    
    const messageId = uuidv4();
    const createdAt = new Date().toISOString();
    
    try {
      await createOrUpdateWechatUser({
        userId: externalUserId,
        name: null,
        avatarUrl: null,
        department: null,
        position: null,
        mobile: null,
        email: null,
        kfId: openKfId,
        status: 1,
      });
      console.log(`[WeChat KF] User record created/updated: ${externalUserId}`);
    } catch (userErr) {
      console.warn('[WeChat KF] Failed to create/update user:', userErr.message);
    }
    
    let extractedContent = content;
    let fileRecord = null;
    
    if (msgType === 'image' && mediaId) {
      try {
        const imageResult = await downloadAndProcessImage(mediaId);
        extractedContent = imageResult.ocrText;
        console.log(`[WeChat KF] OCR result: ${extractedContent.slice(0, 200)}`);
        
        const fileInfo = {
          id: uuidv4(),
          originalName: imageResult.originalName,
          fileName: imageResult.fileName,
          mimeType: imageResult.contentType,
          size: imageResult.size,
          path: imageResult.filePath,
          relativePath: `${API_PREFIX}/uploads/${imageResult.subDir}/${imageResult.fileName}`,
          extractedContent: extractedContent,
          processed: true,
          uploadedAt: createdAt,
        };
        fileRecord = createFile(fileInfo);
        console.log(`[WeChat KF] Image saved to database: ${fileRecord.id}`);
      } catch (ocrErr) {
        console.error('[WeChat KF] OCR processing failed:', ocrErr.message);
        extractedContent = `[OCR处理失败: ${ocrErr.message}]`;
      }
    } else if (msgType === 'file' && mediaId) {
      try {
        const fileResult = await downloadMediaFile(mediaId, fileName);
        console.log(`[WeChat KF] File downloaded: ${fileResult.fileName}, size=${fileResult.size}`);
        
        try {
          extractedContent = await extractDocumentText(fileResult.filePath, fileResult.contentType);
          console.log(`[WeChat KF] File content extracted: ${extractedContent.slice(0, 200)}`);
        } catch (extractErr) {
          console.warn('[WeChat KF] Content extraction failed:', extractErr.message);
          extractedContent = `[Content extraction not available for this file type]`;
        }
        
        const fileInfo = {
          id: uuidv4(),
          originalName: fileResult.originalName,
          fileName: fileResult.fileName,
          mimeType: fileResult.contentType,
          size: fileResult.size,
          path: fileResult.filePath,
          relativePath: `${API_PREFIX}/uploads/${fileResult.subDir}/${fileResult.fileName}`,
          extractedContent: extractedContent,
          processed: true,
          uploadedAt: createdAt,
        };
        fileRecord = createFile(fileInfo);
        console.log(`[WeChat KF] File saved to database: ${fileRecord.id}`);
      } catch (fileErr) {
        console.error('[WeChat KF] File download failed:', fileErr.message);
        extractedContent = `[文件下载失败: ${fileErr.message}]`;
      }
    }
    
    await createWechatMessage({
      id: messageId,
      userId: externalUserId,
      msgType: msgType,
      content: extractedContent,
      fromUser: externalUserId,
      toUser: openKfId,
      chatId: null,
      messageId: msgId || null,
      isGroup: false,
      mentionedList: [],
      createdAt: createdAt,
    });
    console.log('[WeChat KF] Message logged to database');
    
    let chatContent = content;
    if (msgType === 'image') {
      chatContent = `图片OCR识别结果如下：\n${extractedContent}\n\n请根据图片内容进行回答。`;
    } else if (msgType === 'file') {
      chatContent = `文件内容如下：\n${extractedContent}\n\n请根据文件内容进行回答。`;
    }
    
    const aiResponse = await streamChat([{ role: 'user', content: chatContent }]);
    console.log('[WeChat KF] AI response:', aiResponse);
    
    await updateWechatMessageAgentResponse(messageId, aiResponse);
    console.log('[WeChat KF] AI response logged to database');
    
    const replyResult = await sendKFTextMessage(openKfId, externalUserId, aiResponse);
    console.log('[WeChat KF] Reply sent:', replyResult);
  } catch (error) {
    console.error('[WeChat KF] Message sync error:', error);
  }
}

export { router as wechatRouter };
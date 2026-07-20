import { config } from '../config.js';
import crypto from 'crypto';
import fs from 'fs';
import WXBizMsgCrypt from 'wechat-crypto';
import { parseStringPromise } from 'xml2js';

const { wechat } = config;

const cryptoInstance = wechat.token && wechat.encodingAESKey && wechat.corpId
  ? new WXBizMsgCrypt(wechat.token, wechat.encodingAESKey, wechat.corpId)
  : null;

let accessToken = null;
let tokenExpireTime = 0;

async function fetchWithRetry(url, options = {}, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const response = await fetch(url, options);
      if (!response.ok) {
        const errText = await response.text().catch(() => response.statusText);
        throw new Error(`HTTP ${response.status}: ${errText}`);
      }
      return response.json();
    } catch (error) {
      if (i === retries - 1) throw error;
      await new Promise(r => setTimeout(r, 1000 * Math.pow(2, i)));
    }
  }
}

export async function getAccessToken(secret = wechat.secret) {
  const now = Date.now();
  if (accessToken && now < tokenExpireTime) {
    return accessToken;
  }

  const url = `${wechat.apiBase}/cgi-bin/gettoken?corpid=${encodeURIComponent(wechat.corpId)}&corpsecret=${encodeURIComponent(secret)}`;
  const result = await fetchWithRetry(url);

  if (result.errcode !== 0) {
    throw new Error(`Get access token failed: ${result.errmsg || 'Unknown error'}`);
  }

  accessToken = result.access_token;
  tokenExpireTime = now + (result.expires_in - 300) * 1000;
  return accessToken;
}

export async function sendTextMessage(toUser, content) {
  const token = await getAccessToken();
  const url = `${wechat.apiBase}/cgi-bin/message/send?access_token=${token}`;

  const payload = {
    touser: toUser,
    msgtype: 'text',
    agentid: wechat.agentId,
    text: {
      content: content,
    },
    safe: 0,
  };

  const result = await fetchWithRetry(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (result.errcode !== 0) {
    throw new Error(`Send message failed: ${result.errmsg || 'Unknown error'}`);
  }

  return result;
}

export async function sendImageMessage(toUser, mediaId) {
  const token = await getAccessToken();
  const url = `${wechat.apiBase}/cgi-bin/message/send?access_token=${token}`;

  const payload = {
    touser: toUser,
    msgtype: 'image',
    agentid: wechat.agentId,
    image: {
      media_id: mediaId,
    },
    safe: 0,
  };

  const result = await fetchWithRetry(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (result.errcode !== 0) {
    throw new Error(`Send image failed: ${result.errmsg || 'Unknown error'}`);
  }

  return result;
}

export async function uploadTempFile(filePath, fileName) {
  const token = await getAccessToken();
  const url = `${wechat.apiBase}/cgi-bin/media/upload?access_token=${token}&type=file`;

  const formData = new FormData();
  const file = new File([await fs.promises.readFile(filePath)], fileName);
  formData.append('media', file);

  const result = await fetchWithRetry(url, {
    method: 'POST',
    body: formData,
  });

  if (result.errcode !== 0) {
    throw new Error(`Upload file failed: ${result.errmsg || 'Unknown error'}`);
  }

  return result.media_id;
}

export async function sendFileMessage(toUser, mediaId) {
  const token = await getAccessToken();
  const url = `${wechat.apiBase}/cgi-bin/message/send?access_token=${token}`;

  const payload = {
    touser: toUser,
    msgtype: 'file',
    agentid: wechat.agentId,
    file: {
      media_id: mediaId,
    },
    safe: 0,
  };

  const result = await fetchWithRetry(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (result.errcode !== 0) {
    throw new Error(`Send file failed: ${result.errmsg || 'Unknown error'}`);
  }

  return result;
}

export async function sendGroupMessage(chatId, content, mentionedList = []) {
  const token = await getAccessToken();
  const url = `${wechat.apiBase}/cgi-bin/appchat/send?access_token=${token}`;

  const payload = {
    chatid: chatId,
    msgtype: 'text',
    text: {
      content: content,
      mentioned_list: mentionedList,
    },
  };

  const result = await fetchWithRetry(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (result.errcode !== 0) {
    throw new Error(`Send group message failed: ${result.errmsg || 'Unknown error'}`);
  }

  return result;
}

export async function downloadMedia(mediaId) {
  const token = await getAccessToken();
  const url = `${wechat.apiBase}/cgi-bin/media/get?access_token=${token}&media_id=${mediaId}`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Download media failed: ${response.statusText}`);
  }

  return response;
}

export async function getUserInfo(userId) {
  const token = await getAccessToken();
  const url = `${wechat.apiBase}/cgi-bin/user/get?access_token=${token}&userid=${encodeURIComponent(userId)}`;

  const result = await fetchWithRetry(url);

  if (result.errcode !== 0) {
    throw new Error(`Get user info failed: ${result.errmsg || 'Unknown error'}`);
  }

  return result;
}

export async function downloadMediaFile(mediaId, fileName = '') {
  const token = await getAccessToken();
  const url = `${wechat.apiBase}/cgi-bin/media/get?access_token=${token}&media_id=${mediaId}`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Download media failed: ${response.statusText}`);
  }

  const contentType = response.headers.get('content-type') || 'application/octet-stream';
  const buffer = Buffer.from(await response.arrayBuffer());
  
  const fs = await import('fs');
  const path = await import('path');
  
  let ext = path.extname(fileName);
  if (!ext) {
    ext = contentType.includes('png') ? '.png' : 
           contentType.includes('gif') ? '.gif' : 
           contentType.includes('webp') ? '.webp' : 
           contentType.includes('pdf') ? '.pdf' : 
           contentType.includes('excel') || contentType.includes('spreadsheet') ? '.xlsx' :
           contentType.includes('word') ? '.docx' : 
           contentType.includes('powerpoint') ? '.pptx' :
           contentType.includes('image') ? '.jpg' : '.bin';
  }
  
  let subDir = 'files';
  if (contentType.startsWith('image/')) subDir = 'images';
  else if (contentType === 'application/pdf') subDir = 'docs';
  
  const uploadDir = path.resolve(new URL(`../uploads/${subDir}`, import.meta.url).pathname);
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
  
  const storedFileName = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}${ext}`;
  const filePath = path.join(uploadDir, storedFileName);
  
  fs.writeFileSync(filePath, buffer);
  
  return {
    filePath,
    fileName: storedFileName,
    originalName: fileName || storedFileName,
    contentType,
    size: buffer.length,
    subDir,
  };
}

export async function downloadAndProcessImage(mediaId) {
  const result = await downloadMediaFile(mediaId);
  
  if (!result.contentType.startsWith('image/')) {
    return {
      ...result,
      ocrText: '[Not an image]',
    };
  }
  
  const { extractTextFromImage } = await import('./fileProcessor.js');
  const ocrText = await extractTextFromImage(result.filePath);
  
  return {
    ...result,
    ocrText,
  };
}

function checkSignature(token, timestamp, nonce, encryptedStr, msgSignature) {
  const arr = [token, timestamp, nonce, encryptedStr].sort();
  const str = arr.join('');
  const sha1 = crypto.createHash('sha1');
  const calculatedSignature = sha1.update(str).digest('hex');
  return calculatedSignature === msgSignature;
}

export function verifyURL(msgSignature, timestamp, nonce, echostr) {
  if (!cryptoInstance) {
    console.error('[WeChat] Crypto not initialized - missing config');
    return null;
  }

  try {
    const { token } = wechat;
    
    if (!checkSignature(token, timestamp, nonce, echostr, msgSignature)) {
      console.error('[WeChat] Signature verification failed');
      return null;
    }
    
    const result = cryptoInstance.decrypt(echostr);
    console.log('[WeChat] URL verification result:', result);
    
    const plainEchostr = typeof result === 'string' ? result : result.message;
    return plainEchostr;
  } catch (error) {
    console.error('[WeChat] URL verification error:', error.message, error);
    return null;
  }
}

export async function decryptMessage(msgSignature, timestamp, nonce, postData) {
  if (!cryptoInstance) {
    console.error('[WeChat] Crypto not initialized - missing config');
    return null;
  }

  try {
    const { token } = wechat;
    
    console.log('[WeChat] decryptMessage input:', {
      postDataLength: postData.length,
      startsWithXml: postData.startsWith('<xml'),
    });
    
    if (!postData.startsWith('<xml')) {
      console.warn('[WeChat] Message does not start with <xml>');
      return null;
    }
    
    let parsed;
    try {
      parsed = await parseStringPromise(postData, { explicitArray: false });
    } catch (e) {
      console.error('[WeChat] XML parse error:', e.message);
      return null;
    }
    
    console.log('[WeChat] XML parsed keys:', parsed.xml ? Object.keys(parsed.xml) : 'no xml');
    
    const encryptedStr = parsed.xml?.Encrypt;
    
    if (!encryptedStr) {
      console.warn('[WeChat] No Encrypt field found in XML');
      return postData;
    }
    
    console.log('[WeChat] Found Encrypt field, length:', encryptedStr.length);
    
    if (!checkSignature(token, timestamp, nonce, encryptedStr, msgSignature)) {
      console.error('[WeChat] Message signature verification failed');
      return null;
    }
    
    const result = cryptoInstance.decrypt(encryptedStr);
    console.log('[WeChat] Decrypt result:', result);
    return result;
  } catch (error) {
    console.error('[WeChat] Message decryption error:', error.message, error);
    return null;
  }
}

export async function syncKFMessage(token, openKfId, cursor = '') {
  const accessToken = await getAccessToken();
  const url = `${wechat.apiBase}/cgi-bin/kf/sync_msg?access_token=${accessToken}`;

  const payload = {
    token,
    open_kfid: openKfId,
    cursor: cursor || '',
    limit: 100,
  };

  const result = await fetchWithRetry(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (result.errcode !== 0) {
    throw new Error(`Sync KF message failed: ${result.errmsg || 'Unknown error'}`);
  }

  return result;
}

export async function sendKFTextMessage(openKfId, externalUserId, content) {
  const accessToken = await getAccessToken();
  const url = `${wechat.apiBase}/cgi-bin/kf/send_msg?access_token=${accessToken}`;

  const payload = {
    open_kfid: openKfId,
    msgtype: 'text',
    text: {
      content: content,
    },
    touser: externalUserId,
  };

  const result = await fetchWithRetry(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (result.errcode !== 0) {
    throw new Error(`Send KF message failed: ${result.errmsg || 'Unknown error'}`);
  }

  return result;
}

export async function uploadMediaFile(filePath, type = 'image') {
  const fs = await import('fs');
  const http = await import('http');
  const https = await import('https');
  const path = await import('path');
  
  const accessToken = await getAccessToken();
  const url = `${wechat.apiBase}/cgi-bin/media/upload?access_token=${accessToken}&type=${type}`;
  const urlObj = new URL(url);
  
  return new Promise((resolve, reject) => {
    fs.readFile(filePath, (err, fileData) => {
      if (err) {
        reject(new Error(`Read file failed: ${err.message}`));
        return;
      }
      
      const fileName = path.basename(filePath);
      const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
      
      const body = Buffer.concat([
        Buffer.from(`--${boundary}\r\n`),
        Buffer.from(`Content-Disposition: form-data; name="media"; filename="${fileName}"\r\n`),
        Buffer.from('Content-Type: image/png\r\n\r\n'),
        fileData,
        Buffer.from(`\r\n--${boundary}--\r\n`)
      ]);
      
      const options = {
        hostname: urlObj.hostname,
        port: urlObj.port || 443,
        path: urlObj.pathname + urlObj.search,
        method: 'POST',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Content-Length': body.length
        }
      };
      
      const req = https.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          try {
            const result = JSON.parse(data);
            if (result.errcode !== 0) {
              reject(new Error(`Upload media failed: ${result.errmsg || 'Unknown error'}`));
            } else {
              resolve(result);
            }
          } catch (parseErr) {
            reject(new Error(`Parse upload response failed: ${parseErr.message}`));
          }
        });
      });
      
      req.on('error', (err) => {
        reject(new Error(`Upload media request failed: ${err.message}`));
      });
      
      req.write(body);
      req.end();
    });
  });
}

export async function sendKFLinkMessage(openKfId, externalUserId, title, desc, url, thumbUrl) {
  const accessToken = await getAccessToken();
  
  const sendUrl = `${wechat.apiBase}/cgi-bin/kf/send_msg?access_token=${accessToken}`;

  const payload = {
    open_kfid: openKfId,
    msgtype: 'link',
    link: {
      title: title,
      desc: desc,
      url: url,
      thumb_media_id: wechat.thumbMediaId,
    },
    touser: externalUserId,
  };

  const result = await fetchWithRetry(sendUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (result.errcode !== 0) {
    throw new Error(`Send KF link message failed: ${result.errmsg || 'Unknown error'}`);
  }

  return result;
}

export async function sendKFMiniprogramMessage(openKfId, externalUserId, title, pagepath, appid, thumbFilePath = null) {
  let thumbMediaId = '';
  
  if (thumbFilePath) {
    try {
      const uploadResult = await uploadMediaFile(thumbFilePath, 'image');
      thumbMediaId = uploadResult.media_id;
      console.log('[WeChat] Thumbnail uploaded, media_id:', thumbMediaId);
    } catch (err) {
      console.error('[WeChat] Failed to upload thumbnail, will send without cover:', err);
    }
  }
  
  const accessToken = await getAccessToken();
  const url = `${wechat.apiBase}/cgi-bin/kf/send_msg?access_token=${accessToken}`;

  const payload = {
    open_kfid: openKfId,
    msgtype: 'miniprogram',
    miniprogram: {
      title: title,
      pagepath: pagepath,
      appid: appid,
      thumb_media_id: thumbMediaId,
    },
    touser: externalUserId,
  };

  const result = await fetchWithRetry(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (result.errcode !== 0) {
    throw new Error(`Send KF miniprogram message failed: ${result.errmsg || 'Unknown error'}`);
  }

  return result;
}

export function encryptMessage(message, nonce, timestamp) {
  if (!cryptoInstance) {
    console.error('[WeChat] Crypto not initialized - missing config');
    return null;
  }

  try {
    const result = cryptoInstance.encrypt(message, nonce, timestamp);
    return result;
  } catch (error) {
    console.error('[WeChat] Message encryption error:', error);
    return null;
  }
}
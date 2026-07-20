import { checkAuthorization } from '../services/database.js';
import { config } from '../config.js';

export function wechatAuthMiddleware(req, res, next) {
  next();
}

export async function checkWechatAuthorization(externalUserId) {
  const result = checkAuthorization(externalUserId);
  return result;
}

export async function getWechatSession(code) {
  const { appId, secret } = config.miniApp;
  const url = `https://api.weixin.qq.com/sns/jscode2session?appid=${appId}&secret=${secret}&js_code=${code}&grant_type=authorization_code`;
  
  try {
    const response = await fetch(url);
    const data = await response.json();
    
    if (data.errcode && data.errcode !== 0) {
      console.error('[Auth] WeChat jscode2session error:', data);
      return {
        success: false,
        error: data.errmsg || '获取微信session失败',
      };
    }
    
    return {
      success: true,
      openid: data.openid,
      unionId: data.unionid || '',
      sessionKey: data.session_key,
    };
  } catch (error) {
    console.error('[Auth] WeChat API request error:', error);
    return {
      success: false,
      error: '网络请求失败',
    };
  }
}

export function authRouter(router) {
  router.post('/login', async (req, res) => {
    try {
      const { code } = req.body;
      if (!code) {
        return res.status(400).json({ error: 'code is required' });
      }
      
      const { appId, secret } = config.miniApp;
      
      if (!secret) {
        console.warn('[Auth] MiniApp secret not configured, using mock data');
        return res.json({ 
          success: true, 
          user: { openid: 'mock_openid_' + Date.now() },
          unionId: 'mock_union_id_' + Date.now()
        });
      }
      
      const result = await getWechatSession(code);
      
      if (!result.success) {
        return res.status(400).json({ error: result.error });
      }
      
      res.json({ 
        success: true, 
        user: { openid: result.openid },
        unionId: result.unionId,
        sessionKey: result.sessionKey,
      });
    } catch (error) {
      console.error('[Auth] Login error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  router.post('/check', async (req, res) => {
    try {
      const { externalUserId } = req.body;
      if (!externalUserId) {
        return res.status(400).json({ error: 'externalUserId is required' });
      }
      
      const result = checkAuthorization(externalUserId);
      res.json(result);
    } catch (error) {
      console.error('[Auth] Check error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  router.post('/bind', async (req, res) => {
    try {
      const { externalUserId, unionId, corpAccount, phone } = req.body;
      if (!externalUserId) {
        return res.status(400).json({ error: 'externalUserId is required' });
      }
      
      const { createOrUpdateUserMapping } = await import('../services/database.js');
      const mapping = createOrUpdateUserMapping({
        externalUserId,
        unionId,
        corpAccount,
        phone,
      });
      
      res.json({ success: true, mapping });
    } catch (error) {
      console.error('[Auth] Bind error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  router.post('/add', async (req, res) => {
    try {
      const { unionId, corpAccount, phone, authEndTime } = req.body;
      if (!unionId || !corpAccount || !authEndTime) {
        return res.status(400).json({ error: 'unionId, corpAccount, authEndTime are required' });
      }
      
      const { createCustomerAuthorization } = await import('../services/database.js');
      const auth = createCustomerAuthorization({
        unionId,
        corpAccount,
        phone,
        authEndTime,
      });
      
      res.json({ success: true, auth });
    } catch (error) {
      console.error('[Auth] Add error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  router.get('/list', async (req, res) => {
    try {
      const { listCustomerAuthorizations, listUserMappings } = await import('../services/database.js');
      const authorizations = listCustomerAuthorizations();
      const mappings = listUserMappings();
      
      res.json({ success: true, authorizations, mappings });
    } catch (error) {
      console.error('[Auth] List error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
}
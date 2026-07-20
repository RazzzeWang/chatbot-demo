import initSqlJs from 'sql.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, '../../data/chat.db');

// Ensure data directory exists
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

let db = null;

function getDb() {
  if (!db) throw new Error('Database not initialized. Call initDatabase() first.');
  return db;
}

/**
 * Initialize the database (must be called once at startup)
 */
export async function initDatabase() {
  const SQL = await initSqlJs();

  // Load existing database file or create new one
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  // Enable WAL-like persistence: auto-save on each write
  db.run('PRAGMA foreign_keys = ON');

  // Create tables
  db.run(`
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL DEFAULT 'New Conversation',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);
  
  try {
    db.run('ALTER TABLE conversations ADD COLUMN user_id TEXT DEFAULT NULL');
  } catch (e) {
    // Column may already exist
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
      content TEXT NOT NULL DEFAULT '',
      files TEXT DEFAULT '[]',
      timestamp TEXT NOT NULL,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS files (
      id TEXT PRIMARY KEY,
      original_name TEXT NOT NULL,
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size INTEGER NOT NULL,
      path TEXT NOT NULL,
      relative_path TEXT NOT NULL,
      extracted_content TEXT DEFAULT NULL,
      processed INTEGER DEFAULT 0,
      uploaded_at TEXT NOT NULL,
      updated_at TEXT DEFAULT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS wechat_users (
      user_id TEXT PRIMARY KEY,
      name TEXT DEFAULT NULL,
      avatar_url TEXT DEFAULT NULL,
      department TEXT DEFAULT NULL,
      position TEXT DEFAULT NULL,
      mobile TEXT DEFAULT NULL,
      email TEXT DEFAULT NULL,
      status INTEGER DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS wechat_messages (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      msg_type TEXT NOT NULL,
      content TEXT DEFAULT '',
      from_user TEXT NOT NULL,
      to_user TEXT NOT NULL,
      chat_id TEXT DEFAULT NULL,
      message_id TEXT DEFAULT NULL,
      reply_to_message_id TEXT DEFAULT NULL,
      is_group INTEGER DEFAULT 0,
      mentioned_list TEXT DEFAULT '[]',
      agent_response TEXT DEFAULT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES wechat_users(user_id) ON DELETE CASCADE
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS user_mapping (
      id TEXT PRIMARY KEY,
      external_userid TEXT NOT NULL,
      union_id TEXT DEFAULT NULL,
      corp_account TEXT DEFAULT NULL,
      phone TEXT DEFAULT NULL,
      bind_time TEXT NOT NULL,
      status INTEGER DEFAULT 1
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS customer_authorization (
      id TEXT PRIMARY KEY,
      union_id TEXT NOT NULL,
      corp_account TEXT NOT NULL,
      phone TEXT DEFAULT NULL,
      auth_start_time TEXT NOT NULL,
      auth_end_time TEXT NOT NULL,
      status INTEGER DEFAULT 1
    )
  `);

  try {
    db.run('ALTER TABLE wechat_users ADD COLUMN kf_id TEXT DEFAULT NULL');
  } catch (e) {
    if (!e.message.includes('duplicate column')) {
      console.warn('[DB] Failed to add kf_id column:', e.message);
    }
  }

  // Create indexes
  db.run('CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_conversations_updated ON conversations(updated_at)');
  db.run('CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_files_uploaded ON files(uploaded_at)');
  db.run('CREATE INDEX IF NOT EXISTS idx_wechat_users_status ON wechat_users(status)');
  db.run('CREATE INDEX IF NOT EXISTS idx_wechat_messages_user ON wechat_messages(user_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_wechat_messages_created ON wechat_messages(created_at)');
  db.run('CREATE INDEX IF NOT EXISTS idx_user_mapping_external ON user_mapping(external_userid)');
  db.run('CREATE INDEX IF NOT EXISTS idx_user_mapping_union ON user_mapping(union_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_customer_auth_union ON customer_authorization(union_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_customer_auth_corp ON customer_authorization(corp_account)');

  // Save to disk
  saveDb();

  console.log(`[DB] SQLite initialized at ${DB_PATH} (${fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH).size + ' bytes' : 'new'})`);
}

/**
 * Persist the in-memory database to disk
 */
function saveDb() {
  try {
    const data = getDb().export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  } catch (err) {
    console.error('[DB] Save error:', err.message);
  }
}

// ==================== Query helpers ====================

function queryAll(sql, params = []) {
  const stmt = getDb().prepare(sql);
  if (!stmt) return [];
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

function queryOne(sql, params = []) {
  const stmt = getDb().prepare(sql);
  if (!stmt) return null;
  stmt.bind(params);
  const row = stmt.step() ? stmt.getAsObject() : null;
  stmt.free();
  return row;
}

function execute(sql, params = []) {
  getDb().run(sql, params);
  saveDb();
}

// ==================== Conversations ====================

export function listConversations(userId = null) {
  const sql = userId 
    ? `SELECT c.*, COUNT(m.id) as message_count FROM conversations c LEFT JOIN messages m ON m.conversation_id = c.id WHERE c.user_id = ? OR c.user_id IS NULL GROUP BY c.id ORDER BY c.updated_at DESC`
    : `SELECT c.*, COUNT(m.id) as message_count FROM conversations c LEFT JOIN messages m ON m.conversation_id = c.id GROUP BY c.id ORDER BY c.updated_at DESC`;
  
  const rows = queryAll(sql, userId ? [userId] : []);
  return rows.map(r => ({
    id: r.id,
    title: r.title,
    messageCount: r.message_count,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export function getConversation(id) {
  const conv = queryOne('SELECT * FROM conversations WHERE id = ?', [id]);
  if (!conv) return null;

  const messages = queryAll(
    'SELECT * FROM messages WHERE conversation_id = ? ORDER BY timestamp ASC',
    [id]
  );

  return {
    id: conv.id,
    title: conv.title,
    messages: messages.map(m => ({
      id: m.id,
      role: m.role,
      content: m.content,
      files: JSON.parse(m.files || '[]'),
      timestamp: m.timestamp,
    })),
    createdAt: conv.created_at,
    updatedAt: conv.updated_at,
  };
}

export function createConversation(id, title, userId = null) {
  const now = new Date().toISOString();
  execute(
    'INSERT INTO conversations (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [id, userId || null, title || 'New Conversation', now, now]
  );
  return getConversation(id);
}

export function getConversationByUserId(userId) {
  const conv = queryOne('SELECT id FROM conversations WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1', [userId]);
  return conv ? conv.id : null;
}

export function updateConversationTime(id) {
  execute('UPDATE conversations SET updated_at = ? WHERE id = ?', [new Date().toISOString(), id]);
}

export function deleteConversation(id) {
  // Delete messages first (cascade may not work with sql.js depending on setup)
  execute('DELETE FROM messages WHERE conversation_id = ?', [id]);
  execute('DELETE FROM conversations WHERE id = ?', [id]);
}

export function addMessage(conversationId, message) {
  execute(
    'INSERT INTO messages (id, conversation_id, role, content, files, timestamp) VALUES (?, ?, ?, ?, ?, ?)',
    [message.id, conversationId, message.role, message.content || '', JSON.stringify(message.files || []), message.timestamp]
  );
  updateConversationTime(conversationId);
}

// ==================== Files ====================

export function listFiles() {
  const rows = queryAll('SELECT id, original_name, mime_type, size, relative_path, uploaded_at, processed FROM files ORDER BY uploaded_at DESC');
  return rows.map(r => ({
    id: r.id,
    originalName: r.original_name,
    mimeType: r.mime_type,
    size: r.size,
    relativePath: r.relative_path,
    uploadedAt: r.uploaded_at,
    processed: !!r.processed,
  }));
}

export function getFile(id) {
  const f = queryOne('SELECT * FROM files WHERE id = ?', [id]);
  if (!f) return null;
  return {
    id: f.id,
    originalName: f.original_name,
    fileName: f.file_name,
    mimeType: f.mime_type,
    size: f.size,
    path: f.path,
    relativePath: f.relative_path,
    extractedContent: f.extracted_content,
    processed: !!f.processed,
    uploadedAt: f.uploaded_at,
    updatedAt: f.updated_at,
  };
}

export function createFile(fileInfo) {
  execute(
    `INSERT INTO files (id, original_name, file_name, mime_type, size, path, relative_path, extracted_content, processed, uploaded_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      fileInfo.id, fileInfo.originalName, fileInfo.fileName, fileInfo.mimeType,
      fileInfo.size, fileInfo.path, fileInfo.relativePath,
      fileInfo.extractedContent || null, fileInfo.processed ? 1 : 0,
      fileInfo.uploadedAt,
    ]
  );
  return getFile(fileInfo.id);
}

export function updateFileName(id, originalName) {
  const now = new Date().toISOString();
  execute('UPDATE files SET original_name = ?, updated_at = ? WHERE id = ?', [originalName, now, id]);
  return getFile(id);
}

export function deleteFileById(id) {
  execute('DELETE FROM files WHERE id = ?', [id]);
}

// ==================== WeChat Users ====================

export function getWechatUser(userId) {
  const row = queryOne('SELECT * FROM wechat_users WHERE user_id = ?', [userId]);
  if (!row) return null;
  return {
    userId: row.user_id,
    name: row.name,
    avatarUrl: row.avatar_url,
    department: row.department,
    position: row.position,
    mobile: row.mobile,
    email: row.email,
    kfId: row.kf_id,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createOrUpdateWechatUser(userData) {
  const now = new Date().toISOString();
  const existing = queryOne('SELECT user_id FROM wechat_users WHERE user_id = ?', [userData.userId]);
  
  if (existing) {
    execute(
      'UPDATE wechat_users SET name = ?, avatar_url = ?, department = ?, position = ?, mobile = ?, email = ?, kf_id = ?, status = ?, updated_at = ? WHERE user_id = ?',
      [
        userData.name || null,
        userData.avatarUrl || null,
        userData.department || null,
        userData.position || null,
        userData.mobile || null,
        userData.email || null,
        userData.kfId || null,
        userData.status !== undefined ? userData.status : 1,
        now,
        userData.userId,
      ]
    );
  } else {
    execute(
      'INSERT INTO wechat_users (user_id, name, avatar_url, department, position, mobile, email, kf_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        userData.userId,
        userData.name || null,
        userData.avatarUrl || null,
        userData.department || null,
        userData.position || null,
        userData.mobile || null,
        userData.email || null,
        userData.kfId || null,
        userData.status !== undefined ? userData.status : 1,
        now,
        now,
      ]
    );
  }
  return getWechatUser(userData.userId);
}

export function listWechatUsers() {
  const rows = queryAll('SELECT * FROM wechat_users ORDER BY created_at DESC');
  return rows.map(r => ({
    userId: r.user_id,
    name: r.name,
    avatarUrl: r.avatar_url,
    department: r.department,
    position: r.position,
    mobile: r.mobile,
    email: r.email,
    status: r.status,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

// ==================== WeChat Messages ====================

export function createWechatMessage(message) {
  execute(
    `INSERT INTO wechat_messages 
      (id, user_id, msg_type, content, from_user, to_user, chat_id, message_id, reply_to_message_id, is_group, mentioned_list, agent_response, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      message.id,
      message.userId,
      message.msgType,
      message.content || '',
      message.fromUser,
      message.toUser,
      message.chatId || null,
      message.messageId || null,
      message.replyToMessageId || null,
      message.isGroup ? 1 : 0,
      JSON.stringify(message.mentionedList || []),
      message.agentResponse || null,
      message.createdAt,
    ]
  );
  return getWechatMessage(message.id);
}

export function getWechatMessage(id) {
  const row = queryOne('SELECT * FROM wechat_messages WHERE id = ?', [id]);
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    msgType: row.msg_type,
    content: row.content,
    fromUser: row.from_user,
    toUser: row.to_user,
    chatId: row.chat_id,
    messageId: row.message_id,
    replyToMessageId: row.reply_to_message_id,
    isGroup: !!row.is_group,
    mentionedList: JSON.parse(row.mentioned_list || '[]'),
    agentResponse: row.agent_response,
    createdAt: row.created_at,
  };
}

export function updateWechatMessageAgentResponse(messageId, agentResponse) {
  execute(
    'UPDATE wechat_messages SET agent_response = ? WHERE id = ?',
    [agentResponse, messageId]
  );
  return getWechatMessage(messageId);
}

export function listWechatMessages(userId = null) {
  const sql = userId
    ? 'SELECT * FROM wechat_messages WHERE user_id = ? ORDER BY created_at DESC'
    : 'SELECT * FROM wechat_messages ORDER BY created_at DESC';
  const rows = queryAll(sql, userId ? [userId] : []);
  return rows.map(r => ({
    id: r.id,
    userId: r.user_id,
    msgType: r.msg_type,
    content: r.content,
    fromUser: r.from_user,
    toUser: r.to_user,
    chatId: r.chat_id,
    messageId: r.message_id,
    replyToMessageId: r.reply_to_message_id,
    isGroup: !!r.is_group,
    mentionedList: JSON.parse(r.mentioned_list || '[]'),
    agentResponse: r.agent_response,
    createdAt: r.created_at,
  }));
}

export function getWechatMessagesByUserId(userId) {
  const rows = queryAll('SELECT * FROM wechat_messages WHERE user_id = ? ORDER BY created_at ASC', [userId]);
  return rows.map(r => ({
    id: r.id,
    userId: r.user_id,
    msgType: r.msg_type,
    content: r.content,
    fromUser: r.from_user,
    toUser: r.to_user,
    chatId: r.chat_id,
    messageId: r.message_id,
    replyToMessageId: r.reply_to_message_id,
    isGroup: !!r.is_group,
    mentionedList: JSON.parse(r.mentioned_list || '[]'),
    agentResponse: r.agent_response,
    createdAt: r.created_at,
  }));
}

// ==================== User Mapping ====================

export function createOrUpdateUserMapping(mappingData) {
  const now = new Date().toISOString();
  const existing = queryOne('SELECT id FROM user_mapping WHERE external_userid = ?', [mappingData.externalUserId]);
  
  if (existing) {
    execute(
      'UPDATE user_mapping SET union_id = ?, corp_account = ?, phone = ?, status = ?, bind_time = ? WHERE external_userid = ?',
      [
        mappingData.unionId || null,
        mappingData.corpAccount || null,
        mappingData.phone || null,
        mappingData.status !== undefined ? mappingData.status : 1,
        now,
        mappingData.externalUserId,
      ]
    );
  } else {
    execute(
      'INSERT INTO user_mapping (id, external_userid, union_id, corp_account, phone, bind_time, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [
        mappingData.id || uuidv4(),
        mappingData.externalUserId,
        mappingData.unionId || null,
        mappingData.corpAccount || null,
        mappingData.phone || null,
        now,
        mappingData.status !== undefined ? mappingData.status : 1,
      ]
    );
  }
  return getUserMappingByExternalId(mappingData.externalUserId);
}

export function getUserMappingByExternalId(externalUserId) {
  const row = queryOne('SELECT * FROM user_mapping WHERE external_userid = ?', [externalUserId]);
  if (!row) return null;
  return {
    id: row.id,
    externalUserId: row.external_userid,
    unionId: row.union_id,
    corpAccount: row.corp_account,
    phone: row.phone,
    bindTime: row.bind_time,
    status: row.status,
  };
}

export function getUserMappingByUnionId(unionId) {
  const row = queryOne('SELECT * FROM user_mapping WHERE union_id = ?', [unionId]);
  if (!row) return null;
  return {
    id: row.id,
    externalUserId: row.external_userid,
    unionId: row.union_id,
    corpAccount: row.corp_account,
    phone: row.phone,
    bindTime: row.bind_time,
    status: row.status,
  };
}

export function listUserMappings() {
  const rows = queryAll('SELECT * FROM user_mapping ORDER BY bind_time DESC');
  return rows.map(r => ({
    id: r.id,
    externalUserId: r.external_userid,
    unionId: r.union_id,
    corpAccount: r.corp_account,
    phone: r.phone,
    bindTime: r.bind_time,
    status: r.status,
  }));
}

// ==================== Customer Authorization ====================

export function createCustomerAuthorization(authData) {
  const now = new Date().toISOString();
  execute(
    'INSERT INTO customer_authorization (id, union_id, corp_account, phone, auth_start_time, auth_end_time, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [
      authData.id || uuidv4(),
      authData.unionId,
      authData.corpAccount,
      authData.phone || null,
      authData.authStartTime || now,
      authData.authEndTime,
      authData.status !== undefined ? authData.status : 1,
    ]
  );
  return getCustomerAuthorizationByUnionId(authData.unionId);
}

export function getCustomerAuthorizationByUnionId(unionId) {
  const now = new Date().toISOString();
  const row = queryOne(
    'SELECT * FROM customer_authorization WHERE union_id = ? AND status = 1 AND auth_start_time <= ? AND auth_end_time >= ?',
    [unionId, now, now]
  );
  if (!row) return null;
  return {
    id: row.id,
    unionId: row.union_id,
    corpAccount: row.corp_account,
    phone: row.phone,
    authStartTime: row.auth_start_time,
    authEndTime: row.auth_end_time,
    status: row.status,
  };
}

export function getCustomerAuthorizationByCorpAccount(corpAccount) {
  const now = new Date().toISOString();
  const row = queryOne(
    'SELECT * FROM customer_authorization WHERE corp_account = ? AND status = 1 AND auth_start_time <= ? AND auth_end_time >= ?',
    [corpAccount, now, now]
  );
  if (!row) return null;
  return {
    id: row.id,
    unionId: row.union_id,
    corpAccount: row.corp_account,
    phone: row.phone,
    authStartTime: row.auth_start_time,
    authEndTime: row.auth_end_time,
    status: row.status,
  };
}

export function checkAuthorization(externalUserId) {
  const mapping = getUserMappingByExternalId(externalUserId);
  if (!mapping) return { authorized: false, reason: '未绑定用户' };
  
  if (!mapping.unionId) {
    return { authorized: false, reason: '未授权（缺少union_id）' };
  }
  
  const auth = getCustomerAuthorizationByUnionId(mapping.unionId);
  if (!auth) {
    return { authorized: false, reason: '未开通服务或服务已过期' };
  }
  
  return { 
    authorized: true, 
    reason: '已授权',
    unionId: mapping.unionId,
    corpAccount: auth.corpAccount,
    authEndTime: auth.authEndTime,
  };
}

export function listCustomerAuthorizations() {
  const rows = queryAll('SELECT * FROM customer_authorization ORDER BY auth_start_time DESC');
  return rows.map(r => ({
    id: r.id,
    unionId: r.union_id,
    corpAccount: r.corp_account,
    phone: r.phone,
    authStartTime: r.auth_start_time,
    authEndTime: r.auth_end_time,
    status: r.status,
  }));
}

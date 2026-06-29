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

  // Create indexes
  db.run('CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id)');
  db.run('CREATE INDEX IF NOT EXISTS idx_conversations_updated ON conversations(updated_at)');
  db.run('CREATE INDEX IF NOT EXISTS idx_files_uploaded ON files(uploaded_at)');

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

export function listConversations() {
  const rows = queryAll(`
    SELECT c.*, COUNT(m.id) as message_count
    FROM conversations c
    LEFT JOIN messages m ON m.conversation_id = c.id
    GROUP BY c.id
    ORDER BY c.updated_at DESC
  `);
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

export function createConversation(id, title) {
  const now = new Date().toISOString();
  execute(
    'INSERT INTO conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)',
    [id, title || 'New Conversation', now, now]
  );
  return getConversation(id);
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

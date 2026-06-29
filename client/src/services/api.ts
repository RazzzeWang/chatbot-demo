import { API_BASE } from './config';

async function req<T>(url: string, opts?: RequestInit): Promise<T> {
  const r = await fetch(`${API_BASE}${url}`, { headers: { 'Content-Type': 'application/json' }, ...opts });
  if (!r.ok) throw new Error((await r.json().catch(() => ({ error: r.statusText }))).error || 'Request failed');
  return r.json();
}

export async function uploadFile(file: File) {
  const fd = new FormData(); fd.append('file', file);
  const r = await fetch(`${API_BASE}/files/upload`, { method: 'POST', body: fd });
  if (!r.ok) throw new Error('Upload failed'); return r.json();
}
export async function uploadFiles(files: File[]) {
  const r = await Promise.allSettled(files.map(uploadFile));
  return r.filter(v => v.status === 'fulfilled').map(v => v.value.file);
}
export async function listFiles() { const d = await req<{files: unknown[]}>('/files'); return d.files; }
export async function renameFile(id: string, name: string) { const d = await req<{file: unknown}>(`/files/${id}`, { method: 'PUT', body: JSON.stringify({ name }) }); return d.file; }
export async function deleteFile(id: string) { await req(`/files/${id}`, { method: 'DELETE' }); }
export function getDownloadUrl(id: string) { return `${API_BASE}/files/${id}/download`; }

export async function listConversations() { const d = await req<{conversations: unknown[]}>('/conversations'); return d.conversations; }
export async function getConversation(id: string) { const d = await req<{conversation: unknown}>(`/conversations/${id}`); return d.conversation; }
export async function createConversationAPI(title?: string) { const d = await req<{conversation: unknown}>('/conversations', { method: 'POST', body: JSON.stringify({ title }) }); return d.conversation; }
export async function deleteConversationAPI(id: string) { await req(`/conversations/${id}`, { method: 'DELETE' }); }

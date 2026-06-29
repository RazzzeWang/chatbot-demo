import { useState, useCallback } from 'react';
import * as api from '../services/api';
import type { FileInfo } from '../types';

export function useFileManager() {
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => { setLoading(true); try { setFiles(await api.listFiles() as FileInfo[]); } catch {} finally { setLoading(false); } }, []);
  const upload = useCallback(async (list: File[]) => {
    setUploading(true); try { const r = await api.uploadFiles(list); setFiles(p => [...r, ...p]); return r; } catch { return []; } finally { setUploading(false); }
  }, []);
  const rename = useCallback(async (id: string, name: string) => {
    try { const u = await api.renameFile(id, name) as FileInfo; setFiles(p => p.map(f => f.id === id ? u : f)); return true; } catch { return false; }
  }, []);
  const remove = useCallback(async (id: string) => {
    try { await api.deleteFile(id); setFiles(p => p.filter(f => f.id !== id)); return true; } catch { return false; }
  }, []);

  return { files, loading, uploading, load, upload, rename, remove, downloadUrl: api.getDownloadUrl };
}

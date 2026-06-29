import { useState, useRef, useCallback, useEffect } from 'react';
import { Send, Paperclip, Image, X } from 'lucide-react';
import { clsx } from 'clsx';
import { FilePreviewInline } from './FilePreviewInline';
import type { FileInfo } from '../../types';
import { uploadFiles } from '../../services/api';

interface MInProps { onSend: (c: string, files?: FileInfo[]) => void; disabled?: boolean; }

export function MessageInput({ onSend, disabled }: MInProps) {
  const [input, setInput] = useState('');
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ref.current) { ref.current.style.height = 'auto'; ref.current.style.height = `${Math.min(ref.current.scrollHeight, 120)}px`; }
  }, [input]);
  useEffect(() => { ref.current?.focus(); }, []);

  useEffect(() => {
    const h = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items; if (!items) return;
      const imgs: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) { const f = item.getAsFile(); if (f) imgs.push(new File([f], `screenshot-${Date.now()}.png`, { type: f.type })); }
      }
      if (imgs.length > 0) { e.preventDefault(); await handleFiles(imgs); }
    };
    window.addEventListener('paste', h);
    return () => window.removeEventListener('paste', h);
  }, []); // eslint-disable-line

  const handleFiles = async (list: File[]) => {
    setUploading(true);
    try { const r = await uploadFiles(list); setFiles(p => [...p, ...r]); } catch {} finally { setUploading(false); }
  };

  const doUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return; await handleFiles(Array.from(e.target.files)); e.target.value = '';
  }, []);

  const submit = useCallback(async () => {
    const t = input.trim();
    if ((!t && !files.length) || disabled || uploading) return;
    onSend(t, files.length ? files : undefined);
    setInput(''); setFiles([]);
    if (ref.current) ref.current.style.height = 'auto';
  }, [input, files, disabled, uploading, onSend]);

  return (
    <div className="px-6 pb-6 pt-3"
      onDragOver={e => { e.preventDefault(); setDragging(true); }}
      onDragLeave={e => { e.preventDefault(); setDragging(false); }}
      onDrop={async e => { e.preventDefault(); setDragging(false); if (e.dataTransfer?.files?.length) await handleFiles(Array.from(e.dataTransfer.files)); }}
    >
      <div className={clsx('flex flex-col mx-auto w-full max-w-3xl relative transition-all', dragging && 'scale-[1.01]')}>
        {dragging && (
          <div className="absolute inset-0 z-10 rounded-2xl border-2 border-dashed border-indigo-400/50 bg-indigo-500/8 backdrop-blur-sm flex items-center justify-center">
            <span className="text-sm text-indigo-300 font-medium">Drop files here</span>
          </div>
        )}
        {!!files.length && <div className="mb-3"><FilePreviewInline files={files} onRemove={id => setFiles(p => p.filter(f => f.id !== id))} /></div>}

        <div className="flex flex-col bg-[#111122] rounded-2xl border border-white/[0.08] focus-within:border-white/[0.15] transition-all shadow-lg shadow-black/20">
          <textarea ref={ref} value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); } }}
            placeholder="Type a message..." rows={1} disabled={disabled}
            className="w-full bg-transparent text-gray-100 placeholder-gray-600 resize-none outline-none px-5 pt-4 pb-2 text-sm max-h-[120px] leading-relaxed"
          />

          <div className="flex items-center justify-between px-4 pb-3">
            <div className="flex items-center gap-1.5">
              <button onClick={() => fileRef.current?.click()} disabled={disabled || uploading}
                className="flex items-center justify-center w-8 h-8 rounded-lg text-gray-500 hover:text-indigo-300 hover:bg-white/[0.06] transition-all" title="Attach">
                <Paperclip size={16} />
              </button>
              <button onClick={() => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = true; i.onchange = async (e) => { const fl = (e.target as HTMLInputElement).files; if (fl) await handleFiles(Array.from(fl)); }; i.click(); }}
                disabled={disabled || uploading}
                className="flex items-center justify-center w-8 h-8 rounded-lg text-gray-500 hover:text-emerald-300 hover:bg-white/[0.06] transition-all" title="Image">
                <Image size={16} />
              </button>
              {!!files.length && <button onClick={() => setFiles([])} className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-gray-500 hover:text-gray-300 hover:bg-white/[0.04]"><X size={12} /> Clear</button>}
              {uploading && <div className="flex items-center gap-2 px-2"><div className="w-3.5 h-3.5 rounded-full border-2 border-indigo-400 border-t-transparent animate-spin" /><span className="text-[11px] text-gray-500">Uploading...</span></div>}
              <input ref={fileRef} type="file" multiple className="hidden" onChange={doUpload} accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.md" />
            </div>
            <button onClick={submit} disabled={(!input.trim() && !files.length) || disabled || uploading}
              className="flex items-center justify-center w-9 h-9 rounded-xl text-white transition-all duration-150 disabled:opacity-30 disabled:cursor-not-allowed enabled:bg-indigo-500 enabled:hover:bg-indigo-400 enabled:shadow-lg enabled:shadow-indigo-500/25">
              <Send size={17} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { FileText, Image, File, Download, Trash2, Edit3, Check, X, MoreVertical } from 'lucide-react';
import { clsx } from 'clsx';
import type { FileInfo } from '../../types';

interface FCProps {
  file: FileInfo; onRename: (id: string, name: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>; onSelect?: (f: FileInfo) => void; downloadUrl: (id: string) => string;
}

function icon(m: string) {
  if (m?.startsWith('image/')) return <Image size={24} className="text-emerald-400" />;
  if (m?.includes('pdf')) return <FileText size={24} className="text-red-400" />;
  if (m?.includes('word') || m?.includes('document')) return <FileText size={24} className="text-blue-400" />;
  if (m?.includes('sheet') || m?.includes('excel')) return <FileText size={24} className="text-green-400" />;
  return <File size={24} className="text-gray-400" />;
}
function sz(b: number | undefined | null): string {
  if (b == null || isNaN(b)) return '0 B';
  if (b < 1024) return `${b} B`; if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}
function dt(s: string) { return new Date(s).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }

export function FileCard({ file, onRename, onDelete, onSelect, downloadUrl }: FCProps) {
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState(file.originalName.replace(/\.[^/.]+$/, ''));
  const [menu, setMenu] = useState(false);
  const [del, setDel] = useState(false);

  const rename = async () => { if (name.trim()) { const ok = await onRename(file.id, name.trim()); if (ok) setEdit(false); } };
  const remove = async () => { setDel(true); await onDelete(file.id); };

  return (
    <div className={clsx('flex flex-col group relative bg-[#111122] rounded-2xl border border-white/[0.06] p-4 gap-3 hover:border-white/[0.10] hover:bg-white/[0.02] transition-all duration-150 cursor-pointer', del && 'opacity-40 pointer-events-none')}
      onClick={() => onSelect?.(file)}>
      <div className="flex items-start justify-between">
        <div className="flex items-center justify-center w-11 h-11 rounded-xl bg-white/[0.04]">{icon(file.mimeType)}</div>
        <div className="relative">
          <button onClick={e => { e.stopPropagation(); setMenu(!menu); }}
            className="flex items-center justify-center w-8 h-8 rounded-lg text-gray-500 hover:text-gray-300 hover:bg-white/[0.06] opacity-0 group-hover:opacity-100 transition-all">
            <MoreVertical size={16} />
          </button>
          {menu && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
              <div className="flex flex-col absolute right-0 top-9 z-20 bg-[#111122] rounded-xl border border-white/[0.08] py-1 min-w-[130px] shadow-2xl shadow-black/50">
                <button onClick={e => { e.stopPropagation(); setEdit(true); setMenu(false); }} className="flex items-center gap-2 px-4 py-2 text-xs text-gray-300 hover:bg-white/[0.06]"><Edit3 size={14} /> Rename</button>
                <button onClick={e => { e.stopPropagation(); window.open(downloadUrl(file.id), '_blank'); setMenu(false); }} className="flex items-center gap-2 px-4 py-2 text-xs text-gray-300 hover:bg-white/[0.06]"><Download size={14} /> Download</button>
                <div className="border-t border-white/[0.06] my-0.5" />
                <button onClick={e => { e.stopPropagation(); remove(); setMenu(false); }} className="flex items-center gap-2 px-4 py-2 text-xs text-red-400 hover:bg-red-500/10"><Trash2 size={14} /> Delete</button>
              </div>
            </>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        {edit ? (
          <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
            <input value={name} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && rename()}
              className="flex-1 bg-[#07070d] border border-white/[0.10] rounded-xl px-2.5 py-1.5 text-sm text-gray-200 outline-none focus:border-indigo-400/50" autoFocus />
            <button onClick={rename} className="flex items-center justify-center p-1 text-emerald-400 hover:bg-emerald-500/10 rounded-lg"><Check size={14} /></button>
            <button onClick={() => setEdit(false)} className="flex items-center justify-center p-1 text-gray-500 hover:bg-white/[0.06] rounded-lg"><X size={14} /></button>
          </div>
        ) : <p className="text-sm font-medium text-gray-200 truncate" title={file.originalName}>{file.originalName}</p>}
        <div className="flex items-center gap-2 text-[11px] text-gray-600"><span>{sz(file.size)}</span><span className="opacity-30">·</span><span>{dt(file.uploadedAt)}</span></div>
        {file.processed && <div className="flex items-center gap-1 text-[10px] text-emerald-500/70 font-medium"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500/70" /> Processed</div>}
      </div>
    </div>
  );
}

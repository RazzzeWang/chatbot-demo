import { useCallback, useState, useRef } from 'react';
import { Upload, File, Image, FileText } from 'lucide-react';
import { clsx } from 'clsx';

interface FUProps { onUpload: (files: File[]) => Promise<unknown>; uploading: boolean; }

export function FileUploader({ onUpload, uploading }: FUProps) {
  const [drag, setDrag] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  const h = useCallback(async (list: FileList | File[]) => { const f = Array.from(list); if (f.length) await onUpload(f); }, [onUpload]);

  return (
    <div onDrop={async e => { e.preventDefault(); setDrag(false); if (e.dataTransfer?.files) await h(e.dataTransfer.files); }}
      onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={e => { e.preventDefault(); setDrag(false); }}
      onClick={() => ref.current?.click()}
      className={clsx('relative rounded-2xl border-2 border-dashed py-10 text-center transition-all duration-200 cursor-pointer',
        drag ? 'border-indigo-400/50 bg-indigo-500/8' : 'border-white/[0.08] hover:border-white/[0.15] bg-white/[0.02] hover:bg-white/[0.03]'
      )}>
      <input ref={ref} type="file" multiple className="hidden" onChange={e => { if (e.target.files) { h(e.target.files); e.target.value = ''; } }}
        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.md" />

      <div className="flex flex-col items-center gap-3">
        <div className={`flex items-center justify-center w-14 h-14 rounded-2xl transition-all ${drag ? 'bg-indigo-500/15 scale-110' : 'bg-white/[0.04]'}`}>
          <Upload size={28} className={drag ? 'text-indigo-400' : 'text-gray-500'} />
        </div>
        <div>
          <p className="text-sm font-medium text-gray-300">{drag ? 'Drop files here' : 'Drop files or click to upload'}</p>
          <p className="text-xs text-gray-600 mt-1">PDF, Images, Word, Excel, PPT, TXT — up to 50MB</p>
        </div>
        <div className="flex items-center gap-2">
          {[
            { icon: <Image size={14} />, label: 'Images', c: 'text-emerald-400' },
            { icon: <FileText size={14} />, label: 'PDF', c: 'text-red-400' },
            { icon: <File size={14} />, label: 'Office', c: 'text-blue-400' },
          ].map(({ icon, label, c }) => (
            <span key={label} className={`flex items-center gap-1 text-[11px] font-medium ${c} bg-white/[0.04] px-3 py-1.5 rounded-xl border border-white/[0.04]`}>
              {icon}{label}
            </span>
          ))}
        </div>
      </div>
      {uploading && (
        <div className="absolute inset-0 rounded-2xl bg-black/50 backdrop-blur-sm flex items-center justify-center">
          <div className="flex items-center gap-2"><div className="w-5 h-5 rounded-full border-2 border-indigo-400 border-t-transparent animate-spin" /><span className="text-sm text-gray-200">Uploading...</span></div>
        </div>
      )}
    </div>
  );
}

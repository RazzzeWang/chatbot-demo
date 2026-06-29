import { FileText, Image, File, X } from 'lucide-react';
import type { FileInfo } from '../../types';

interface FPProps { files: FileInfo[]; onRemove?: (id: string) => void; readonly?: boolean; }

function icon(m: string) {
  if (m?.startsWith('image/')) return <Image size={16} className="text-emerald-400" />;
  if (m?.includes('pdf')) return <FileText size={16} className="text-red-400" />;
  if (m?.includes('word') || m?.includes('document')) return <FileText size={16} className="text-blue-400" />;
  if (m?.includes('sheet') || m?.includes('excel')) return <FileText size={16} className="text-green-400" />;
  return <File size={16} className="text-gray-400" />;
}
function sz(bytes: number | undefined | null): string {
  if (bytes == null || isNaN(bytes)) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FilePreviewInline({ files, onRemove, readonly }: FPProps) {
  if (!files.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {files.map(f => (
        <div key={f.id} className="group relative flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.06] hover:border-white/[0.10] transition-all animate-fade-in">
          {icon(f.mimeType)}
          <div className="flex flex-col min-w-0 max-w-[160px]">
            <p className="text-xs text-gray-300 truncate">{f.originalName}</p>
            <span className="text-[10px] text-gray-600">{sz(f.size)}</span>
          </div>
          {!readonly && onRemove && (
            <button onClick={() => onRemove(f.id)}
              className="flex items-center justify-center absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-gray-700 text-gray-400 hover:text-red-300 hover:bg-red-500/30 opacity-0 group-hover:opacity-100 transition-all">
              <X size={9} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

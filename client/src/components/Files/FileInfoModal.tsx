import { FileText, Image, File, Calendar, HardDrive, Tag, CheckCircle, XCircle } from 'lucide-react';
import { Modal } from '../UI/Modal';
import { Button } from '../UI/Button';
import type { FileInfo } from '../../types';

interface FIMProps { file: FileInfo | null; open: boolean; onClose: () => void; downloadUrl: (id: string) => string; }

function icon(m: string) {
  if (m?.startsWith('image/')) return <Image size={40} className="text-emerald-400" />;
  if (m?.includes('pdf')) return <FileText size={40} className="text-red-400" />;
  return <File size={40} className="text-gray-400" />;
}
function sz(b: number | undefined | null): string {
  if (b == null || isNaN(b)) return '0 B';
  if (b < 1024) return `${b} B`; if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileInfoModal({ file, open, onClose, downloadUrl }: FIMProps) {
  if (!file) return null;
  return (
    <Modal open={open} onClose={onClose} title="File Info">
      <div className="flex flex-col items-center mb-5">
        <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-white/[0.04] mb-3">{icon(file.mimeType)}</div>
        <h3 className="text-sm font-semibold text-gray-100 text-center">{file.originalName}</h3>
        <p className="text-[11px] text-gray-600 mt-1 font-mono">{file.mimeType}</p>
      </div>
      <div className="flex flex-col bg-white/[0.03] rounded-xl px-4 mb-5 border border-white/[0.06]">
        {[
          { icon: <Tag size={13} />, label: 'ID', value: file.id.slice(0, 8) + '...' },
          { icon: <HardDrive size={13} />, label: 'Size', value: sz(file.size) },
          { icon: <Calendar size={13} />, label: 'Uploaded', value: new Date(file.uploadedAt).toLocaleString('zh-CN') },
          { icon: file.processed ? <CheckCircle size={13} className="text-emerald-400" /> : <XCircle size={13} className="text-gray-600" />, label: 'Status', value: file.processed ? 'Processed' : 'Pending' },
        ].map((r, i) => (
          <div key={i} className="flex items-center gap-3 py-2.5 border-b border-white/[0.06] last:border-0">
            <span className="flex items-center justify-center w-4 text-gray-500">{r.icon}</span>
            <span className="text-xs text-gray-500 w-16 shrink-0">{r.label}</span>
            <span className="text-sm text-gray-200 break-all">{r.value}</span>
          </div>
        ))}
      </div>
      <div className="flex gap-3">
        <Button variant="primary" className="flex-1" onClick={() => window.open(downloadUrl(file.id), '_blank')} icon={<FileText size={14} />}>Download</Button>
        <Button variant="secondary" onClick={onClose}>Close</Button>
      </div>
    </Modal>
  );
}

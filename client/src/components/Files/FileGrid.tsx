import { FileCard } from './FileCard';
import type { FileInfo } from '../../types';
import { Files, Inbox } from 'lucide-react';
import { Spinner } from '../UI/Spinner';

interface FGProps {
  files: FileInfo[]; loading: boolean;
  onRename: (id: string, name: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
  onSelect?: (f: FileInfo) => void; downloadUrl: (id: string) => string;
}

export function FileGrid({ files, loading, onRename, onDelete, onSelect, downloadUrl }: FGProps) {
  if (loading) return <div className="flex items-center justify-center py-20"><Spinner size="lg" /></div>;
  if (!files.length) return (
    <div className="flex flex-col items-center justify-center py-20 text-gray-600">
      <div className="flex items-center justify-center w-14 h-14 rounded-2xl bg-white/[0.04] mb-4"><Inbox size={28} className="opacity-50" /></div>
      <p className="text-sm font-medium text-gray-500">No files yet</p>
      <p className="text-xs text-gray-600 mt-1">Upload files to get started</p>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 text-xs text-gray-600 font-medium"><Files size={15} /><span>{files.length} file{files.length !== 1 ? 's' : ''}</span></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {files.map(f => <FileCard key={f.id} file={f} onRename={onRename} onDelete={onDelete} onSelect={onSelect} downloadUrl={downloadUrl} />)}
      </div>
    </div>
  );
}

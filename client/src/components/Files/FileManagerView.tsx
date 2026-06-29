import { useEffect, useState } from 'react';
import { FileUploader } from './FileUploader';
import { FileGrid } from './FileGrid';
import { FileInfoModal } from './FileInfoModal';
import type { FileInfo } from '../../types';
import { useFileManager } from '../../hooks/useFileManager';

export function FileManagerView() {
  const { files, loading, uploading, load, upload, rename, remove, downloadUrl } = useFileManager();
  const [selected, setSelected] = useState<FileInfo | null>(null);

  useEffect(() => { load(); }, []); // eslint-disable-line

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-y-auto">
      <div className="flex flex-col mx-auto w-full max-w-5xl px-8 py-8 gap-8">
        <div className="flex flex-col gap-2">
          <h2 className="text-xl font-bold text-gray-100 tracking-tight">Files</h2>
          <p className="text-sm text-gray-500">Upload and manage your documents</p>
        </div>
        <FileUploader onUpload={upload} uploading={uploading} />
        <FileGrid files={files} loading={loading} onRename={rename} onDelete={remove} onSelect={setSelected} downloadUrl={downloadUrl} />
      </div>
      <FileInfoModal file={selected} open={selected !== null} onClose={() => setSelected(null)} downloadUrl={downloadUrl} />
    </div>
  );
}

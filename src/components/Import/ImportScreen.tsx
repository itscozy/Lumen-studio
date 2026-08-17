import { useCallback, useEffect, useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';
import { useLibraryStore } from '../../state/libraryStore';
import { useUIStore } from '../../state/uiStore';
import { ACCEPTED_FILE_EXTENSIONS } from '../../utils/fileType';
import { Button, EmptyState } from '../common';

export function ImportScreen() {
  const importFiles = useLibraryStore((s) => s.importFiles);
  const importProgress = useLibraryStore((s) => s.importProgress);
  const pushToast = useUIStore((s) => s.pushToast);
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const seenErrorCount = useRef(0);

  const handleFiles = useCallback(
    (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;
      importFiles(Array.from(fileList));
    },
    [importFiles]
  );

  useEffect(() => {
    const errors = importProgress?.errors ?? [];
    if (errors.length > seenErrorCount.current) {
      for (const err of errors.slice(seenErrorCount.current)) {
        pushToast(`${err.filename}: ${err.message}`, 'error');
      }
      seenErrorCount.current = errors.length;
    }
  }, [importProgress, pushToast]);

  return (
    <div className="flex-1 flex items-center justify-center bg-base p-8">
      <div
        className={`w-full max-w-lg rounded-md border-2 border-dashed transition-colors duration-150 ease-editorial ${
          isDragging ? 'border-accent bg-accent-wash' : 'border-border'
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
      >
        <EmptyState
          icon={<UploadCloud size={32} strokeWidth={1.25} />}
          title="Import your first photographs to begin editing."
          description="Drag and drop images anywhere in this area, or choose files from your computer. JPEG, PNG, WebP, TIFF, and RAW formats including CR2 are supported."
          action={
            <Button variant="primary" onClick={() => inputRef.current?.click()}>
              Import Photos
            </Button>
          }
        />
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_FILE_EXTENSIONS}
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>
      {importProgress && importProgress.completed < importProgress.total && (
        <div className="fixed bottom-6 right-6 rounded bg-surface border border-border px-4 py-3 text-2xs text-ink-secondary shadow-pop">
          Importing {importProgress.completed} / {importProgress.total}…
        </div>
      )}
    </div>
  );
}

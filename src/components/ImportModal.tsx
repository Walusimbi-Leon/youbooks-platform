import React, { useRef, useState } from 'react';
import { FileText, Loader2, Upload, X } from 'lucide-react';
import { BookRecord } from '../types/books';
import { importBookFile } from '../services/bookStorage';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImported: (book: BookRecord, openImmediately: boolean) => void;
}

const ACCEPTED_EXTENSIONS = '.epub,.mobi,.azw3,.kf8,.fb2,.fbz,.cbz,.pdf,.txt';

export const ImportModal: React.FC<ImportModalProps> = ({
  isOpen,
  onClose,
  onImported,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMsg(null);
    setIsProcessing(true);
    try {
      const importedBooks: BookRecord[] = [];
      for (const file of Array.from(files)) {
        const record = await importBookFile(file);
        importedBooks.push(record);
      }
      if (importedBooks.length > 0) {
        onImported(importedBooks[0], importedBooks.length === 1);
        for (let i = 1; i < importedBooks.length; i++) {
          onImported(importedBooks[i], false);
        }
        onClose();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not parse the selected file. Please check the format.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl bg-[#FBF9F5] dark:bg-[#171A1F] border border-[#E5DEC9] dark:border-stone-800 p-6 sm:p-7 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="import-modal-title"
              className="font-serif text-2xl font-medium text-[#1C1917] dark:text-[#EDEAE4]"
            >
              Add Books to YouBooks
            </h2>
            <p className="mt-1 text-sm text-[#78716C] dark:text-stone-400">
              Books are parsed and stored locally in your browser via IndexedDB.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upload dialog"
            className="p-1.5 rounded-lg text-[#78716C] hover:text-[#1C1917] dark:hover:text-[#EDEAE4] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div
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
          onClick={() => !isProcessing && inputRef.current?.click()}
          className={`mt-6 border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${
            isDragging
              ? 'border-[#9A3412] bg-[#9A3412]/5 dark:border-amber-500'
              : 'border-[#D6CEBE] dark:border-stone-700 hover:border-[#9A3412] dark:hover:border-amber-500 bg-[#F3EFE6]/60 dark:bg-stone-900/40'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={ACCEPTED_EXTENSIONS}
            onChange={(e) => handleFiles(e.target.files)}
            className="hidden"
          />

          {isProcessing ? (
            <div className="py-4 space-y-3">
              <Loader2 className="w-8 h-8 mx-auto animate-spin text-[#9A3412] dark:text-amber-400" />
              <p className="text-sm font-medium text-[#1C1917] dark:text-[#EDEAE4]">
                Extracting chapters, metadata, and cover art…
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="w-11 h-11 mx-auto rounded-lg bg-[#EAE4D7] dark:bg-stone-800 flex items-center justify-center text-[#9A3412] dark:text-amber-400">
                <Upload className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-[#1C1917] dark:text-[#EDEAE4]">
                  Drop e-book files here or click to browse
                </p>
                <p className="mt-1 text-xs text-[#78716C] dark:text-stone-400">
                  EPUB · MOBI · AZW3 / KF8 · FB2 · CBZ · PDF · TXT
                </p>
              </div>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-800 dark:text-red-300 flex items-center gap-2">
            <FileText className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>
    </div>
  );
};

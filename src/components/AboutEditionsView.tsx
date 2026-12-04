import React from 'react';
import { BookOpen, Keyboard, Layers, ShieldCheck, Upload } from 'lucide-react';

interface AboutEditionsViewProps {
  onOpenImport: () => void;
  onGoToLibrary: () => void;
}

export const AboutEditionsView: React.FC<AboutEditionsViewProps> = ({
  onOpenImport,
  onGoToLibrary,
}) => {
  const formats = [
    { name: 'EPUB 2 & EPUB 3', detail: 'Reflowable and fixed-layout books, embedded fonts, footnotes, and illustrations.' },
    { name: 'MOBI & KF8 / AZW3', detail: 'Kindle-compatible unencrypted e-book files parsed directly in your browser.' },
    { name: 'FB2 & FBZ', detail: 'FictionBook XML and compressed archives with automatic chapter extraction.' },
    { name: 'PDF Documents', detail: 'Page-accurate rendering with crisp text selection layers via PDF.js.' },
    { name: 'CBZ Comics', detail: 'Comic book archives rendered cleanly page by page.' },
    { name: 'Plain Text', detail: 'Instant typographic conversion of .txt manuscripts into paginated chapters.' },
  ];

  const shortcuts = [
    { keys: '← / →', action: 'Turn to previous or next page' },
    { keys: 'Esc', action: 'Dismiss active drawer or highlight menu' },
    { keys: 'Select text', action: 'Highlight passage, copy quote, or attach margin note' },
  ];

  return (
    <main className="max-w-5xl mx-auto px-6 py-10 space-y-12">
      <section className="border-b border-[#E5DEC9] dark:border-stone-800 pb-8">
        <p className="text-xs uppercase tracking-[0.16em] text-[#78716C] dark:text-stone-400">
          Platform Architecture
        </p>
        <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-medium text-[#1C1917] dark:text-[#EDEAE4] text-balance">
          YouBooks Web Reading Platform
        </h1>
        <p className="mt-3 text-base text-[#44403C] dark:text-stone-300 max-w-2xl leading-relaxed">
          YouBooks is built on the open-source Foliate-js browser rendering engine, redesigned as a
          fast, privacy-first editorial reading room for reading books directly on the web.
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onGoToLibrary}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#9A3412] text-[#FBF9F5] hover:bg-[#7C2D12] transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>Browse Library</span>
          </button>
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-[#D6CEBE] dark:border-stone-700 text-[#1C1917] dark:text-[#EDEAE4] hover:bg-[#F3EFE6] dark:hover:bg-stone-800 transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>Import Book File</span>
          </button>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 gap-10">
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-medium text-[#1C1917] dark:text-[#EDEAE4]">
            <Layers className="w-4 h-4 text-[#9A3412] dark:text-amber-400" />
            <h2>Supported Book Formats</h2>
          </div>
          <div className="divide-y divide-[#E5DEC9] dark:divide-stone-800 border-y border-[#E5DEC9] dark:border-stone-800">
            {formats.map((f) => (
              <div key={f.name} className="py-3.5">
                <div className="text-sm font-medium text-[#1C1917] dark:text-[#EDEAE4]">{f.name}</div>
                <p className="mt-0.5 text-xs text-[#78716C] dark:text-stone-400 leading-relaxed">
                  {f.detail}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-8">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-medium text-[#1C1917] dark:text-[#EDEAE4]">
              <Keyboard className="w-4 h-4 text-[#9A3412] dark:text-amber-400" />
              <h2>Reading Controls</h2>
            </div>
            <div className="divide-y divide-[#E5DEC9] dark:divide-stone-800 border-y border-[#E5DEC9] dark:border-stone-800">
              {shortcuts.map((s) => (
                <div key={s.keys} className="py-3.5 flex items-center justify-between gap-4">
                  <span className="text-xs text-[#44403C] dark:text-stone-300">{s.action}</span>
                  <kbd className="px-2 py-1 text-xs font-mono rounded bg-[#F3EFE6] dark:bg-[#171A1F] border border-[#E5DEC9] dark:border-stone-800 shrink-0">
                    {s.keys}
                  </kbd>
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 rounded-lg bg-[#F3EFE6] dark:bg-[#171A1F] border border-[#E5DEC9] dark:border-stone-800 space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium text-[#1C1917] dark:text-[#EDEAE4]">
              <ShieldCheck className="w-4 h-4 text-[#9A3412] dark:text-amber-400" />
              <span>Local-First Storage</span>
            </div>
            <p className="text-xs text-[#78716C] dark:text-stone-400 leading-relaxed">
              Your uploaded books, reading progress, highlights, and bookmarks stay directly in your
              browser’s IndexedDB and localStorage—no account sign-up required.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
};

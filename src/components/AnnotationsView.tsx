import React, { useMemo, useState } from 'react';
import { Bookmark, Download, Highlighter, ExternalLink, Trash2 } from 'lucide-react';
import { BookBookmark, BookHighlight, BookRecord, HighlightColor } from '../types/books';

interface AnnotationsViewProps {
  books: BookRecord[];
  highlights: BookHighlight[];
  bookmarks: BookBookmark[];
  onJumpToCfi: (book: BookRecord, cfi: string) => void;
  onDeleteHighlight: (id: string) => void;
  onDeleteBookmark: (id: string) => void;
}

const COLOR_DOT_LABEL: Record<HighlightColor, { label: string; swatch: string }> = {
  amber: { label: 'Amber', swatch: '#D97706' },
  sage: { label: 'Sage', swatch: '#15803D' },
  cobalt: { label: 'Cobalt', swatch: '#1D4ED8' },
  rose: { label: 'Rose', swatch: '#BE123C' },
};

export const AnnotationsView: React.FC<AnnotationsViewProps> = ({
  books,
  highlights,
  bookmarks,
  onJumpToCfi,
  onDeleteHighlight,
  onDeleteBookmark,
}) => {
  const [selectedBookId, setSelectedBookId] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'highlights' | 'bookmarks'>('highlights');

  const bookMap = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);

  const filteredHighlights = useMemo(() => {
    return highlights
      .filter((h) => selectedBookId === 'all' || h.bookId === selectedBookId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [highlights, selectedBookId]);

  const filteredBookmarks = useMemo(() => {
    return bookmarks
      .filter((bm) => selectedBookId === 'all' || bm.bookId === selectedBookId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [bookmarks, selectedBookId]);

  const handleExportMarkdown = () => {
    const lines: string[] = ['# YouBooks Reading Notes & Highlights', ''];
    const grouped = new Map<string, BookHighlight[]>();
    for (const h of filteredHighlights) {
      const list = grouped.get(h.bookId) || [];
      list.push(h);
      grouped.set(h.bookId, list);
    }
    for (const [bookId, items] of grouped.entries()) {
      const b = bookMap.get(bookId);
      lines.push(`## ${b?.title || 'Untitled Book'} — ${b?.author || ''}`);
      lines.push('');
      for (const item of items) {
        lines.push(`> ${item.text}`);
        if (item.note) lines.push(`\nNote: ${item.note}`);
        lines.push(`- Chapter: ${item.chapterTitle || 'Section'} · Color: ${COLOR_DOT_LABEL[item.color].label}`);
        lines.push('');
      }
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'youbooks-annotations.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="max-w-5xl mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5DEC9] dark:border-stone-800 pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-[#78716C] dark:text-stone-400">
            Personal Commonplace Book
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium text-[#1C1917] dark:text-[#EDEAE4]">
            Highlights & Bookmarks
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedBookId}
            onChange={(e) => setSelectedBookId(e.target.value)}
            aria-label="Filter annotations by book"
            className="px-3 py-2 text-sm rounded-lg bg-[#F3EFE6] dark:bg-[#171A1F] border border-[#E5DEC9] dark:border-stone-800 text-[#1C1917] dark:text-[#EDEAE4]"
          >
            <option value="all">All Books</option>
            {books.map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportMarkdown}
            disabled={filteredHighlights.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border border-[#D6CEBE] dark:border-stone-700 text-[#1C1917] dark:text-[#EDEAE4] hover:bg-[#F3EFE6] dark:hover:bg-stone-800 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export Markdown</span>
          </button>
        </div>
      </div>

      {/* Mode Switch */}
      <div className="inline-flex items-center gap-1 p-1 bg-[#F3EFE6] dark:bg-[#171A1F] border border-[#E5DEC9] dark:border-stone-800 rounded-lg">
        <button
          type="button"
          onClick={() => setViewMode('highlights')}
          className={`inline-flex items-center gap-2 px-4 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
            viewMode === 'highlights'
              ? 'bg-[#FBF9F5] dark:bg-stone-800 text-[#1C1917] dark:text-[#EDEAE4]'
              : 'text-[#78716C] dark:text-stone-400'
          }`}
        >
          <Highlighter className="w-3.5 h-3.5" />
          <span className="tabular-nums">Highlights ({filteredHighlights.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('bookmarks')}
          className={`inline-flex items-center gap-2 px-4 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
            viewMode === 'bookmarks'
              ? 'bg-[#FBF9F5] dark:bg-stone-800 text-[#1C1917] dark:text-[#EDEAE4]'
              : 'text-[#78716C] dark:text-stone-400'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" />
          <span className="tabular-nums">Bookmarks ({filteredBookmarks.length})</span>
        </button>
      </div>

      {viewMode === 'highlights' ? (
        filteredHighlights.length === 0 ? (
          <div className="py-16 px-6 text-center border border-dashed border-[#D6CEBE] dark:border-stone-800 rounded-lg">
            <Highlighter className="w-8 h-8 mx-auto text-[#78716C] dark:text-stone-500" />
            <h2 className="mt-3 font-serif text-xl font-medium text-[#1C1917] dark:text-[#EDEAE4]">
              No highlights saved yet
            </h2>
            <p className="mt-1 text-sm text-[#78716C] dark:text-stone-400 max-w-md mx-auto">
              Select any passage while reading a book to highlight it in Amber, Sage, Cobalt, or
              Rose and attach margin notes.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#E5DEC9] dark:divide-stone-800 border-y border-[#E5DEC9] dark:border-stone-800">
            {filteredHighlights.map((item) => {
              const book = bookMap.get(item.bookId);
              const meta = COLOR_DOT_LABEL[item.color];
              return (
                <article key={item.id} className="py-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-2.5 max-w-2xl">
                    <div className="flex items-center gap-2 text-xs text-[#78716C] dark:text-stone-400">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: meta.swatch }}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-[#1C1917] dark:text-[#EDEAE4]">
                        {book?.title || 'Unknown Book'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.chapterTitle || 'Excerpt'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                    </div>

                    <blockquote className="font-prose text-lg leading-relaxed text-[#1C1917] dark:text-[#EDEAE4] italic">
                      “{item.text}”
                    </blockquote>

                    {item.note && (
                      <p className="text-sm text-[#44403C] dark:text-stone-300 bg-[#F3EFE6] dark:bg-[#171A1F] px-3.5 py-2.5 rounded-md border border-[#E5DEC9] dark:border-stone-800">
                        {item.note}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {book && (
                      <button
                        type="button"
                        onClick={() => onJumpToCfi(book, item.cfi)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#D6CEBE] dark:border-stone-700 text-[#1C1917] dark:text-[#EDEAE4] hover:bg-[#F3EFE6] dark:hover:bg-stone-800 transition-colors cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open Page</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteHighlight(item.id)}
                      aria-label="Delete highlight"
                      className="p-1.5 rounded-md text-[#78716C] hover:text-red-700 dark:hover:text-red-400 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : filteredBookmarks.length === 0 ? (
        <div className="py-16 px-6 text-center border border-dashed border-[#D6CEBE] dark:border-stone-800 rounded-lg">
          <Bookmark className="w-8 h-8 mx-auto text-[#78716C] dark:text-stone-500" />
          <h2 className="mt-3 font-serif text-xl font-medium text-[#1C1917] dark:text-[#EDEAE4]">
            No bookmarks saved yet
          </h2>
          <p className="mt-1 text-sm text-[#78716C] dark:text-stone-400 max-w-md mx-auto">
            Click the bookmark icon in the reader toolbar to save your exact page position.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#E5DEC9] dark:divide-stone-800 border-y border-[#E5DEC9] dark:border-stone-800">
          {filteredBookmarks.map((bm) => {
            const book = bookMap.get(bm.bookId);
            return (
              <div key={bm.id} className="py-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-[#1C1917] dark:text-[#EDEAE4]">
                    {book?.title || 'Unknown Book'}
                  </div>
                  <div className="mt-0.5 text-xs text-[#78716C] dark:text-stone-400 tabular-nums">
                    {bm.label} · {Math.round(bm.progress * 100)}% ·{' '}
                    {new Date(bm.createdAt).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {book && (
                    <button
                      type="button"
                      onClick={() => onJumpToCfi(book, bm.cfi)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#D6CEBE] dark:border-stone-700 text-[#1C1917] dark:text-[#EDEAE4] hover:bg-[#F3EFE6] dark:hover:bg-stone-800 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Jump</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteBookmark(bm.id)}
                    aria-label="Delete bookmark"
                    className="p-1.5 rounded-md text-[#78716C] hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
};

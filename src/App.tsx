import React, { useEffect, useState } from 'react';
import { ActiveTab, TopBar } from './components/TopBar';
import { LibraryView } from './components/LibraryView';
import { AnnotationsView } from './components/AnnotationsView';
import { AboutEditionsView } from './components/AboutEditionsView';
import { ImportModal } from './components/ImportModal';
import { SupportModal } from './components/SupportModal';
import { ReaderView } from './components/ReaderView';
import {
  BookBookmark,
  BookHighlight,
  BookRecord,
  ReaderSettings,
} from './types/books';
import {
  deleteBookBlob,
  loadBookmarks,
  loadBooks,
  loadHighlights,
  loadReaderSettings,
  loadUiTheme,
  saveBookmarks,
  saveBooks,
  saveHighlights,
  saveReaderSettings,
  saveUiTheme,
} from './services/bookStorage';

export default function App() {
  const [books, setBooks] = useState<BookRecord[]>(() => loadBooks());
  const [highlights, setHighlights] = useState<BookHighlight[]>(() => loadHighlights());
  const [bookmarks, setBookmarks] = useState<BookBookmark[]>(() => loadBookmarks());
  const [readerSettings, setReaderSettings] = useState<ReaderSettings>(() =>
    loadReaderSettings()
  );
  const [uiTheme, setUiTheme] = useState<'light' | 'dark'>(() => loadUiTheme());

  const [activeTab, setActiveTab] = useState<ActiveTab>('library');
  const [activeBook, setActiveBook] = useState<{ book: BookRecord; targetCfi?: string } | null>(
    null
  );
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [isSupportOpen, setIsSupportOpen] = useState(false);

  // Sync Tailwind .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (uiTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveUiTheme(uiTheme);
  }, [uiTheme]);

  const handleToggleUiTheme = () => {
    setUiTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleUpdateBookProgress = (
    bookId: string,
    patch: Partial<
      Pick<BookRecord, 'progress' | 'lastCfi' | 'currentChapter' | 'shelf' | 'lastReadAt'>
    >
  ) => {
    setBooks((prev) => {
      const next = prev.map((b) => (b.id === bookId ? { ...b, ...patch } : b));
      saveBooks(next);
      return next;
    });
  };

  const handleToggleFavorite = (bookId: string) => {
    setBooks((prev) => {
      const next = prev.map((b) =>
        b.id === bookId ? { ...b, isFavorite: !b.isFavorite } : b
      );
      saveBooks(next);
      return next;
    });
  };

  const handleDeleteBook = async (bookId: string) => {
    await deleteBookBlob(bookId).catch(() => {});
    setBooks((prev) => {
      const next = prev.filter((b) => b.id !== bookId);
      saveBooks(next);
      return next;
    });
    setHighlights((prev) => {
      const next = prev.filter((h) => h.bookId !== bookId);
      saveHighlights(next);
      return next;
    });
    setBookmarks((prev) => {
      const next = prev.filter((bm) => bm.bookId !== bookId);
      saveBookmarks(next);
      return next;
    });
  };

  const handleImportedBook = (newBook: BookRecord, openImmediately: boolean) => {
    setBooks((prev) => {
      const next = [newBook, ...prev];
      saveBooks(next);
      return next;
    });
    if (openImmediately) {
      setActiveBook({ book: newBook });
    }
  };

  const handleAddHighlight = (item: BookHighlight) => {
    setHighlights((prev) => {
      const next = [item, ...prev];
      saveHighlights(next);
      return next;
    });
  };

  const handleUpdateHighlight = (id: string, patch: Partial<BookHighlight>) => {
    setHighlights((prev) => {
      const next = prev.map((h) => (h.id === id ? { ...h, ...patch } : h));
      saveHighlights(next);
      return next;
    });
  };

  const handleDeleteHighlight = (id: string) => {
    setHighlights((prev) => {
      const next = prev.filter((h) => h.id !== id);
      saveHighlights(next);
      return next;
    });
  };

  const handleToggleBookmark = (bookmark: BookBookmark) => {
    setBookmarks((prev) => {
      const existing = prev.find(
        (b) => b.bookId === bookmark.bookId && b.cfi === bookmark.cfi
      );
      const next = existing
        ? prev.filter((b) => b.id !== existing.id)
        : [bookmark, ...prev];
      saveBookmarks(next);
      return next;
    });
  };

  const handleDeleteBookmark = (id: string) => {
    setBookmarks((prev) => {
      const next = prev.filter((b) => b.id !== id);
      saveBookmarks(next);
      return next;
    });
  };

  const handleUpdateReaderSettings = (next: ReaderSettings) => {
    setReaderSettings(next);
    saveReaderSettings(next);
  };

  if (activeBook) {
    return (
      <ReaderView
        book={activeBook.book}
        initialTarget={activeBook.targetCfi}
        settings={readerSettings}
        highlights={highlights}
        bookmarks={bookmarks}
        onUpdateSettings={handleUpdateReaderSettings}
        onUpdateBookProgress={handleUpdateBookProgress}
        onAddHighlight={handleAddHighlight}
        onUpdateHighlight={handleUpdateHighlight}
        onDeleteHighlight={handleDeleteHighlight}
        onToggleBookmark={handleToggleBookmark}
        onDeleteBookmark={handleDeleteBookmark}
        onClose={() => setActiveBook(null)}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] dark:bg-[#111215] text-[#1C1917] dark:text-[#EDEAE4] transition-colors">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenSupport={() => setIsSupportOpen(true)}
      />

      <div className="flex-1">
        {(activeTab === 'library' || activeTab === 'reading') && (
          <LibraryView
            books={books}
            initialFilter={activeTab === 'reading' ? 'reading' : 'all'}
            uiTheme={uiTheme}
            onToggleUiTheme={handleToggleUiTheme}
            onOpenBook={(book) => setActiveBook({ book })}
            onToggleFavorite={handleToggleFavorite}
            onDeleteBook={handleDeleteBook}
            onOpenImport={() => setIsImportOpen(true)}
          />
        )}

        {activeTab === 'annotations' && (
          <AnnotationsView
            books={books}
            highlights={highlights}
            bookmarks={bookmarks}
            onJumpToCfi={(book, cfi) => setActiveBook({ book, targetCfi: cfi })}
            onDeleteHighlight={handleDeleteHighlight}
            onDeleteBookmark={handleDeleteBookmark}
          />
        )}

        {activeTab === 'about' && (
          <AboutEditionsView
            onOpenImport={() => setIsImportOpen(true)}
            onGoToLibrary={() => setActiveTab('library')}
          />
        )}
      </div>

      <footer className="border-t border-[#E5DEC9] dark:border-stone-800 py-6 px-6 mt-12">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#78716C] dark:text-stone-400">
          <span>YouBooks · Open Web Book Reading Platform</span>
          <span>Powered by Foliate-js & Project Gutenberg Public Domain Editions</span>
        </div>
      </footer>

      <ImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImported={handleImportedBook}
      />

      <SupportModal
        isOpen={isSupportOpen}
        onClose={() => setIsSupportOpen(false)}
      />
    </div>
  );
}

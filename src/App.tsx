import React, { useEffect, useRef, useState } from 'react';
import { ActiveTab, TopBar } from './components/TopBar';
import { LibraryView } from './components/LibraryView';
import { AnnotationsView } from './components/AnnotationsView';
import { AboutEditionsView } from './components/AboutEditionsView';
import { ReaderView } from './components/ReaderView';
import { BookCover } from './components/BookCover';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import {
  BookBookmark,
  BookHighlight,
  BookRecord,
  ReaderSettings,
} from './types/books';
import {
  fetchRemoteCatalog,
  fetchRemoteProgress,
  getOrCreateReaderId,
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
  syncRemoteProgress,
} from './services/bookStorage';

const DEFAULT_PAGE_TITLE = 'YouBooks — Editorial Web Book Reading Platform';

function slugifyBookTitle(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function decodePathSegment(pathname: string): string {
  const segment = pathname.replace(/^\/+|\/+$/g, '');
  if (!segment || segment.includes('/')) return '';
  try {
    return decodeURIComponent(segment).trim();
  } catch {
    return segment.trim();
  }
}

function findBookByPath(bookList: BookRecord[], pathname: string): BookRecord | null {
  const raw = decodePathSegment(pathname);
  if (!raw) return null;

  const normalized = raw.toLowerCase().replace(/\s+/g, ' ');
  const byTitle = bookList.find(
    (b) => b.title.trim().toLowerCase().replace(/\s+/g, ' ') === normalized
  );
  if (byTitle) return byTitle;

  const slug = slugifyBookTitle(raw);
  const byIdOrSlug = bookList.find(
    (b) => b.id.toLowerCase() === raw.toLowerCase() || slugifyBookTitle(b.title) === slug
  );
  return byIdOrSlug || null;
}

function getBookUrlPath(book: BookRecord): string {
  return `/${encodeURIComponent(book.title)}`;
}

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
    () => {
      if (typeof window === 'undefined') return null;
      const initialList = loadBooks();
      const matched = findBookByPath(initialList, window.location.pathname);
      return matched ? { book: matched } : null;
    }
  );
  const readerIdRef = useRef<string>(getOrCreateReaderId());
  const progressTimerRef = useRef<number | null>(null);
  const booksRef = useRef<BookRecord[]>(books);
  booksRef.current = books;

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

  // Keep document title & canonical path in sync with active book
  useEffect(() => {
    if (activeBook) {
      document.title = `${activeBook.book.title} — YouBooks`;
      const targetPath = getBookUrlPath(activeBook.book);
      if (window.location.pathname !== targetPath) {
        window.history.replaceState({ bookId: activeBook.book.id }, '', targetPath);
      }
    } else {
      document.title = DEFAULT_PAGE_TITLE;
    }
  }, [activeBook]);

  // Listen to browser Back / Forward navigation
  useEffect(() => {
    const handlePopState = () => {
      const matched = findBookByPath(booksRef.current, window.location.pathname);
      setActiveBook(matched ? { book: matched } : null);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Sync catalog and saved reading progress from server / Firebase RTDB on mount
  useEffect(() => {
    let active = true;
    async function hydrateFromRemote() {
      const remoteBooks = await fetchRemoteCatalog(loadBooks());
      const remoteProgress = await fetchRemoteProgress(readerIdRef.current);
      if (!active) return;

      const base = remoteBooks || booksRef.current;
      const mergedBooks = !remoteProgress
        ? base
        : base.map((b) => {
            const p = remoteProgress[b.id];
            if (!p) return b;
            const remoteTime = p.lastReadAt ? new Date(p.lastReadAt).getTime() : 0;
            const localTime = b.lastReadAt ? new Date(b.lastReadAt).getTime() : 0;
            if (remoteTime >= localTime || (p.progress || 0) > b.progress) {
              return {
                ...b,
                progress: typeof p.progress === 'number' ? p.progress : b.progress,
                lastCfi: p.lastCfi || b.lastCfi,
                currentChapter: p.currentChapter || b.currentChapter,
                shelf: p.shelf || b.shelf,
                lastReadAt: p.lastReadAt || b.lastReadAt,
              };
            }
            return b;
          });
      if (remoteProgress) {
        saveBooks(mergedBooks);
      }
      setBooks(mergedBooks);

      // Resolve deep-linked RTDB book URLs if the book was added after starter build
      if (mergedBooks.length > 0 && window.location.pathname !== '/') {
        const matched = findBookByPath(mergedBooks, window.location.pathname);
        if (matched) {
          setActiveBook((curr) => (curr?.book.id === matched.id ? curr : { book: matched }));
        }
      }
    }
    hydrateFromRemote();
    return () => {
      active = false;
      if (progressTimerRef.current) {
        window.clearTimeout(progressTimerRef.current);
      }
    };
  }, []);

  const handleOpenBook = (book: BookRecord, targetCfi?: string) => {
    const targetPath = getBookUrlPath(book);
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ bookId: book.id }, '', targetPath);
    }
    setActiveBook({ book, targetCfi });
  };

  const handleCloseBook = () => {
    if (window.location.pathname !== '/') {
      window.history.pushState(null, '', '/');
    }
    setActiveBook(null);
  };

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

    if (progressTimerRef.current) {
      window.clearTimeout(progressTimerRef.current);
    }
    progressTimerRef.current = window.setTimeout(() => {
      syncRemoteProgress(readerIdRef.current, bookId, patch);
    }, 900);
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
    const latestBook = books.find((b) => b.id === activeBook.book.id) || activeBook.book;
    if (latestBook.amazonUrl) {
      return (
        <div className="min-h-screen flex flex-col bg-[#FBF9F5] dark:bg-[#111215] text-[#1C1917] dark:text-[#EDEAE4] transition-colors">
          <TopBar activeTab={activeTab} onSelectTab={(tab) => { handleCloseBook(); setActiveTab(tab); }} />
          <main className="flex-1 max-w-4xl mx-auto w-full px-6 py-10 sm:py-14">
            <button
              type="button"
              onClick={handleCloseBook}
              className="inline-flex items-center gap-2 text-sm text-[#78716C] dark:text-stone-400 hover:text-[#1C1917] dark:hover:text-[#EDEAE4] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Library</span>
            </button>
            <div className="mt-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-start bg-[#F3EFE6] dark:bg-[#171A1F] border border-[#E5DEC9] dark:border-stone-800 rounded-lg p-6 sm:p-8">
              <div className="md:col-span-5 max-w-[260px] w-full mx-auto md:mx-0">
                <a
                  href={latestBook.amazonUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Buy ${latestBook.title} from Amazon`}
                  className="block rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]"
                >
                  <BookCover book={latestBook} />
                </a>
              </div>
              <div className="md:col-span-7 flex flex-col justify-between space-y-5">
                <div>
                  <p className="text-xs uppercase tracking-[0.14em] text-[#78716C] dark:text-stone-400">
                    Amazon Edition · {latestBook.publisher || 'SGSS Editions'}
                  </p>
                  <h1 className="mt-2 font-serif text-2xl sm:text-3xl font-medium text-[#1C1917] dark:text-[#EDEAE4] leading-snug text-balance">
                    {latestBook.title}
                  </h1>
                  <p className="mt-1 text-sm text-[#78716C] dark:text-stone-400">
                    By {latestBook.author}
                  </p>
                  <p className="mt-4 text-sm text-[#44403C] dark:text-stone-300 leading-relaxed">
                    {latestBook.description}
                  </p>
                </div>
                <div className="pt-4 border-t border-[#E5DEC9] dark:border-stone-800 flex flex-wrap items-center gap-4">
                  <a
                    href={latestBook.amazonUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#9A3412] text-[#FBF9F5] hover:bg-[#7C2D12] dark:bg-amber-600 dark:hover:bg-amber-500 transition-colors cursor-pointer"
                  >
                    <span>Buy this book from Amazon</span>
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>
            </div>
          </main>
        </div>
      );
    }
    return (
      <ReaderView
        book={latestBook}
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
        onClose={handleCloseBook}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] dark:bg-[#111215] text-[#1C1917] dark:text-[#EDEAE4] transition-colors">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
      />

      <div className="flex-1">
        {(activeTab === 'library' || activeTab === 'reading') && (
          <LibraryView
            books={books}
            initialFilter={activeTab === 'reading' ? 'reading' : 'all'}
            uiTheme={uiTheme}
            onToggleUiTheme={handleToggleUiTheme}
            onOpenBook={(book) => handleOpenBook(book)}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeTab === 'annotations' && (
          <AnnotationsView
            books={books}
            highlights={highlights}
            bookmarks={bookmarks}
            onJumpToCfi={(book, cfi) => handleOpenBook(book, cfi)}
            onDeleteHighlight={handleDeleteHighlight}
            onDeleteBookmark={handleDeleteBookmark}
          />
        )}

        {activeTab === 'about' && (
          <AboutEditionsView
            onGoToLibrary={() => setActiveTab('library')}
          />
        )}
      </div>

      <footer className="border-t border-[#E5DEC9] dark:border-stone-800 py-6 px-6 mt-12">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#78716C] dark:text-stone-400">
          <span>YouBooks · SGSS Web Reading Platform</span>
          <span>Powered by Foliate-js &amp; SGSS Editions</span>
        </div>
      </footer>
    </div>
  );
}

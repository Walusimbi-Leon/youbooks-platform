import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ExternalLink,
  Heart,
  Moon,
  Search,
  Sun,
} from 'lucide-react';
import { BookRecord } from '../types/books';
import { HERO_BANNER_IMAGE } from '../data/catalog';
import { BookCover } from './BookCover';

export type ShelfFilter = 'all' | 'reading' | 'favorites' | 'finished';
type SortOption = 'recent' | 'title' | 'progress';

interface LibraryViewProps {
  books: BookRecord[];
  initialFilter?: ShelfFilter;
  uiTheme: 'light' | 'dark';
  onToggleUiTheme: () => void;
  onOpenBook: (book: BookRecord) => void;
  onToggleFavorite: (bookId: string) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  books,
  initialFilter = 'all',
  uiTheme,
  onToggleUiTheme,
  onOpenBook,
  onToggleFavorite,
}) => {
  const [filter, setFilter] = useState<ShelfFilter>(initialFilter);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('recent');

  React.useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const featuredBook = useMemo(() => {
    const sortedByRead = [...books].sort((a, b) => {
      const aTime = a.lastReadAt ? new Date(a.lastReadAt).getTime() : 0;
      const bTime = b.lastReadAt ? new Date(b.lastReadAt).getTime() : 0;
      return bTime - aTime;
    });
    return (
      sortedByRead.find((b) => b.lastReadAt && b.progress < 0.99) ||
      sortedByRead.find((b) => b.shelf === 'reading') ||
      books[0]
    );
  }, [books]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return books
      .filter((b) => {
        if (filter === 'reading') return b.shelf === 'reading' || (b.progress > 0 && b.progress < 0.98);
        if (filter === 'favorites') return b.isFavorite;
        if (filter === 'finished') return b.shelf === 'finished' || b.progress >= 0.98;
        return true;
      })
      .filter((b) => {
        if (!q) return true;
        return (
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          b.format.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'title') return a.title.localeCompare(b.title);
        if (sortBy === 'progress') return b.progress - a.progress;
        const aTime = new Date(a.lastReadAt || a.addedAt).getTime();
        const bTime = new Date(b.lastReadAt || b.addedAt).getTime();
        return bTime - aTime;
      });
  }, [books, filter, searchQuery, sortBy]);

  const stats = useMemo(() => {
    const active = books.filter((b) => b.progress > 0 && b.progress < 0.98).length;
    const completed = books.filter((b) => b.progress >= 0.98 || b.shelf === 'finished').length;
    return { total: books.length, active, completed };
  }, [books]);

  return (
    <main className="max-w-7xl mx-auto px-6 py-8 sm:py-10 space-y-12">
      {/* Editorial Spotlight Hero */}
      {featuredBook && (
        <section
          aria-label="Featured reading edition"
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch border-b border-[#E5DEC9] dark:border-stone-800 pb-10"
        >
          <div className="lg:col-span-7 relative rounded-lg overflow-hidden border border-[#DFD7C5] dark:border-stone-800 min-h-[260px] lg:min-h-[340px]">
            <img
              src={featuredBook.coverUrl || HERO_BANNER_IMAGE}
              alt={`Editorial atmosphere for ${featuredBook.title}`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center lg:absolute lg:inset-0"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/15"
            />
            <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 text-[#FBF9F5]">
              <p className="text-xs uppercase tracking-[0.16em] text-amber-200/90 font-sans">
                SGSS Editions · Web Reading Room
              </p>
              <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-medium tracking-tight text-balance">
                Stories crafted to linger across seasons.
              </h1>
              <p className="mt-2 text-sm text-stone-200 max-w-xl leading-relaxed">
                Read curated SGSS literary editions directly in your browser with calibrated
                typography, synced reading progress, and persistent margin annotations.
              </p>
            </div>
          </div>

          {/* Right column: Continue Reading card */}
          <div className="lg:col-span-5 flex flex-col justify-between bg-[#F3EFE6] dark:bg-[#171A1F] border border-[#E5DEC9] dark:border-stone-800 rounded-lg p-6 sm:p-7">
            <div>
              <div className="flex items-center justify-between text-xs uppercase tracking-[0.14em] text-[#78716C] dark:text-stone-400">
                <span>
                  {featuredBook.progress > 0 ? 'Continue Reading' : 'Featured SGSS Edition'}
                </span>
                <span className="font-mono tabular-nums">
                  {Math.round(featuredBook.progress * 100)}% read
                </span>
              </div>

              <div className="mt-5 flex gap-5 items-start">
                <div className="w-24 sm:w-28 shrink-0">
                  <BookCover book={featuredBook} />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-serif text-xl sm:text-2xl font-medium text-[#1C1917] dark:text-[#EDEAE4] leading-snug text-balance">
                    {featuredBook.title}
                  </h2>
                  <p className="mt-1 text-sm text-[#78716C] dark:text-stone-400">
                    {featuredBook.author}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#78716C] dark:text-stone-400">
                    <span>{featuredBook.publisher || 'SGSS Editions'}</span>
                    {featuredBook.chapterCount ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{featuredBook.chapterCount} chapters</span>
                      </>
                    ) : null}
                    {featuredBook.year ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{featuredBook.year}</span>
                      </>
                    ) : null}
                  </div>
                  <p className="mt-3 text-sm text-[#44403C] dark:text-stone-300 leading-relaxed line-clamp-3">
                    {featuredBook.description}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-5 border-t border-[#E5DEC9] dark:border-stone-800 flex items-center justify-between gap-4">
              <div className="text-xs text-[#78716C] dark:text-stone-400 tabular-nums">
                {stats.total} {stats.total === 1 ? 'edition' : 'editions'} · {stats.active} in progress · {stats.completed} finished
              </div>
              {featuredBook.amazonUrl ? (
                <a
                  href={featuredBook.amazonUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#9A3412] text-[#FBF9F5] hover:bg-[#7C2D12] dark:bg-amber-600 dark:hover:bg-amber-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Buy this book from Amazon</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenBook(featuredBook)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#9A3412] text-[#FBF9F5] hover:bg-[#7C2D12] dark:bg-amber-600 dark:hover:bg-amber-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>{featuredBook.progress > 0 ? 'Resume' : 'Read Edition'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Workspace Filter & Utility Toolbar */}
      <section aria-label="Library controls" className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Filter library shelf"
            className="inline-flex items-center gap-1 p-1 bg-[#F3EFE6] dark:bg-[#171A1F] border border-[#E5DEC9] dark:border-stone-800 rounded-lg self-start overflow-x-auto max-w-full"
          >
            {(
              [
                { id: 'all', label: 'All Books' },
                { id: 'reading', label: 'Reading Now' },
                { id: 'favorites', label: 'Favorites' },
                { id: 'finished', label: 'Finished' },
              ] as { id: ShelfFilter; label: string }[]
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#FBF9F5] dark:bg-stone-800 text-[#1C1917] dark:text-[#EDEAE4] shadow-xs'
                      : 'text-[#78716C] dark:text-stone-400 hover:text-[#1C1917] dark:hover:text-[#EDEAE4]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:w-64 min-w-[200px]">
              <Search className="w-4 h-4 text-[#78716C] dark:text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title or author..."
                aria-label="Search books"
                className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-[#F3EFE6] dark:bg-[#171A1F] border border-[#E5DEC9] dark:border-stone-800 text-[#1C1917] dark:text-[#EDEAE4] placeholder:text-[#78716C] dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-[#9A3412]"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort books"
              className="px-3 py-2 text-sm rounded-lg bg-[#F3EFE6] dark:bg-[#171A1F] border border-[#E5DEC9] dark:border-stone-800 text-[#1C1917] dark:text-[#EDEAE4] focus:outline-none focus:ring-2 focus:ring-[#9A3412] cursor-pointer"
            >
              <option value="recent">Sort: Recent</option>
              <option value="title">Sort: Title</option>
              <option value="progress">Sort: Progress</option>
            </select>

            <button
              type="button"
              onClick={onToggleUiTheme}
              aria-label={uiTheme === 'dark' ? 'Switch to paper light mode' : 'Switch to dark mode'}
              className="inline-flex items-center gap-2 px-3 py-2 text-sm rounded-lg bg-[#F3EFE6] dark:bg-[#171A1F] border border-[#E5DEC9] dark:border-stone-800 text-[#1C1917] dark:text-[#EDEAE4] hover:border-[#9A3412] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {uiTheme === 'dark' ? (
                <>
                  <Sun className="w-4 h-4 text-amber-400" />
                  <span className="hidden sm:inline">Paper</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-[#78716C]" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Books Grid */}
        {filteredBooks.length === 0 ? (
          <div className="py-16 px-6 text-center border border-dashed border-[#D6CEBE] dark:border-stone-800 rounded-lg bg-[#F3EFE6]/50 dark:bg-[#171A1F]/40">
            <BookOpen className="w-8 h-8 mx-auto text-[#78716C] dark:text-stone-500" />
            <h3 className="mt-3 font-serif text-xl font-medium text-[#1C1917] dark:text-[#EDEAE4]">
              No matching books found
            </h3>
            <p className="mt-1 text-sm text-[#78716C] dark:text-stone-400 max-w-md mx-auto">
              Try clearing your shelf filter or search query to browse SGSS Editions.
            </p>
            <div className="mt-5 flex items-center justify-center">
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setSearchQuery('');
                }}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-[#D6CEBE] dark:border-stone-700 text-[#1C1917] dark:text-[#EDEAE4] hover:bg-[#EAE4D7] dark:hover:bg-stone-800 transition-colors cursor-pointer"
              >
                Show All Books
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-6 gap-y-10">
            {filteredBooks.map((book) => {
              const pct = Math.round(book.progress * 100);
              const isAmazonBook = Boolean(book.amazonUrl);
              return (
                <article key={book.id} className="group flex flex-col">
                  <div className="relative">
                    {isAmazonBook ? (
                      <a
                        href={book.amazonUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Buy ${book.title} from Amazon`}
                        className="w-full text-left block cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412] rounded-md"
                      >
                        <BookCover book={book} />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenBook(book)}
                        className="w-full text-left block cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412] rounded-md"
                      >
                        <BookCover book={book} />
                      </button>
                    )}

                    <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(book.id)}
                        aria-label={book.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                        className="p-1.5 rounded-md bg-[#FBF9F5]/90 dark:bg-stone-900/90 border border-[#E5DEC9] dark:border-stone-700 text-[#1C1917] dark:text-[#EDEAE4] hover:text-[#9A3412] transition-colors cursor-pointer"
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${
                            book.isFavorite
                              ? 'fill-[#9A3412] text-[#9A3412] dark:fill-amber-400 dark:text-amber-400'
                              : ''
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 h-0.5 w-full bg-[#E5DEC9] dark:bg-stone-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#9A3412] dark:bg-amber-500 transition-all"
                      style={{ width: `${isAmazonBook ? 100 : pct}%` }}
                    />
                  </div>

                  {isAmazonBook ? (
                    <a
                      href={book.amazonUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2.5 text-left cursor-pointer focus-visible:outline-none"
                    >
                      <h3 className="font-serif text-base font-medium text-[#1C1917] dark:text-[#EDEAE4] leading-snug line-clamp-2 group-hover:text-[#9A3412] dark:group-hover:text-amber-400 transition-colors">
                        {book.title}
                      </h3>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenBook(book)}
                      className="mt-2.5 text-left cursor-pointer focus-visible:outline-none"
                    >
                      <h3 className="font-serif text-base font-medium text-[#1C1917] dark:text-[#EDEAE4] leading-snug line-clamp-2 group-hover:text-[#9A3412] dark:group-hover:text-amber-400 transition-colors">
                        {book.title}
                      </h3>
                    </button>
                  )}

                  <p className="mt-0.5 text-xs text-[#78716C] dark:text-stone-400 truncate">
                    {book.author}
                  </p>

                  {isAmazonBook ? (
                    <a
                      href={book.amazonUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#9A3412] dark:text-amber-400 hover:underline"
                    >
                      <span>Buy this book from Amazon</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ) : (
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-[#78716C] dark:text-stone-500 tabular-nums">
                      <span>{book.publisher || 'SGSS Editions'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{pct > 0 ? `${pct}% read` : book.year || 'Unread'}</span>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};

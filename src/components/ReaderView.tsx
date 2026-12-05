import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Highlighter,
  List,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Search,
  Settings2,
  Square,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  BookBookmark,
  BookHighlight,
  BookRecord,
  HighlightColor,
  ReaderSettings,
  ReaderThemeId,
} from '../types/books';
import { READER_THEMES } from '../data/catalog';
import { getBookBlob } from '../services/bookStorage';
import { manuscriptToFb2File } from '../services/manuscriptFormatter';

interface TocItem {
  label: string;
  href: string;
  subitems?: TocItem[];
}

interface SearchMatch {
  cfi: string;
  excerpt: string;
  chapterLabel?: string;
}

interface SelectionDraft {
  cfi: string;
  text: string;
  top: number;
  left: number;
}

interface ActiveAnnotationPopover {
  highlight: BookHighlight;
  top: number;
  left: number;
}

interface ReaderViewProps {
  book: BookRecord;
  initialTarget?: string;
  settings: ReaderSettings;
  highlights: BookHighlight[];
  bookmarks: BookBookmark[];
  onUpdateSettings: (next: ReaderSettings) => void;
  onUpdateBookProgress: (
    bookId: string,
    patch: Partial<Pick<BookRecord, 'progress' | 'lastCfi' | 'currentChapter' | 'shelf' | 'lastReadAt'>>
  ) => void;
  onAddHighlight: (highlight: BookHighlight) => void;
  onUpdateHighlight: (id: string, patch: Partial<BookHighlight>) => void;
  onDeleteHighlight: (id: string) => void;
  onToggleBookmark: (bookmark: BookBookmark) => void;
  onDeleteBookmark: (id: string) => void;
  onClose: () => void;
}

const HIGHLIGHT_HEX: Record<HighlightColor, string> = {
  amber: 'rgba(245, 158, 11, 0.36)',
  sage: 'rgba(34, 197, 94, 0.30)',
  cobalt: 'rgba(59, 130, 246, 0.30)',
  rose: 'rgba(244, 63, 94, 0.30)',
};

const HIGHLIGHT_SWATCH: Record<HighlightColor, string> = {
  amber: '#D97706',
  sage: '#15803D',
  cobalt: '#1D4ED8',
  rose: '#BE123C',
};

function buildReaderCss(settings: ReaderSettings, themeId: ReaderThemeId): string {
  const theme = READER_THEMES[themeId] || READER_THEMES.paper;
  const fontStack =
    settings.fontFamily === 'serif'
      ? "'Source Serif 4', Georgia, Cambria, 'Times New Roman', serif"
      : settings.fontFamily === 'mono'
      ? "'JetBrains Mono', ui-monospace, monospace"
      : "'Plus Jakarta Sans', system-ui, sans-serif";

  return `
    @namespace epub "http://www.idpf.org/2007/ops";
    html, body {
      background-color: ${theme.bg} !important;
      color: ${theme.fg} !important;
      font-family: ${fontStack} !important;
      font-size: ${settings.fontSize}px !important;
    }
    body, p, li, blockquote, dd, span, div {
      color: inherit;
    }
    p, li, blockquote, dd {
      line-height: ${settings.lineHeight} !important;
      text-align: ${settings.justify ? 'justify' : 'start'};
      -webkit-hyphens: ${settings.hyphenate ? 'auto' : 'manual'};
      hyphens: ${settings.hyphenate ? 'auto' : 'manual'};
      widows: 2;
      orphans: 2;
    }
    a:link, a:visited {
      color: ${theme.link} !important;
    }
    h1, h2, h3, h4 {
      font-family: 'Fraunces', ${fontStack} !important;
      color: ${theme.fg} !important;
    }
    img, svg {
      max-width: 100%;
    }
    pre {
      white-space: pre-wrap !important;
    }
    aside[epub|type~="endnote"],
    aside[epub|type~="footnote"],
    aside[epub|type~="note"],
    aside[epub|type~="rearnote"] {
      display: none;
    }
  `;
}

export const ReaderView: React.FC<ReaderViewProps> = ({
  book,
  initialTarget,
  settings,
  highlights,
  bookmarks,
  onUpdateSettings,
  onUpdateBookProgress,
  onAddHighlight,
  onUpdateHighlight,
  onDeleteHighlight,
  onToggleBookmark,
  onDeleteBookmark,
  onClose,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<any>(null);
  const overlayerRef = useRef<any>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [toc, setToc] = useState<TocItem[]>([]);
  const [activeChapterHref, setActiveChapterHref] = useState<string>('');
  const [currentChapterTitle, setCurrentChapterTitle] = useState<string>(
    book.currentChapter || book.title
  );
  const [fraction, setFraction] = useState<number>(book.progress || 0);
  const [currentCfi, setCurrentCfi] = useState<string>(book.lastCfi || '');
  const [locationLabel, setLocationLabel] = useState<string>('');

  // Side drawers & popovers
  const [activeDrawer, setActiveDrawer] = useState<'none' | 'toc' | 'search' | 'appearance'>('none');
  const [tocTab, setTocTab] = useState<'contents' | 'highlights' | 'bookmarks'>('contents');
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Search state
  const [searchInput, setSearchInput] = useState('');
  const [searchResults, setSearchResults] = useState<SearchMatch[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Selection highlight draft & note editor
  const [selectionDraft, setSelectionDraft] = useState<SelectionDraft | null>(null);
  const [draftNote, setDraftNote] = useState('');
  const [activeAnnotation, setActiveAnnotation] = useState<ActiveAnnotationPopover | null>(null);

  // Read Aloud (Web Speech API)
  const [ttsState, setTtsState] = useState<'idle' | 'speaking' | 'paused'>('idle');
  const ttsSentencesRef = useRef<string[]>([]);
  const ttsIndexRef = useRef<number>(0);

  const bookHighlights = useMemo(
    () => highlights.filter((h) => h.bookId === book.id),
    [highlights, book.id]
  );
  const bookBookmarks = useMemo(
    () => bookmarks.filter((b) => b.bookId === book.id),
    [bookmarks, book.id]
  );

  const isCurrentBookmarked = useMemo(
    () => Boolean(currentCfi && bookBookmarks.some((bm) => bm.cfi === currentCfi)),
    [bookBookmarks, currentCfi]
  );

  const theme = READER_THEMES[settings.theme] || READER_THEMES.paper;

  const highlightsRef = useRef<BookHighlight[]>(bookHighlights);
  useEffect(() => {
    highlightsRef.current = bookHighlights;
  }, [bookHighlights]);

  const currentChapterRef = useRef<string>(currentChapterTitle);
  useEffect(() => {
    currentChapterRef.current = currentChapterTitle;
  }, [currentChapterTitle]);

  const applyRendererSettings = useCallback(
    (view: any, nextSettings: ReaderSettings) => {
      if (!view?.renderer) return;
      view.renderer.setAttribute('flow', nextSettings.layout);
      view.renderer.setAttribute(
        'max-column-count',
        nextSettings.columns === 'single' ? '1' : '2'
      );
      view.renderer.setAttribute('max-inline-size', `${nextSettings.maxWidth}px`);
      view.renderer.setAttribute('margin', `${nextSettings.margin}px`);
      view.renderer.setAttribute('gap', '7%');
      view.renderer.setStyles?.(buildReaderCss(nextSettings, nextSettings.theme));
    },
    []
  );

  // Re-apply styling whenever reader settings change
  useEffect(() => {
    if (viewRef.current) {
      applyRendererSettings(viewRef.current, settings);
    }
  }, [settings, applyRendererSettings]);

  // Stop speech synthesis on unmount or book change
  const stopTts = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setTtsState('idle');
    ttsSentencesRef.current = [];
    ttsIndexRef.current = 0;
  }, []);

  useEffect(() => {
    return () => {
      stopTts();
    };
  }, [stopTts]);

  // Initialize foliate-view and open book
  useEffect(() => {
    let cancelled = false;

    if (typeof (Promise as any).withResolvers === 'undefined') {
      (Promise as any).withResolvers = function <T>() {
        let resolve!: (value: T | PromiseLike<T>) => void;
        let reject!: (reason?: unknown) => void;
        const promise = new Promise<T>((res, rej) => {
          resolve = res;
          reject = rej;
        });
        return { promise, resolve, reject };
      };
    }

    async function mountBook() {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        await import('../foliate-js/view.js');
        const { Overlayer } = await import('../foliate-js/overlayer.js');
        overlayerRef.current = Overlayer;

        if (cancelled || !containerRef.current) return;

        // Clear any previous view
        containerRef.current.innerHTML = '';
        const view = document.createElement('foliate-view') as any;
        view.style.width = '100%';
        view.style.height = '100%';
        containerRef.current.appendChild(view);
        viewRef.current = view;

        let source: File | string | undefined = book.bookUrl;
        if (book.manuscriptUrl || book.format === 'TXT' || book.bookUrl?.endsWith('.txt')) {
          let manuscriptTxt = '';
          if (book.manuscriptUrl) {
            try {
              const apiRes = await fetch(book.manuscriptUrl);
              if (apiRes.ok) {
                const ct = apiRes.headers.get('content-type') || '';
                if (ct.includes('application/json')) {
                  const data = await apiRes.json();
                  if (typeof data?.manuscriptTxt === 'string') {
                    manuscriptTxt = data.manuscriptTxt;
                  }
                } else {
                  manuscriptTxt = await apiRes.text();
                }
              }
            } catch {}
          }
          if (!manuscriptTxt && book.bookUrl) {
            const fallbackRes = await fetch(book.bookUrl);
            if (!fallbackRes.ok) {
              throw new Error('Unable to load book manuscript.');
            }
            manuscriptTxt = await fallbackRes.text();
          }
          if (!manuscriptTxt) {
            throw new Error('Book manuscript is currently unavailable.');
          }
          let coverBase64: string | null = null;
          if (book.coverUrl) {
            try {
              const imgRes = await fetch(book.coverUrl);
              if (imgRes.ok) {
                const buf = await imgRes.arrayBuffer();
                const bytes = new Uint8Array(buf);
                let binary = '';
                for (let idx = 0; idx < bytes.length; idx++) {
                  binary += String.fromCharCode(bytes[idx]);
                }
                coverBase64 = btoa(binary);
              }
            } catch {}
          }
          source = manuscriptToFb2File(manuscriptTxt, book, coverBase64);
        } else if (!book.isBuiltIn) {
          const blob = await getBookBlob(book.id);
          if (!blob) {
            throw new Error('Book file not found in local IndexedDB storage.');
          }
          const ext = book.format.toLowerCase();
          source = new File([blob], `${book.title}.${ext === 'txt' ? 'fb2' : ext}`, {
            type: blob.type,
          });
        }
        if (!source) {
          throw new Error('No book source available.');
        }

        await view.open(source);
        if (cancelled) {
          view.close?.();
          return;
        }

        view.book?.transformTarget?.addEventListener('data', ({ detail }: any) => {
          detail.data = Promise.resolve(detail.data).catch(() => '');
        });

        applyRendererSettings(view, settings);

        // Set TOC
        if (Array.isArray(view.book?.toc)) {
          setToc(view.book.toc);
        }

        // Attach event listeners
        view.addEventListener('relocate', ({ detail }: any) => {
          const frac = typeof detail.fraction === 'number' ? detail.fraction : 0;
          setFraction(frac);
          if (detail.cfi) setCurrentCfi(detail.cfi);
          if (detail.tocItem?.href) setActiveChapterHref(detail.tocItem.href);
          if (detail.tocItem?.label) setCurrentChapterTitle(detail.tocItem.label);

          const locStr = detail.pageItem?.label
            ? `Page ${detail.pageItem.label}`
            : detail.location?.current != null && detail.location?.total
            ? `Loc ${detail.location.current} / ${detail.location.total}`
            : '';
          setLocationLabel(locStr);

          onUpdateBookProgress(book.id, {
            progress: frac,
            lastCfi: detail.cfi || book.lastCfi,
            currentChapter: detail.tocItem?.label || currentChapterRef.current,
            shelf: frac >= 0.98 ? 'finished' : 'reading',
            lastReadAt: new Date().toISOString(),
          });
        });

        // Draw saved highlights when sections render
        view.addEventListener('create-overlay', ({ detail }: any) => {
          for (const h of highlightsRef.current) {
            try {
              const resolved = view.resolveCFI?.(h.cfi);
              if (resolved && resolved.index === detail.index) {
                view.addAnnotation({ value: h.cfi, color: h.color });
              }
            } catch {
              // ignore non-matching CFI
            }
          }
        });

        view.addEventListener('draw-annotation', ({ detail }: any) => {
          const { draw, annotation } = detail;
          const colorKey = (annotation.color as HighlightColor) || 'amber';
          if (String(annotation.value || '').startsWith('foliate-search:')) {
            draw(Overlayer.outline, { color: '#9A3412' });
          } else {
            draw(Overlayer.highlight, {
              color: HIGHLIGHT_HEX[colorKey] || HIGHLIGHT_HEX.amber,
            });
          }
        });

        view.addEventListener('show-annotation', ({ detail }: any) => {
          const matched = highlightsRef.current.find((h) => h.cfi === detail.value);
          if (!matched) return;
          const rect = detail.range?.getBoundingClientRect?.();
          const iframeEl = view.renderer?.getContents?.()?.[0]?.doc?.defaultView?.frameElement;
          const frameRect = iframeEl?.getBoundingClientRect?.() || { top: 80, left: 100 };
          setSelectionDraft(null);
          setActiveAnnotation({
            highlight: matched,
            top: Math.max(76, frameRect.top + (rect?.top ?? 100) - 10),
            left: Math.min(
              window.innerWidth - 280,
              Math.max(24, frameRect.left + (rect?.left ?? 120))
            ),
          });
        });

        view.addEventListener('load', ({ detail }: any) => {
          const { doc, index } = detail;
          if (!doc) return;

          doc.addEventListener('keydown', (ev: KeyboardEvent) => {
            if (ev.key === 'ArrowLeft') {
              ev.preventDefault();
              view.goLeft();
            } else if (ev.key === 'ArrowRight') {
              ev.preventDefault();
              view.goRight();
            }
          });

          // Handle text selection for highlights
          const handleSelection = () => {
            const sel = doc.defaultView?.getSelection?.();
            if (!sel || sel.isCollapsed || !sel.toString().trim()) {
              return;
            }
            const text = sel.toString().trim();
            if (text.length < 2) return;
            const range = sel.getRangeAt(0);
            const cfi = view.getCFI?.(index, range);
            if (!cfi) return;
            const rect = range.getBoundingClientRect();
            const frameEl = doc.defaultView?.frameElement;
            const frameRect = frameEl?.getBoundingClientRect?.() || { top: 80, left: 100 };
            setActiveAnnotation(null);
            setDraftNote('');
            setSelectionDraft({
              cfi,
              text: text.slice(0, 600),
              top: Math.max(76, frameRect.top + rect.top - 52),
              left: Math.min(
                window.innerWidth - 320,
                Math.max(20, frameRect.left + rect.left)
              ),
            });
          };

          doc.addEventListener('mouseup', () => setTimeout(handleSelection, 20));
          doc.addEventListener('touchend', () => setTimeout(handleSelection, 60));
          doc.addEventListener('mousedown', () => {
            setSelectionDraft(null);
            setActiveAnnotation(null);
          });
        });

        // Navigate to initial target or saved CFI or first page
        const target = initialTarget || book.lastCfi;
        if (target) {
          await view.goTo(target);
        } else {
          await view.renderer.next();
        }

        // Apply existing highlights after initial load
        for (const h of highlightsRef.current) {
          view.addAnnotation?.({ value: h.cfi, color: h.color }).catch?.(() => {});
        }

        if (!cancelled) setIsLoading(false);
      } catch (err: any) {
        console.error('ReaderView error:', err);
        if (!cancelled) {
          setErrorMsg(err?.message || 'Unable to open this edition.');
          setIsLoading(false);
        }
      }
    }

    mountBook();

    return () => {
      cancelled = true;
      try {
        viewRef.current?.clearSearch?.();
        viewRef.current?.close?.();
      } catch {}
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id, initialTarget]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        viewRef.current?.goLeft?.();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        viewRef.current?.goRight?.();
      } else if (e.key === 'Escape') {
        if (activeDrawer !== 'none') setActiveDrawer('none');
        else if (selectionDraft) setSelectionDraft(null);
        else if (activeAnnotation) setActiveAnnotation(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDrawer, selectionDraft, activeAnnotation]);

  const handleSaveHighlight = (color: HighlightColor) => {
    if (!selectionDraft) return;
    const item: BookHighlight = {
      id: `hl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      bookId: book.id,
      cfi: selectionDraft.cfi,
      text: selectionDraft.text,
      note: draftNote.trim() || undefined,
      color,
      chapterTitle: currentChapterTitle,
      createdAt: new Date().toISOString(),
    };
    onAddHighlight(item);
    viewRef.current?.addAnnotation?.({ value: item.cfi, color: item.color });
    viewRef.current?.deselect?.();
    setSelectionDraft(null);
    setDraftNote('');
  };

  const handleRemoveHighlight = (item: BookHighlight) => {
    onDeleteHighlight(item.id);
    viewRef.current?.deleteAnnotation?.({ value: item.cfi });
    setActiveAnnotation(null);
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = searchInput.trim();
    if (!query || !viewRef.current) return;
    setIsSearching(true);
    setSearchResults([]);
    const found: SearchMatch[] = [];
    try {
      for await (const res of viewRef.current.search({ query })) {
        if (res === 'done') break;
        if (res?.subitems) {
          for (const sub of res.subitems) {
            const excerpt =
              typeof sub.excerpt === 'string'
                ? sub.excerpt
                : `${sub.excerpt?.pre || ''}${sub.excerpt?.match || ''}${sub.excerpt?.post || ''}`;
            found.push({
              cfi: sub.cfi,
              excerpt: excerpt.trim(),
              chapterLabel: res.label || 'Section',
            });
          }
          setSearchResults([...found]);
        } else if (res?.cfi) {
          const excerpt =
            typeof res.excerpt === 'string'
              ? res.excerpt
              : `${res.excerpt?.pre || ''}${res.excerpt?.match || ''}${res.excerpt?.post || ''}`;
          found.push({ cfi: res.cfi, excerpt: excerpt.trim() });
          setSearchResults([...found]);
        }
      }
    } catch (err) {
      console.error('Search error:', err);
    } finally {
      setIsSearching(false);
    }
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const speakNextSentence = useCallback(
    (rate: number) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const list = ttsSentencesRef.current;
      const idx = ttsIndexRef.current;
      if (idx >= list.length) {
        setTtsState('idle');
        return;
      }
      const utter = new SpeechSynthesisUtterance(list[idx]);
      utter.rate = rate;
      utter.onend = () => {
        ttsIndexRef.current += 1;
        if (ttsIndexRef.current < ttsSentencesRef.current.length) {
          speakNextSentence(rate);
        } else {
          setTtsState('idle');
        }
      };
      utter.onerror = () => setTtsState('idle');
      window.speechSynthesis.speak(utter);
    },
    []
  );

  const handleToggleTts = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (ttsState === 'speaking') {
      window.speechSynthesis.pause();
      setTtsState('paused');
      return;
    }
    if (ttsState === 'paused') {
      window.speechSynthesis.resume();
      setTtsState('speaking');
      return;
    }

    const doc = viewRef.current?.renderer?.getContents?.()?.[0]?.doc;
    const rawText = doc?.body?.innerText?.trim() || '';
    if (!rawText) return;
    const sentences = rawText
      .split(/(?<=[.!?])\s+/)
      .map((s: string) => s.trim())
      .filter((s: string) => s.length > 2);

    if (sentences.length === 0) return;
    window.speechSynthesis.cancel();
    ttsSentencesRef.current = sentences;
    ttsIndexRef.current = 0;
    setTtsState('speaking');
    speakNextSentence(settings.ttsRate);
  };

  const handleBookmarkClick = () => {
    if (!currentCfi) return;
    onToggleBookmark({
      id: `bm_${Date.now()}`,
      bookId: book.id,
      cfi: currentCfi,
      label: currentChapterTitle || `Section ${Math.round(fraction * 100)}%`,
      progress: fraction,
      createdAt: new Date().toISOString(),
    });
  };

  const renderTocItems = (items: TocItem[], depth = 0): React.ReactNode => {
    return items.map((item, idx) => {
      const isActive = item.href && activeChapterHref === item.href;
      return (
        <div key={`${item.href}-${idx}`}>
          <button
            type="button"
            onClick={() => {
              viewRef.current?.goTo?.(item.href);
              setActiveDrawer('none');
            }}
            style={{ paddingLeft: `${12 + depth * 14}px` }}
            className={`w-full text-left py-2 pr-3 text-sm rounded-md transition-colors cursor-pointer ${
              isActive
                ? 'font-semibold text-[#9A3412] dark:text-amber-400 bg-black/5 dark:bg-white/5'
                : 'opacity-80 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            <span className="line-clamp-2">{item.label}</span>
          </button>
          {item.subitems && item.subitems.length > 0 && renderTocItems(item.subitems, depth + 1)}
        </div>
      );
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col select-none"
      style={{ backgroundColor: theme.bg, color: theme.fg }}
    >
      {/* Top Reader Toolbar */}
      <header
        className="h-14 px-4 sm:px-6 flex items-center justify-between gap-4 border-b shrink-0"
        style={{ borderColor: theme.border, backgroundColor: theme.bg }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              stopTts();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-sm font-medium rounded-md hover:bg-black/5 dark:hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Library</span>
          </button>

          <div className="h-4 w-px opacity-25 bg-current shrink-0" aria-hidden="true" />

          <div className="min-w-0">
            <h1 className="font-serif text-sm sm:text-base font-medium truncate">
              {book.title}
            </h1>
            <p className="text-xs truncate" style={{ color: theme.muted }}>
              {currentChapterTitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveDrawer(activeDrawer === 'toc' ? 'none' : 'toc')}
            title="Table of Contents & Annotations"
            aria-label="Table of Contents"
            className={`p-2 rounded-md transition-colors cursor-pointer ${
              activeDrawer === 'toc' ? 'bg-black/10 dark:bg-white/10' : 'hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            <List className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setActiveDrawer(activeDrawer === 'search' ? 'none' : 'search')}
            title="Search in book"
            aria-label="Search in book"
            className={`p-2 rounded-md transition-colors cursor-pointer ${
              activeDrawer === 'search' ? 'bg-black/10 dark:bg-white/10' : 'hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleToggleTts}
            title={ttsState === 'speaking' ? 'Pause Read Aloud' : 'Read Aloud'}
            aria-label="Read Aloud"
            className={`inline-flex items-center gap-1 p-2 rounded-md transition-colors cursor-pointer ${
              ttsState !== 'idle' ? 'bg-black/10 dark:bg-white/10' : 'hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            {ttsState === 'speaking' ? (
              <Pause className="w-4 h-4" />
            ) : ttsState === 'paused' ? (
              <Play className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>

          {ttsState !== 'idle' && (
            <button
              type="button"
              onClick={stopTts}
              title="Stop Read Aloud"
              aria-label="Stop Read Aloud"
              className="p-2 rounded-md hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={handleBookmarkClick}
            title={isCurrentBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
            aria-label="Toggle bookmark"
            className="p-2 rounded-md hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            <Bookmark
              className={`w-4 h-4 ${isCurrentBookmarked ? 'fill-current' : ''}`}
              style={isCurrentBookmarked ? { color: theme.link } : undefined}
            />
          </button>

          <button
            type="button"
            onClick={() => setActiveDrawer(activeDrawer === 'appearance' ? 'none' : 'appearance')}
            title="Typography & Theme"
            aria-label="Typography & Theme"
            className={`p-2 rounded-md transition-colors cursor-pointer ${
              activeDrawer === 'appearance'
                ? 'bg-black/10 dark:bg-white/10'
                : 'hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            <Settings2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleToggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            aria-label="Toggle fullscreen"
            className="hidden sm:inline-flex p-2 rounded-md hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Reading Canvas */}
      <div className="relative flex-1 min-h-0 flex items-stretch overflow-hidden">
        {/* Left page turn trigger */}
        {settings.layout === 'paginated' && !isLoading && !errorMsg && (
          <button
            type="button"
            onClick={() => viewRef.current?.goLeft?.()}
            aria-label="Previous page"
            className="hidden md:flex w-14 shrink-0 items-center justify-center opacity-25 hover:opacity-100 transition-opacity cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        <div className="relative flex-1 min-w-0 h-full">
          <div ref={containerRef} className="w-full h-full" />

          {isLoading && (
            <div
              className="absolute inset-0 flex flex-col items-center justify-center gap-3"
              style={{ backgroundColor: theme.bg }}
            >
              <div className="w-7 h-7 border-2 border-current border-t-transparent rounded-full animate-spin opacity-60" />
              <p className="text-sm font-serif" style={{ color: theme.muted }}>
                Typesetting “{book.title}”…
              </p>
            </div>
          )}

          {errorMsg && (
            <div
              className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center"
              style={{ backgroundColor: theme.bg }}
            >
              <p className="font-serif text-xl font-medium">Unable to open book</p>
              <p className="mt-2 text-sm max-w-md" style={{ color: theme.muted }}>
                {errorMsg}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 px-4 py-2 text-sm font-medium rounded-lg border cursor-pointer"
                style={{ borderColor: theme.border }}
              >
                Return to Library
              </button>
            </div>
          )}
        </div>

        {/* Right page turn trigger */}
        {settings.layout === 'paginated' && !isLoading && !errorMsg && (
          <button
            type="button"
            onClick={() => viewRef.current?.goRight?.()}
            aria-label="Next page"
            className="hidden md:flex w-14 shrink-0 items-center justify-center opacity-25 hover:opacity-100 transition-opacity cursor-pointer"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}

        {/* Text Selection Highlight Popover */}
        {selectionDraft && (
          <div
            className="fixed z-50 w-72 rounded-xl border shadow-xl p-3 space-y-2.5"
            style={{
              top: selectionDraft.top,
              left: selectionDraft.left,
              backgroundColor: theme.surface,
              borderColor: theme.border,
              color: theme.fg,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium">
                <Highlighter className="w-3.5 h-3.5" />
                <span>Highlight Passage</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectionDraft(null)}
                aria-label="Dismiss highlight menu"
                className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <input
              type="text"
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
              placeholder="Optional margin note…"
              className="w-full px-2.5 py-1.5 text-xs rounded-md border focus:outline-none"
              style={{
                backgroundColor: theme.bg,
                borderColor: theme.border,
                color: theme.fg,
              }}
            />

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-2">
                {(['amber', 'sage', 'cobalt', 'rose'] as HighlightColor[]).map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => handleSaveHighlight(color)}
                    aria-label={`Highlight in ${color}`}
                    className="w-6 h-6 rounded-full border border-black/20 hover:scale-110 transition-transform cursor-pointer"
                    style={{ backgroundColor: HIGHLIGHT_SWATCH[color] }}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(selectionDraft.text);
                  setSelectionDraft(null);
                }}
                className="text-xs px-2 py-1 rounded border hover:opacity-80 cursor-pointer"
                style={{ borderColor: theme.border }}
              >
                Copy
              </button>
            </div>
          </div>
        )}

        {/* Active Highlight Popover */}
        {activeAnnotation && (
          <div
            className="fixed z-50 w-72 rounded-xl border shadow-xl p-3.5 space-y-2.5"
            style={{
              top: activeAnnotation.top,
              left: activeAnnotation.left,
              backgroundColor: theme.surface,
              borderColor: theme.border,
              color: theme.fg,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium opacity-75">Saved Highlight</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleRemoveHighlight(activeAnnotation.highlight)}
                  aria-label="Delete highlight"
                  className="p-1 text-red-600 dark:text-red-400 hover:opacity-80 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveAnnotation(null)}
                  aria-label="Close"
                  className="p-1 opacity-60 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <p className="text-xs italic line-clamp-3 opacity-85">
              “{activeAnnotation.highlight.text}”
            </p>
            <textarea
              rows={2}
              value={activeAnnotation.highlight.note || ''}
              onChange={(e) => {
                const updatedNote = e.target.value;
                onUpdateHighlight(activeAnnotation.highlight.id, { note: updatedNote });
                setActiveAnnotation({
                  ...activeAnnotation,
                  highlight: { ...activeAnnotation.highlight, note: updatedNote },
                });
              }}
              placeholder="Add a note to this highlight…"
              className="w-full px-2.5 py-1.5 text-xs rounded-md border focus:outline-none resize-none"
              style={{
                backgroundColor: theme.bg,
                borderColor: theme.border,
                color: theme.fg,
              }}
            />
          </div>
        )}

        {/* Drawer: Table of Contents / Highlights / Bookmarks */}
        {activeDrawer === 'toc' && (
          <aside
            aria-label="Table of contents and annotations"
            className="absolute inset-y-0 right-0 z-40 w-80 sm:w-96 border-l shadow-2xl flex flex-col"
            style={{ backgroundColor: theme.surface, borderColor: theme.border }}
          >
            <div
              className="p-4 border-b flex items-center justify-between gap-2"
              style={{ borderColor: theme.border }}
            >
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'contents', label: 'Contents' },
                    { id: 'highlights', label: `Notes (${bookHighlights.length})` },
                    { id: 'bookmarks', label: `Marks (${bookBookmarks.length})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTocTab(t.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                      tocTab === t.id
                        ? 'bg-black/10 dark:bg-white/10'
                        : 'opacity-65 hover:opacity-100'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setActiveDrawer('none')}
                aria-label="Close drawer"
                className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {tocTab === 'contents' &&
                (toc.length > 0 ? (
                  renderTocItems(toc)
                ) : (
                  <p className="p-4 text-xs" style={{ color: theme.muted }}>
                    No table of contents embedded in this edition.
                  </p>
                ))}

              {tocTab === 'highlights' &&
                (bookHighlights.length > 0 ? (
                  bookHighlights.map((h) => (
                    <div
                      key={h.id}
                      className="p-3 rounded-lg border space-y-1.5"
                      style={{ backgroundColor: theme.bg, borderColor: theme.border }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-xs"
                          style={{ backgroundColor: HIGHLIGHT_SWATCH[h.color] }}
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveHighlight(h)}
                          aria-label="Delete highlight"
                          className="opacity-60 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          viewRef.current?.goTo?.(h.cfi);
                          setActiveDrawer('none');
                        }}
                        className="text-left text-xs italic line-clamp-3 hover:underline cursor-pointer"
                      >
                        “{h.text}”
                      </button>
                      {h.note && (
                        <p className="text-xs opacity-80 pt-1 border-t" style={{ borderColor: theme.border }}>
                          {h.note}
                        </p>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="p-4 text-xs" style={{ color: theme.muted }}>
                    Select any text in the book to create a highlight or margin note.
                  </p>
                ))}

              {tocTab === 'bookmarks' &&
                (bookBookmarks.length > 0 ? (
                  bookBookmarks.map((bm) => (
                    <div
                      key={bm.id}
                      className="p-3 rounded-lg border flex items-center justify-between gap-2"
                      style={{ backgroundColor: theme.bg, borderColor: theme.border }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          viewRef.current?.goTo?.(bm.cfi);
                          setActiveDrawer('none');
                        }}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="text-xs font-medium truncate">{bm.label}</div>
                        <div className="text-[11px] tabular-nums" style={{ color: theme.muted }}>
                          {Math.round(bm.progress * 100)}% read
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBookmark(bm.id)}
                        aria-label="Delete bookmark"
                        className="opacity-60 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="p-4 text-xs" style={{ color: theme.muted }}>
                    No bookmarks added for this book yet.
                  </p>
                ))}
            </div>
          </aside>
        )}

        {/* Drawer: Search */}
        {activeDrawer === 'search' && (
          <aside
            aria-label="Search inside book"
            className="absolute inset-y-0 right-0 z-40 w-80 sm:w-96 border-l shadow-2xl flex flex-col"
            style={{ backgroundColor: theme.surface, borderColor: theme.border }}
          >
            <div
              className="p-4 border-b flex items-center justify-between gap-2"
              style={{ borderColor: theme.border }}
            >
              <span className="text-sm font-medium">Search Book</span>
              <button
                type="button"
                onClick={() => {
                  viewRef.current?.clearSearch?.();
                  setActiveDrawer('none');
                }}
                aria-label="Close search"
                className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSearchSubmit}
              className="p-3 border-b flex gap-2"
              style={{ borderColor: theme.border }}
            >
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Find phrase or keyword…"
                autoFocus
                className="flex-1 px-3 py-1.5 text-sm rounded-md border focus:outline-none"
                style={{
                  backgroundColor: theme.bg,
                  borderColor: theme.border,
                  color: theme.fg,
                }}
              />
              <button
                type="submit"
                disabled={isSearching}
                className="px-3 py-1.5 text-xs font-medium rounded-md border cursor-pointer"
                style={{ borderColor: theme.border, backgroundColor: theme.bg }}
              >
                {isSearching ? '…' : 'Find'}
              </button>
            </form>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {searchResults.length === 0 && !isSearching && (
                <p className="p-3 text-xs" style={{ color: theme.muted }}>
                  Enter a word or phrase to search every chapter.
                </p>
              )}
              {searchResults.map((match, i) => (
                <button
                  key={`${match.cfi}-${i}`}
                  type="button"
                  onClick={() => viewRef.current?.goTo?.(match.cfi)}
                  className="w-full text-left p-3 rounded-lg border hover:opacity-90 transition-opacity cursor-pointer"
                  style={{ backgroundColor: theme.bg, borderColor: theme.border }}
                >
                  {match.chapterLabel && (
                    <div className="text-[11px] font-medium mb-1" style={{ color: theme.link }}>
                      {match.chapterLabel}
                    </div>
                  )}
                  <p className="text-xs leading-relaxed line-clamp-3">{match.excerpt}</p>
                </button>
              ))}
            </div>
          </aside>
        )}

        {/* Drawer: Typography & Theme */}
        {activeDrawer === 'appearance' && (
          <aside
            aria-label="Typography and theme settings"
            className="absolute inset-y-0 right-0 z-40 w-80 sm:w-96 border-l shadow-2xl flex flex-col overflow-y-auto"
            style={{ backgroundColor: theme.surface, borderColor: theme.border }}
          >
            <div
              className="p-4 border-b flex items-center justify-between"
              style={{ borderColor: theme.border }}
            >
              <span className="text-sm font-medium">Typography & Theme</span>
              <button
                type="button"
                onClick={() => setActiveDrawer('none')}
                aria-label="Close appearance drawer"
                className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-6 text-sm">
              {/* Surface Themes */}
              <div className="space-y-2.5">
                <label className="text-xs font-medium uppercase tracking-wider opacity-70">
                  Reading Surface
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {Object.values(READER_THEMES).map((preset) => {
                    const active = settings.theme === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => onUpdateSettings({ ...settings, theme: preset.id })}
                        title={preset.label}
                        className={`h-10 rounded-lg border-2 flex items-center justify-center text-xs font-serif transition-transform cursor-pointer ${
                          active ? 'scale-105' : 'opacity-80 hover:opacity-100'
                        }`}
                        style={{
                          backgroundColor: preset.bg,
                          color: preset.fg,
                          borderColor: active ? preset.link : preset.border,
                        }}
                      >
                        Aa
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Layout Flow */}
              <div className="space-y-2">
                <label className="text-xs font-medium uppercase tracking-wider opacity-70">
                  Reading Flow
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'paginated', label: 'Paginated' },
                      { id: 'scrolled', label: 'Scrolled' },
                    ] as const
                  ).map((flow) => (
                    <button
                      key={flow.id}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, layout: flow.id })}
                      className={`py-2 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                        settings.layout === flow.id ? 'font-semibold' : 'opacity-70'
                      }`}
                      style={{
                        backgroundColor: settings.layout === flow.id ? theme.bg : 'transparent',
                        borderColor: settings.layout === flow.id ? theme.link : theme.border,
                      }}
                    >
                      {flow.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Spread Columns */}
              {settings.layout === 'paginated' && (
                <div className="space-y-2">
                  <label className="text-xs font-medium uppercase tracking-wider opacity-70">
                    Columns
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'auto', label: 'Two-Page Spread' },
                        { id: 'single', label: 'Single Column' },
                      ] as const
                    ).map((col) => (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => onUpdateSettings({ ...settings, columns: col.id })}
                        className={`py-2 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                          settings.columns === col.id ? 'font-semibold' : 'opacity-70'
                        }`}
                        style={{
                          backgroundColor: settings.columns === col.id ? theme.bg : 'transparent',
                          borderColor: settings.columns === col.id ? theme.link : theme.border,
                        }}
                      >
                        {col.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Typeface */}
              <div className="space-y-2">
                <label className="text-xs font-medium uppercase tracking-wider opacity-70">
                  Typeface
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'serif', label: 'Serif' },
                      { id: 'sans', label: 'Sans' },
                      { id: 'mono', label: 'Mono' },
                    ] as const
                  ).map((font) => (
                    <button
                      key={font.id}
                      type="button"
                      onClick={() => onUpdateSettings({ ...settings, fontFamily: font.id })}
                      className={`py-2 px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                        settings.fontFamily === font.id ? 'font-semibold' : 'opacity-70'
                      }`}
                      style={{
                        backgroundColor: settings.fontFamily === font.id ? theme.bg : 'transparent',
                        borderColor: settings.fontFamily === font.id ? theme.link : theme.border,
                      }}
                    >
                      {font.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Font Size */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="uppercase tracking-wider opacity-70">Font Size</span>
                  <span className="font-mono tabular-nums">{settings.fontSize}px</span>
                </div>
                <input
                  type="range"
                  min={13}
                  max={28}
                  step={1}
                  value={settings.fontSize}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, fontSize: Number(e.target.value) })
                  }
                  className="w-full accent-[#9A3412] cursor-pointer"
                />
              </div>

              {/* Line Height */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="uppercase tracking-wider opacity-70">Line Spacing</span>
                  <span className="font-mono tabular-nums">{settings.lineHeight.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={1.25}
                  max={2.15}
                  step={0.05}
                  value={settings.lineHeight}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, lineHeight: Number(e.target.value) })
                  }
                  className="w-full accent-[#9A3412] cursor-pointer"
                />
              </div>

              {/* Column Width */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="uppercase tracking-wider opacity-70">Page Measure</span>
                  <span className="font-mono tabular-nums">{settings.maxWidth}px</span>
                </div>
                <input
                  type="range"
                  min={520}
                  max={960}
                  step={20}
                  value={settings.maxWidth}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, maxWidth: Number(e.target.value) })
                  }
                  className="w-full accent-[#9A3412] cursor-pointer"
                />
              </div>

              {/* Read Aloud Speed */}
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="uppercase tracking-wider opacity-70">Speech Rate</span>
                  <span className="font-mono tabular-nums">{settings.ttsRate.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.8}
                  step={0.1}
                  value={settings.ttsRate}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, ttsRate: Number(e.target.value) })
                  }
                  className="w-full accent-[#9A3412] cursor-pointer"
                />
              </div>

              {/* Justify & Hyphenation */}
              <div className="space-y-2.5 pt-2 border-t" style={{ borderColor: theme.border }}>
                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span>Justify Paragraphs</span>
                  <input
                    type="checkbox"
                    checked={settings.justify}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, justify: e.target.checked })
                    }
                    className="accent-[#9A3412]"
                  />
                </label>
                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span>Automatic Hyphenation</span>
                  <input
                    type="checkbox"
                    checked={settings.hyphenate}
                    onChange={(e) =>
                      onUpdateSettings({ ...settings, hyphenate: e.target.checked })
                    }
                    className="accent-[#9A3412]"
                  />
                </label>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Bottom Progress Footer */}
      <footer
        className="h-12 px-4 sm:px-6 border-t flex items-center justify-between gap-4 shrink-0"
        style={{ borderColor: theme.border, backgroundColor: theme.bg }}
      >
        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={() => viewRef.current?.goLeft?.()}
            aria-label="Previous page"
            className="p-1.5 rounded border cursor-pointer"
            style={{ borderColor: theme.border }}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => viewRef.current?.goRight?.()}
            aria-label="Next page"
            className="p-1.5 rounded border cursor-pointer"
            style={{ borderColor: theme.border }}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <input
          type="range"
          min={0}
          max={1}
          step={0.002}
          value={fraction}
          onChange={(e) => {
            const val = parseFloat(e.target.value);
            setFraction(val);
            viewRef.current?.goToFraction?.(val);
          }}
          aria-label="Reading progress scrubber"
          className="flex-1 h-1.5 accent-[#9A3412] cursor-pointer"
        />

        <div
          className="text-xs font-mono tabular-nums whitespace-nowrap shrink-0"
          style={{ color: theme.muted }}
        >
          {Math.round(fraction * 100)}%
          {locationLabel ? ` · ${locationLabel}` : ''}
        </div>
      </footer>
    </div>
  );
};

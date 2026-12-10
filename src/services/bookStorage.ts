import {
  BookBookmark,
  BookHighlight,
  BookRecord,
  ReaderSettings,
} from '../types/books';
import { DEFAULT_READER_SETTINGS, STARTER_CATALOG } from '../data/catalog';

const DB_NAME = 'youbooks_library_db';
const DB_VERSION = 1;
const STORE_FILES = 'book_files';

const KEY_BOOKS = 'youbooks_sgss_books_v2';
const KEY_LEGACY_BOOKS = 'youbooks_books_v1';
const KEY_HIGHLIGHTS = 'youbooks_highlights_v1';
const KEY_BOOKMARKS = 'youbooks_bookmarks_v1';
const KEY_SETTINGS = 'youbooks_reader_settings_v1';
const KEY_UI_THEME = 'youbooks_ui_theme_v1';
const KEY_READER_ID = 'youbooks_reader_id_v1';

export function getOrCreateReaderId(): string {
  try {
    const existing = localStorage.getItem(KEY_READER_ID);
    if (existing && /^[a-zA-Z0-9_-]{4,80}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `rdr_${crypto.randomUUID().replace(/-/g, '')}`
        : `rdr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(KEY_READER_ID, generated);
    return generated;
  } catch {
    return 'rdr_default_session';
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        db.createObjectStore(STORE_FILES);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getBookBlob(bookId: string): Promise<Blob | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readonly');
    const req = tx.objectStore(STORE_FILES).get(bookId);
    req.onsuccess = () => resolve((req.result as Blob) || null);
    req.onerror = () => reject(req.error);
  });
}

export function loadBooks(): BookRecord[] {
  try {
    localStorage.removeItem(KEY_LEGACY_BOOKS);
  } catch {}

  try {
    const raw = localStorage.getItem(KEY_BOOKS);
    if (!raw) {
      localStorage.setItem(KEY_BOOKS, JSON.stringify(STARTER_CATALOG));
      return STARTER_CATALOG;
    }
    const parsed = JSON.parse(raw) as BookRecord[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(KEY_BOOKS, JSON.stringify(STARTER_CATALOG));
      return STARTER_CATALOG;
    }

    // Keep only authorized SGSS catalog titles and refresh metadata/covers
    const starterById = new Map(STARTER_CATALOG.map((b) => [b.id, b]));
    const existingById = new Map(parsed.map((b) => [b.id, b]));
    const merged: BookRecord[] = STARTER_CATALOG.map((starter) => {
      const saved = existingById.get(starter.id);
      if (!saved) return starter;
      return {
        ...starter,
        progress: typeof saved.progress === 'number' ? saved.progress : 0,
        lastCfi: saved.lastCfi,
        currentChapter: saved.currentChapter,
        shelf: saved.shelf || starter.shelf,
        isFavorite: Boolean(saved.isFavorite),
        lastReadAt: saved.lastReadAt,
      };
    });

    // Preserve any additional RTDB-loaded SGSS books that came from server
    for (const item of parsed) {
      if (!starterById.has(item.id) && item.isBuiltIn && !item.id.startsWith('builtin_')) {
        merged.push(item);
      }
    }

    localStorage.setItem(KEY_BOOKS, JSON.stringify(merged));
    return merged;
  } catch {
    return STARTER_CATALOG;
  }
}

export function saveBooks(books: BookRecord[]): void {
  try {
    localStorage.setItem(KEY_BOOKS, JSON.stringify(books));
  } catch (err) {
    console.error('Failed to persist books:', err);
  }
}

export async function fetchRemoteCatalog(currentBooks: BookRecord[]): Promise<BookRecord[] | null> {
  try {
    const res = await fetch('/api/books');
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data?.books) || data.books.length === 0) return null;

    const currentById = new Map(currentBooks.map((b) => [b.id, b]));
    const starterById = new Map(STARTER_CATALOG.map((b) => [b.id, b]));
    const merged: BookRecord[] = data.books.map((remote: BookRecord) => {
      const local = currentById.get(remote.id);
      const starter = starterById.get(remote.id);
      return {
        ...(starter || {}),
        ...remote,
        coverUrl: starter?.coverUrl || remote.coverUrl,
        manuscriptUrl: (remote.amazonUrl || starter?.amazonUrl) ? undefined : (remote.manuscriptUrl || `/api/books/${remote.id}/manuscript`),
        isBuiltIn: true,
        progress: Math.max(local?.progress || 0, remote.progress || 0),
        lastCfi: local?.lastCfi || remote.lastCfi,
        currentChapter: local?.currentChapter || remote.currentChapter,
        shelf: local?.shelf || remote.shelf || 'reading',
        isFavorite: local?.isFavorite ?? Boolean(remote.isFavorite),
        lastReadAt: local?.lastReadAt || remote.lastReadAt,
      };
    });
    saveBooks(merged);
    return merged;
  } catch {
    return null;
  }
}

export async function fetchRemoteProgress(
  readerId: string
): Promise<Record<string, Partial<BookRecord>> | null> {
  try {
    const res = await fetch(`/api/progress?readerId=${encodeURIComponent(readerId)}`);
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.progress && typeof data.progress === 'object') {
      return data.progress as Record<string, Partial<BookRecord>>;
    }
    return null;
  } catch {
    return null;
  }
}

export async function syncRemoteProgress(
  readerId: string,
  bookId: string,
  patch: Partial<Pick<BookRecord, 'progress' | 'lastCfi' | 'currentChapter' | 'shelf' | 'lastReadAt'>>
): Promise<void> {
  try {
    await fetch('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        readerId,
        bookId,
        progress: patch.progress ?? 0,
        lastCfi: patch.lastCfi ?? '',
        currentChapter: patch.currentChapter ?? '',
        shelf: patch.shelf ?? 'reading',
        lastReadAt: patch.lastReadAt ?? new Date().toISOString(),
      }),
      keepalive: true,
    });
  } catch {}
}

export function loadHighlights(): BookHighlight[] {
  try {
    const raw = localStorage.getItem(KEY_HIGHLIGHTS);
    const parsed = raw ? (JSON.parse(raw) as BookHighlight[]) : [];
    return parsed.filter((h) => !h.bookId.startsWith('builtin_'));
  } catch {
    return [];
  }
}

export function saveHighlights(items: BookHighlight[]): void {
  try {
    localStorage.setItem(KEY_HIGHLIGHTS, JSON.stringify(items));
  } catch (err) {
    console.error('Failed to save highlights:', err);
  }
}

export function loadBookmarks(): BookBookmark[] {
  try {
    const raw = localStorage.getItem(KEY_BOOKMARKS);
    const parsed = raw ? (JSON.parse(raw) as BookBookmark[]) : [];
    return parsed.filter((b) => !b.bookId.startsWith('builtin_'));
  } catch {
    return [];
  }
}

export function saveBookmarks(items: BookBookmark[]): void {
  try {
    localStorage.setItem(KEY_BOOKMARKS, JSON.stringify(items));
  } catch (err) {
    console.error('Failed to save bookmarks:', err);
  }
}

export function loadReaderSettings(): ReaderSettings {
  try {
    const raw = localStorage.getItem(KEY_SETTINGS);
    if (!raw) return DEFAULT_READER_SETTINGS;
    return { ...DEFAULT_READER_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_READER_SETTINGS;
  }
}

export function saveReaderSettings(settings: ReaderSettings): void {
  try {
    localStorage.setItem(KEY_SETTINGS, JSON.stringify(settings));
  } catch (err) {
    console.error('Failed to save reader settings:', err);
  }
}

export function loadUiTheme(): 'light' | 'dark' {
  try {
    const raw = localStorage.getItem(KEY_UI_THEME);
    if (raw === 'dark' || raw === 'light') return raw;
    return 'light';
  } catch {
    return 'light';
  }
}

export function saveUiTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(KEY_UI_THEME, theme);
  } catch {}
}

import {
  BookBookmark,
  BookFormat,
  BookHighlight,
  BookRecord,
  ReaderSettings,
} from '../types/books';
import { DEFAULT_READER_SETTINGS, STARTER_CATALOG } from '../data/catalog';

const DB_NAME = 'youbooks_library_db';
const DB_VERSION = 1;
const STORE_FILES = 'book_files';

const KEY_BOOKS = 'youbooks_books_v1';
const KEY_HIGHLIGHTS = 'youbooks_highlights_v1';
const KEY_BOOKMARKS = 'youbooks_bookmarks_v1';
const KEY_SETTINGS = 'youbooks_reader_settings_v1';
const KEY_UI_THEME = 'youbooks_ui_theme_v1';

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

export async function saveBookBlob(bookId: string, blob: Blob): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readwrite');
    tx.objectStore(STORE_FILES).put(blob, bookId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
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

export async function deleteBookBlob(bookId: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_FILES, 'readwrite');
    tx.objectStore(STORE_FILES).delete(bookId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export function loadBooks(): BookRecord[] {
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
    // Ensure starter catalog covers stay fresh
    const byId = new Map(STARTER_CATALOG.map((b) => [b.id, b]));
    return parsed.map((b) => {
      const starter = byId.get(b.id);
      if (starter) {
        return {
          ...b,
          coverUrl: starter.coverUrl ?? b.coverUrl,
          bookUrl: starter.bookUrl ?? b.bookUrl,
        };
      }
      return b;
    });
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

export function loadHighlights(): BookHighlight[] {
  try {
    const raw = localStorage.getItem(KEY_HIGHLIGHTS);
    return raw ? (JSON.parse(raw) as BookHighlight[]) : [];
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
    return raw ? (JSON.parse(raw) as BookBookmark[]) : [];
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
    return raw === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveUiTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(KEY_UI_THEME, theme);
  } catch {}
}

export function detectFormat(fileName: string): BookFormat {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.epub')) return 'EPUB';
  if (lower.endsWith('.mobi')) return 'MOBI';
  if (lower.endsWith('.azw3') || lower.endsWith('.kf8')) return 'AZW3';
  if (lower.endsWith('.fb2') || lower.endsWith('.fb2.zip') || lower.endsWith('.fbz')) return 'FB2';
  if (lower.endsWith('.cbz')) return 'CBZ';
  if (lower.endsWith('.pdf')) return 'PDF';
  if (lower.endsWith('.txt') || lower.endsWith('.md')) return 'TXT';
  return 'EPUB';
}

function formatLanguageString(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object') {
    const keys = Object.keys(val as Record<string, string>);
    if (keys.length > 0) return (val as Record<string, string>)[keys[0]] || '';
  }
  return '';
}

function formatAuthors(authorVal: unknown): string {
  if (!authorVal) return 'Unknown Author';
  if (typeof authorVal === 'string') return authorVal;
  if (Array.isArray(authorVal)) {
    const names = authorVal
      .map((a) => (typeof a === 'string' ? a : formatLanguageString((a as { name?: unknown })?.name)))
      .filter(Boolean);
    return names.length ? names.join(', ') : 'Unknown Author';
  }
  if (typeof authorVal === 'object') {
    return formatLanguageString((authorVal as { name?: unknown }).name) || 'Unknown Author';
  }
  return 'Unknown Author';
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function wrapTextAsSimpleFb2(title: string, text: string): Blob {
  const escapedTitle = title
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const paragraphs = text
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const safe = p
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\r?\n/g, ' ');
      return `<p>${safe}</p>`;
    })
    .join('\n');

  const fb2 = `<?xml version="1.0" encoding="utf-8"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0">
  <description>
    <title-info>
      <author><first-name>Imported</first-name><last-name>Document</last-name></author>
      <book-title>${escapedTitle}</book-title>
      <lang>en</lang>
    </title-info>
  </description>
  <body>
    <section>
      <title><p>${escapedTitle}</p></title>
      ${paragraphs || '<p></p>'}
    </section>
  </body>
</FictionBook>`;

  return new File([fb2], `${title}.fb2`, { type: 'application/x-fictionbook+xml' });
}

const ACCENT_PALETTE = ['#9A3412', '#1E3A8A', '#14532D', '#78350F', '#5B2333', '#334155'];

export async function importBookFile(file: File): Promise<BookRecord> {
  const format = detectFormat(file.name);
  const baseTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Untitled Book';

  let processFile: File = file;
  if (format === 'TXT') {
    const rawText = await file.text();
    processFile = wrapTextAsSimpleFb2(baseTitle, rawText) as File;
  }

  let title = baseTitle;
  let author = 'Unknown Author';
  let description = `Imported ${format} edition stored locally in your YouBooks library.`;
  let publisher = '';
  let language = 'en';
  let chapterCount = 0;
  let coverUrl: string | undefined;

  try {
    const { makeBook } = await import('../foliate-js/view.js');
    const book: any = await makeBook(processFile);
    if (book?.metadata) {
      title = formatLanguageString(book.metadata.title) || baseTitle;
      author = formatAuthors(book.metadata.author);
      const desc = formatLanguageString(book.metadata.description);
      if (desc) description = desc.replace(/<[^>]+>/g, '').trim().slice(0, 240);
      publisher = formatLanguageString(book.metadata.publisher);
      language = formatLanguageString(book.metadata.language) || 'en';
    }
    if (Array.isArray(book?.sections)) {
      chapterCount = book.sections.length;
    }
    if (typeof book?.getCover === 'function') {
      const coverBlob = await book.getCover();
      if (coverBlob instanceof Blob && coverBlob.size > 0 && coverBlob.size < 2_500_000) {
        coverUrl = await blobToDataUrl(coverBlob);
      }
    }
    book?.destroy?.();
  } catch (err) {
    console.warn('Metadata parse fallback used for imported file:', err);
  }

  const id = `user_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  await saveBookBlob(id, processFile);

  const colorIdx = Math.abs(title.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0)) % ACCENT_PALETTE.length;

  return {
    id,
    title,
    author,
    description,
    language,
    publisher: publisher || undefined,
    format,
    coverUrl,
    coverAccent: ACCENT_PALETTE[colorIdx],
    isBuiltIn: false,
    shelf: 'reading',
    isFavorite: false,
    progress: 0,
    chapterCount: chapterCount || undefined,
    fileSize: file.size,
    addedAt: new Date().toISOString(),
  };
}

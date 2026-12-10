export type BookFormat = 'EPUB' | 'MOBI' | 'AZW3' | 'FB2' | 'CBZ' | 'PDF' | 'TXT';

export type BookShelf = 'library' | 'reading' | 'finished';

export type ReaderThemeId = 'paper' | 'crisp' | 'sepia' | 'dusk' | 'obsidian';

export type ReaderLayout = 'paginated' | 'scrolled';

export type HighlightColor = 'amber' | 'sage' | 'cobalt' | 'rose';

export interface BookRecord {
  id: string;
  title: string;
  author: string;
  description: string;
  language: string;
  publisher?: string;
  year?: string;
  format: BookFormat;
  coverUrl?: string;
  coverAccent?: string;
  bookUrl?: string;
  manuscriptUrl?: string;
  amazonUrl?: string;
  isBuiltIn: boolean;
  shelf: BookShelf;
  isFavorite: boolean;
  progress: number; // 0 to 1
  lastCfi?: string;
  currentChapter?: string;
  chapterCount?: number;
  fileSize?: number;
  addedAt: string;
  lastReadAt?: string;
}

export interface BookHighlight {
  id: string;
  bookId: string;
  cfi: string;
  text: string;
  note?: string;
  color: HighlightColor;
  chapterTitle?: string;
  createdAt: string;
}

export interface BookBookmark {
  id: string;
  bookId: string;
  cfi: string;
  label: string;
  progress: number;
  createdAt: string;
}

export interface ReaderSettings {
  theme: ReaderThemeId;
  layout: ReaderLayout;
  columns: 'auto' | 'single';
  fontFamily: 'serif' | 'sans' | 'mono';
  fontSize: number;
  lineHeight: number;
  margin: number;
  maxWidth: number;
  justify: boolean;
  hyphenate: boolean;
  ttsRate: number;
}

export interface ReaderThemePreset {
  id: ReaderThemeId;
  label: string;
  bg: string;
  surface: string;
  fg: string;
  muted: string;
  border: string;
  link: string;
  isDark: boolean;
}

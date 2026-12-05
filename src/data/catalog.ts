import coverDistanceSummers from '../assets/images/cover_distance_summers.jpg';
import { BookRecord, ReaderThemePreset, ReaderSettings } from '../types/books';

export const HERO_BANNER_IMAGE = coverDistanceSummers;

export const READER_THEMES: Record<string, ReaderThemePreset> = {
  paper: {
    id: 'paper',
    label: 'Archival Paper',
    bg: '#FBF9F5',
    surface: '#F2EDE4',
    fg: '#1C1917',
    muted: '#78716C',
    border: '#E5DEC9',
    link: '#9A3412',
    isDark: false,
  },
  crisp: {
    id: 'crisp',
    label: 'Gallery White',
    bg: '#FFFFFF',
    surface: '#F5F5F4',
    fg: '#0A0A0A',
    muted: '#737373',
    border: '#E5E5E5',
    link: '#1E3A8A',
    isDark: false,
  },
  sepia: {
    id: 'sepia',
    label: 'Warm Sepia',
    bg: '#F4ECD8',
    surface: '#EAE0C8',
    fg: '#3B2F23',
    muted: '#7C6A55',
    border: '#DDD0B3',
    link: '#8C3B14',
    isDark: false,
  },
  dusk: {
    id: 'dusk',
    label: 'Slate Dusk',
    bg: '#1E232A',
    surface: '#262C35',
    fg: '#E4E7EC',
    muted: '#94A3B8',
    border: '#323946',
    link: '#FDBA74',
    isDark: true,
  },
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian Ink',
    bg: '#0E1013',
    surface: '#171A1F',
    fg: '#EDEAE4',
    muted: '#8D95A2',
    border: '#252A33',
    link: '#F59E0B',
    isDark: true,
  },
};

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  theme: 'paper',
  layout: 'paginated',
  columns: 'auto',
  fontFamily: 'serif',
  fontSize: 19,
  lineHeight: 1.72,
  margin: 48,
  maxWidth: 740,
  justify: true,
  hyphenate: true,
  ttsRate: 1.0,
};

export const STARTER_CATALOG: BookRecord[] = [
  {
    id: 'the-distance-between-summers',
    title: 'The Distance Between Summers',
    author: 'Walusimbi Leon',
    description:
      'Across one transformative summer in Vienna and the mountain lakes of the Salzkammergut, American photographer Noah Bennett and lifelong friends Klara Weiss and Sophie Leitner discover what honesty and love ask across distance.',
    language: 'en',
    publisher: 'SGSS Editions',
    year: '2026',
    format: 'TXT',
    coverUrl: coverDistanceSummers,
    coverAccent: '#9A3412',
    manuscriptUrl: '/api/books/the-distance-between-summers/manuscript',
    bookUrl: '/books/the-distance-between-summers/manuscript.txt',
    isBuiltIn: true,
    shelf: 'reading',
    isFavorite: false,
    progress: 0,
    chapterCount: 27,
    addedAt: '2026-12-05T00:00:00.000Z',
  },
];

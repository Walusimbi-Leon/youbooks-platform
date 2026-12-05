import { BookRecord } from '../types/books';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatInlineRuns(raw: string): string {
  // Convert *italic* spans into FB2 <emphasis>...</emphasis> safely
  const parts = raw.split(/(\*[^*\n]{1,320}\*)/g);
  return parts
    .map((part) => {
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        const inner = part.slice(1, -1);
        return `<emphasis>${escapeXml(inner)}</emphasis>`;
      }
      return escapeXml(part);
    })
    .join('');
}

interface ParsedSection {
  title: string;
  subtitle?: string;
  paragraphs: string[];
}

function parseManuscriptSections(rawText: string, book: BookRecord): ParsedSection[] {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');

  const sections: ParsedSection[] = [];
  let current: ParsedSection | null = null;
  let inContentsBlock = false;
  let inAuthorsNote = false;
  let inSettingNote = false;

  const pushCurrent = () => {
    if (current && (current.paragraphs.length > 0 || current.subtitle || current.title)) {
      sections.push(current);
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();

    if (!trimmed) continue;
    if (trimmed === 'END OF MANUSCRIPT') continue;

    // Skip top raw title/byline lines (rendered in title section)
    if (
      i < 6 &&
      (trimmed.toUpperCase() === book.title.toUpperCase() ||
        trimmed === 'A Novel' ||
        trimmed.toLowerCase().startsWith('by '))
    ) {
      continue;
    }

    if (trimmed === "AUTHOR'S NOTE") {
      pushCurrent();
      inContentsBlock = false;
      inAuthorsNote = true;
      inSettingNote = false;
      current = {
        title: "Author's Note",
        subtitle: `${book.title} · ${book.author}`,
        paragraphs: [],
      };
      continue;
    }

    if (trimmed === 'CONTENTS') {
      inContentsBlock = true;
      inAuthorsNote = false;
      continue;
    }

    if (trimmed === 'SETTING AND STORY DESIGN') {
      pushCurrent();
      inContentsBlock = false;
      inAuthorsNote = false;
      inSettingNote = true;
      current = {
        title: 'Setting & Story Design',
        paragraphs: [],
      };
      continue;
    }

    const partMatch = trimmed.match(/^PART\s+([IVXLC]+)\s*[—–-]\s*(.+)$/);
    if (partMatch) {
      pushCurrent();
      inContentsBlock = false;
      inAuthorsNote = false;
      inSettingNote = false;
      current = {
        title: `Part ${partMatch[1]} — ${partMatch[2]}`,
        subtitle: `PART ${partMatch[1]}`,
        paragraphs: [],
      };
      continue;
    }

    const chapMatch = trimmed.match(/^CHAPTER\s+(\d+)$/);
    if (chapMatch) {
      pushCurrent();
      inContentsBlock = false;
      inAuthorsNote = false;
      inSettingNote = false;
      let chapSub = '';
      if (i + 1 < lines.length) {
        const nextLine = lines[i + 1].trim();
        if (nextLine && !nextLine.startsWith('CHAPTER') && !nextLine.startsWith('PART')) {
          chapSub = nextLine;
          i += 1;
        }
      }
      current = {
        title: chapSub ? `${chapMatch[1]}. ${chapSub}` : `Chapter ${chapMatch[1]}`,
        subtitle: `Chapter ${chapMatch[1]}`,
        paragraphs: [],
      };
      continue;
    }

    if (trimmed === 'EPILOGUE') {
      pushCurrent();
      inContentsBlock = false;
      inAuthorsNote = false;
      inSettingNote = false;
      let epSub = '';
      if (i + 1 < lines.length && lines[i + 1].trim()) {
        epSub = lines[i + 1].trim();
        i += 1;
      }
      current = {
        title: epSub ? `Epilogue — ${epSub}` : 'Epilogue',
        subtitle: 'EPILOGUE',
        paragraphs: [],
      };
      continue;
    }

    if (inContentsBlock) {
      continue;
    }

    if (!current) {
      current = {
        title: book.title,
        subtitle: `By ${book.author}`,
        paragraphs: [],
      };
    }

    if (trimmed === '---' || trimmed === '***' || trimmed === '* * *') {
      current.paragraphs.push('__SCENE_BREAK__');
      continue;
    }

    // Also keep any author's note / setting blocks concise
    if (inAuthorsNote || inSettingNote) {
      current.paragraphs.push(trimmed);
      continue;
    }

    current.paragraphs.push(trimmed);
  }

  pushCurrent();

  // Fallback for generic .txt manuscripts without CHAPTER/PART headers
  if (sections.length === 0) {
    const fallbackParas = normalized
      .split(/\n\s*\n/)
      .map((p) => p.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    sections.push({
      title: book.title,
      subtitle: `By ${book.author}`,
      paragraphs: fallbackParas,
    });
  }

  return sections;
}

export function manuscriptToFb2File(
  rawText: string,
  book: BookRecord,
  coverBase64?: string | null
): File {
  const sections = parseManuscriptSections(rawText, book);
  const authorParts = (book.author || 'SGSS Author').trim().split(/\s+/);
  const firstName = authorParts[0] || 'SGSS';
  const lastName = authorParts.slice(1).join(' ') || 'Editions';

  const sectionsXml = sections
    .map((sec) => {
      const bodyBlocks = sec.paragraphs
        .map((p) => {
          if (p === '__SCENE_BREAK__') {
            return '<empty-line/><subtitle>• • •</subtitle><empty-line/>';
          }
          return `<p>${formatInlineRuns(p)}</p>`;
        })
        .join('\n      ');

      const titleXml = `<title><p>${escapeXml(sec.title)}</p></title>`;
      const subtitleXml = sec.subtitle
        ? `<subtitle>${escapeXml(sec.subtitle)}</subtitle>`
        : '';

      return `<section>
      ${titleXml}
      ${subtitleXml}
      ${bodyBlocks || '<empty-line/>'}
    </section>`;
    })
    .join('\n    ');

  const titlePageXml = `<section>
      <title><p>${escapeXml(book.title)}</p></title>
      <subtitle>A Novel · By ${escapeXml(book.author)}</subtitle>
      <empty-line/>
      ${coverBase64 ? '<image l:href="#cover.jpg"/>' : ''}
      <empty-line/>
      <subtitle>${escapeXml(book.publisher || 'SGSS Editions')}</subtitle>
    </section>`;

  const coverPageXml = coverBase64
    ? `<coverpage><image l:href="#cover.jpg"/></coverpage>`
    : '';
  const binaryXml = coverBase64
    ? `<binary id="cover.jpg" content-type="image/jpeg">${coverBase64}</binary>`
    : '';

  const fb2 = `<?xml version="1.0" encoding="utf-8"?>
<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0" xmlns:l="http://www.w3.org/1999/xlink">
  <description>
    <title-info>
      <genre>prose_contemporary</genre>
      <author>
        <first-name>${escapeXml(firstName)}</first-name>
        <last-name>${escapeXml(lastName)}</last-name>
      </author>
      <book-title>${escapeXml(book.title)}</book-title>
      <annotation><p>${escapeXml(book.description || '')}</p></annotation>
      <lang>${escapeXml(book.language || 'en')}</lang>
      ${coverPageXml}
    </title-info>
    <publish-info>
      <publisher>${escapeXml(book.publisher || 'SGSS Editions')}</publisher>
      <year>${escapeXml(book.year || '2026')}</year>
    </publish-info>
  </description>
  <body>
    ${titlePageXml}
    ${sectionsXml}
  </body>
  ${binaryXml}
</FictionBook>`;

  return new File([fb2], `${book.id}.fb2`, { type: 'application/x-fictionbook+xml' });
}

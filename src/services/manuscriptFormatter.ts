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
  // Handle ***bold-italic***, **bold**, and *italic* spans safely without crossing newlines
  const tokenRe = /(\*{3}[^*\n]{1,500}\*{3}|\*{2}[^*\n]{1,500}\*{2}|\*[^*\n]{1,500}\*|`[^`\n]{1,300}`)/g;
  const parts = raw.split(tokenRe);
  return parts
    .map((part) => {
      if (part.startsWith('***') && part.endsWith('***') && part.length > 6) {
        return `<strong><emphasis>${escapeXml(part.slice(3, -3))}</emphasis></strong>`;
      }
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return `<strong>${escapeXml(part.slice(2, -2))}</strong>`;
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return `<emphasis>${escapeXml(part.slice(1, -1))}</emphasis>`;
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return `<code>${escapeXml(part.slice(1, -1))}</code>`;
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

  const pushCurrent = () => {
    if (!current) return;
    // Trim leading/trailing scene breaks so chapter edges stay crisp
    while (current.paragraphs[0] === '__SCENE_BREAK__') {
      current.paragraphs.shift();
    }
    while (current.paragraphs[current.paragraphs.length - 1] === '__SCENE_BREAK__') {
      current.paragraphs.pop();
    }
    if (current.paragraphs.length > 0 || current.subtitle || current.title) {
      sections.push(current);
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();

    if (!trimmed) continue;
    if (trimmed === 'END OF MANUSCRIPT') continue;
    if (/^={5,}$/.test(trimmed)) continue;

    // Skip top raw title/byline/edition lines (rendered in title section)
    if (i < 8) {
      const cleanTop = trimmed.replace(/^#{1,6}\s*/, '').trim();
      if (
        cleanTop.toUpperCase() === book.title.toUpperCase() ||
        cleanTop === 'A Novel' ||
        cleanTop === 'Expanded Edition' ||
        cleanTop.toLowerCase().startsWith('by ')
      ) {
        continue;
      }
    }

    if (trimmed === "AUTHOR'S NOTE" || /^#{1,3}\s+Author's Note$/i.test(trimmed)) {
      pushCurrent();
      inContentsBlock = false;
      current = {
        title: "Author's Note",
        subtitle: `${book.title} · ${book.author}`,
        paragraphs: [],
      };
      continue;
    }

    if (trimmed === 'CONTENTS' || /^#{1,3}\s+Contents$/i.test(trimmed)) {
      inContentsBlock = true;
      continue;
    }

    if (trimmed === 'SETTING AND STORY DESIGN') {
      pushCurrent();
      inContentsBlock = false;
      current = {
        title: 'Setting & Story Design',
        paragraphs: [],
      };
      continue;
    }

    // Markdown Part heading: ## Part I: The Quantum Punchline
    const mdPartMatch = trimmed.match(/^#{1,3}\s+Part\s+([IVXLC]+)\s*[:—–-]\s*(.+)$/i);
    if (mdPartMatch) {
      pushCurrent();
      inContentsBlock = false;
      current = {
        title: `Part ${mdPartMatch[1].toUpperCase()} — ${mdPartMatch[2].trim()}`,
        subtitle: `PART ${mdPartMatch[1].toUpperCase()}`,
        paragraphs: [],
      };
      continue;
    }

    // Plain-text Title Case Part heading: Part I: The Spark (ignore inside CONTENTS)
    if (!inContentsBlock) {
      const plainTitlePartMatch = trimmed.match(/^Part\s+([IVXLC]+)\s*[:—–-]\s*(.+)$/);
      if (plainTitlePartMatch) {
        pushCurrent();
        current = {
          title: `Part ${plainTitlePartMatch[1]} — ${plainTitlePartMatch[2].trim()}`,
          subtitle: `PART ${plainTitlePartMatch[1]}`,
          paragraphs: [],
        };
        continue;
      }
    }

    // Plain-text Part heading: PART I — THE CITY OF ALMOST
    const partMatch = trimmed.match(/^PART\s+([IVXLC]+)\s*[—–-]\s*(.+)$/);
    if (partMatch) {
      pushCurrent();
      inContentsBlock = false;
      current = {
        title: `Part ${partMatch[1]} — ${partMatch[2]}`,
        subtitle: `PART ${partMatch[1]}`,
        paragraphs: [],
      };
      continue;
    }

    // Markdown Chapter heading: ### Chapter 1: The Quantum Coffee Break
    const mdChapMatch = trimmed.match(/^#{1,4}\s+Chapter\s+(\d+)\s*[:—–-]\s*(.+)$/i);
    if (mdChapMatch) {
      pushCurrent();
      inContentsBlock = false;
      current = {
        title: `${mdChapMatch[1]}. ${mdChapMatch[2].trim()}`,
        subtitle: `Chapter ${mdChapMatch[1]}`,
        paragraphs: [],
      };
      continue;
    }

    // Plain-text Title Case Chapter heading: Chapter 1: The Logic of the Spiral (ignore inside CONTENTS)
    if (!inContentsBlock) {
      const plainTitleChapMatch = trimmed.match(/^Chapter\s+(\d+)\s*[:—–-]\s*(.+)$/);
      if (plainTitleChapMatch) {
        pushCurrent();
        current = {
          title: `${plainTitleChapMatch[1]}. ${plainTitleChapMatch[2].trim()}`,
          subtitle: `Chapter ${plainTitleChapMatch[1]}`,
          paragraphs: [],
        };
        continue;
      }
    }

    // Season / Episode heading: Season One — Episode One: "A Song for the Rain"
    if (!inContentsBlock) {
      const episodeMatch = trimmed.match(/^(Season\s+[A-Za-z0-9]+)\s*[—–-]\s*(Episode\s+[A-Za-z0-9]+)\s*[:—–-]\s*(.+)$/i);
      if (episodeMatch) {
        pushCurrent();
        const cleanEpTitle = episodeMatch[3].trim().replace(/^["“]|["”]$/g, '');
        current = {
          title: `${episodeMatch[2]} — ${cleanEpTitle}`,
          subtitle: `${episodeMatch[1]} · ${episodeMatch[2]}`,
          paragraphs: [],
        };
        continue;
      }
    }

    // Plain-text Chapter heading: CHAPTER 1 (next line has title)
    const chapMatch = trimmed.match(/^CHAPTER\s+(\d+)$/);
    if (chapMatch) {
      pushCurrent();
      inContentsBlock = false;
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

    // Epilogue headings (plain or markdown)
    const mdEpMatch = trimmed.match(/^#{1,4}\s+Epilogue(?:\s*[:—–-]\s*(.+))?$/i);
    if (mdEpMatch) {
      pushCurrent();
      inContentsBlock = false;
      const sub = mdEpMatch[1]?.trim();
      current = {
        title: sub ? `Epilogue — ${sub}` : 'Epilogue',
        subtitle: 'EPILOGUE',
        paragraphs: [],
      };
      continue;
    }

    if (trimmed === 'EPILOGUE') {
      pushCurrent();
      inContentsBlock = false;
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

    if (trimmed === '---' || trimmed === '***' || trimmed === '* * *') {
      // Only add a scene break if we already have prose in the current section
      if (
        current &&
        current.paragraphs.length > 0 &&
        current.paragraphs[current.paragraphs.length - 1] !== '__SCENE_BREAK__'
      ) {
        current.paragraphs.push('__SCENE_BREAK__');
      }
      continue;
    }

    if (!current) {
      current = {
        title: book.title,
        subtitle: `By ${book.author}`,
        paragraphs: [],
      };
    }

    current.paragraphs.push(trimmed);
  }

  pushCurrent();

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
      <subtitle>By ${escapeXml(book.author)}</subtitle>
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

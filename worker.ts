interface Fetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

interface Env {
  ASSETS: Fetcher;
  SGSSBOOKS_FIREBASE_ADMINSDK?: string;
  FIREBASE_DATABASE_URL?: string;
}

interface ServiceAccount {
  project_id?: string;
  private_key: string;
  client_email: string;
  token_uri?: string;
}

const DEFAULT_RTDB_URL = 'https://sgssbooks-default-rtdb.firebaseio.com';
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{3,80}$/;

const FALLBACK_CATALOG = [
  {
    id: 'my-little-attachment',
    title: 'My Little Attachment',
    author: 'Walusimbi Leon',
    description:
      'Season 1. Between Lucca and Lyon, an intimate coming-of-age romance across quiet courtyards, brass keys, and messages sent into the dark.',
    language: 'en',
    publisher: 'SGSS Editions',
    year: '2026',
    format: 'TXT',
    coverUrl: '/api/books/my-little-attachment/cover',
    coverAccent: '#4338CA',
    manuscriptUrl: '/api/books/my-little-attachment/manuscript',
    isBuiltIn: true,
    shelf: 'reading',
    isFavorite: false,
    progress: 0,
    chapterCount: 13,
    addedAt: '2026-12-16T04:00:00.000Z',
  },
  {
    id: 'the-life-of-bill-gates',
    title: 'The Life of Bill Gates',
    author: 'Walusimbi Leon',
    description:
      "A comprehensive 22-chapter biography of William Henry Gates III—from Seattle and Lakeside's ASR-33 teletype to Microsoft, global health, clean energy, and the 2045 spend-down commitment.",
    language: 'en',
    publisher: 'SGSS Editions',
    year: '2026',
    format: 'TXT',
    coverUrl: '/api/books/the-life-of-bill-gates/cover',
    coverAccent: '#1D4ED8',
    manuscriptUrl: '/api/books/the-life-of-bill-gates/manuscript',
    isBuiltIn: true,
    shelf: 'reading',
    isFavorite: false,
    progress: 0,
    chapterCount: 22,
    addedAt: '2026-12-16T03:00:00.000Z',
  },
  {
    id: 'the-life-of-vladimir-vladimirovich-putin',
    title: 'The Life of Vladimir Vladimirovich Putin',
    author: 'Walusimbi Leon',
    description:
      "A Motivational Biography. From postwar Leningrad stairwells and Anatoly Rakhlin's judo mat to law school, Dresden, St. Petersburg City Hall, and two decades steering Russia.",
    language: 'en',
    publisher: 'SGSS Editions',
    year: '2026',
    format: 'TXT',
    coverUrl: '/api/books/the-life-of-vladimir-vladimirovich-putin/cover',
    coverAccent: '#334155',
    manuscriptUrl: '/api/books/the-life-of-vladimir-vladimirovich-putin/manuscript',
    isBuiltIn: true,
    shelf: 'reading',
    isFavorite: false,
    progress: 0,
    chapterCount: 22,
    addedAt: '2026-12-16T02:00:00.000Z',
  },
  {
    id: 'oceans-between-us',
    title: 'Oceans Between Us',
    author: 'Walusimbi Leon',
    description:
      'Complete 28-chapter edition. Twelve time zones apart in Osaka and São Paulo, bookseller Kai Sato and architecture student Leo Costa bridge two continents through late-night calls, film photography, and quiet patience.',
    language: 'en',
    publisher: 'SGSS Editions',
    year: '2026',
    format: 'TXT',
    coverUrl: '/api/books/oceans-between-us/cover',
    coverAccent: '#0F766E',
    manuscriptUrl: '/api/books/oceans-between-us/manuscript',
    isBuiltIn: true,
    shelf: 'reading',
    isFavorite: false,
    progress: 0,
    chapterCount: 28,
    addedAt: '2026-12-16T01:00:00.000Z',
  },
  {
    id: 'the-life-of-kai-cenat',
    title: 'The Life of Kai Cenat',
    author: 'Walusimbi Leon',
    description:
      'Expanded Edition. From childhood nights in Brooklyn and Bronx family shelters through SUNY Morrisville, the AMP House in Atlanta, historic Twitch Mafiathons, and global broadcasts across Lagos, London, and Tokyo, the rise of Kailen Carlo Cenat III.',
    language: 'en',
    publisher: 'SGSS Editions',
    year: '2026',
    format: 'TXT',
    coverUrl: '/api/books/the-life-of-kai-cenat/cover',
    coverAccent: '#7C2D12',
    manuscriptUrl: '/api/books/the-life-of-kai-cenat/manuscript',
    isBuiltIn: true,
    shelf: 'reading',
    isFavorite: false,
    progress: 0,
    chapterCount: 55,
    addedAt: '2026-12-14T12:00:00.000Z',
  },
  {
    id: 'the-life-of-pewdiepie',
    title: 'The Life of PewDiePie',
    author: 'Walusimbi Leon',
    description:
      'Expanded Edition. An expanded biography of Felix Arvid Ulf Kjellberg from sketchbook afternoons in Gothenburg and indie horror breakthroughs through Brighton, 100 million subscribers, Stoic philosophy, and quiet family life in Japan.',
    language: 'en',
    publisher: 'SGSS Editions',
    year: '2026',
    format: 'TXT',
    coverUrl: '/api/books/the-life-of-pewdiepie/cover',
    coverAccent: '#991B1B',
    manuscriptUrl: '/api/books/the-life-of-pewdiepie/manuscript',
    isBuiltIn: true,
    shelf: 'reading',
    isFavorite: false,
    progress: 0,
    chapterCount: 58,
    addedAt: '2026-12-14T11:00:00.000Z',
  },
  {
    id: 'the-life-of-adolf-hitler',
    title: 'The Life of Adolf Hitler',
    author: 'Walusimbi Leon',
    description:
      'Expanded Edition. A historical biography examining the borderland boyhood in Braunau am Inn, Vienna hardships, the trenches of the Great War, Munich beer-hall radicalization, and the rise and collapse of the Third Reich.',
    language: 'en',
    publisher: 'SGSS Editions',
    year: '2026',
    format: 'TXT',
    coverUrl: '/api/books/the-life-of-adolf-hitler/cover',
    coverAccent: '#292524',
    manuscriptUrl: '/api/books/the-life-of-adolf-hitler/manuscript',
    isBuiltIn: true,
    shelf: 'reading',
    isFavorite: false,
    progress: 0,
    chapterCount: 17,
    addedAt: '2026-12-14T10:00:00.000Z',
  },
  {
    id: 'the-last-of-you',
    title: 'The Last of You',
    author: 'Walusimbi Leon',
    description:
      'Expanded Edition. Across late-night campus radio shifts in Atlanta and quiet diner booths after midnight, Naomi and Claire navigate memory, unspoken truth, and what it takes to stop hiding.',
    language: 'en',
    publisher: 'SGSS Editions',
    year: '2026',
    format: 'TXT',
    coverUrl: '/api/books/the-last-of-you/cover',
    coverAccent: '#1E3A5F',
    manuscriptUrl: '/api/books/the-last-of-you/manuscript',
    isBuiltIn: true,
    shelf: 'reading',
    isFavorite: false,
    progress: 0,
    chapterCount: 17,
    addedAt: '2026-12-10T04:57:00.000Z',
  },
  {
    id: 'the-life-of-jeffrey-preston-bezos',
    title: 'The Life of Jeffrey Preston Bezos',
    author: 'Walusimbi Leon',
    description:
      'First Edition. An independent biography tracing Jeffrey Preston Bezos from early technical curiosity and Miami Palmetto through Wall Street, the founding of Amazon, Prime, AWS, and Blue Origin.',
    language: 'en',
    publisher: 'SGSS Editions',
    year: '2026',
    format: 'TXT',
    coverUrl: '/api/books/the-life-of-jeffrey-preston-bezos/cover',
    coverAccent: '#0F172A',
    amazonUrl: 'https://www.amazon.com/dp/B0HV516HSG',
    isBuiltIn: true,
    shelf: 'library',
    isFavorite: false,
    progress: 0,
    chapterCount: 24,
    addedAt: '2026-12-10T00:00:00.000Z',
  },
  {
    id: 'the-hands-on',
    title: 'The Hands On',
    author: 'Walusimbi Leon',
    description:
      'Expanded Edition. Seventeen-year-old Mumbai coder Aarav Sharma uncovers a hidden clearing-lattice flaw inside Innovate Synergies, pulling him, his sister Priya, and whistleblowers into a high-stakes code war between shadow finance and civic-interest engineering.',
    language: 'en',
    publisher: 'SGSS Editions',
    year: '2026',
    format: 'TXT',
    coverUrl: '/api/books/the-hands-on/cover',
    coverAccent: '#1E293B',
    manuscriptUrl: '/api/books/the-hands-on/manuscript',
    isBuiltIn: true,
    shelf: 'reading',
    isFavorite: false,
    progress: 0,
    chapterCount: 20,
    addedAt: '2026-12-06T12:00:00.000Z',
  },
  {
    id: 'the-joke-of-gods',
    title: 'The Joke of Gods',
    author: 'Walusimbi Leon',
    description:
      'Expanded Edition. At 3:47 AM, quantum physicist Barnaby Kettleworth and anthropologist Dr. Isabella Rossi stumble across cosmic equations suggesting reality itself runs on humor, duct tape, and divine punchlines.',
    language: 'en',
    publisher: 'SGSS Editions',
    year: '2026',
    format: 'TXT',
    coverUrl: '/books/the-joke-of-gods/cover.jpg',
    coverAccent: '#1E3A8A',
    manuscriptUrl: '/api/books/the-joke-of-gods/manuscript',
    bookUrl: '/books/the-joke-of-gods/manuscript.txt',
    isBuiltIn: true,
    shelf: 'reading',
    isFavorite: false,
    progress: 0,
    chapterCount: 15,
    addedAt: '2026-12-06T00:00:00.000Z',
  },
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
    coverUrl: '/books/the-distance-between-summers/cover.jpg',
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

let cachedAccessToken: { token: string; expiresAt: number } | null = null;

function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlEncodeString(str: string): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(str));
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const b64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes.buffer;
}

async function getFirebaseAdminAccessToken(rawSecret: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedAccessToken && cachedAccessToken.expiresAt > now + 60) {
    return cachedAccessToken.token;
  }

  const sa = JSON.parse(rawSecret) as ServiceAccount;
  if (!sa.client_email || !sa.private_key) {
    throw new Error('Invalid Firebase Admin SDK secret');
  }

  const tokenUri = sa.token_uri || 'https://oauth2.googleapis.com/token';
  const header = base64UrlEncodeString(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncodeString(
    JSON.stringify({
      iss: sa.client_email,
      scope:
        'https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/firebase.database',
      aud: tokenUri,
      exp: now + 3600,
      iat: now,
    })
  );
  const signingInput = `${header}.${claimSet}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(sa.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signatureBuffer = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    key,
    new TextEncoder().encode(signingInput)
  );
  const signature = base64UrlEncodeBytes(new Uint8Array(signatureBuffer));
  const assertion = `${signingInput}.${signature}`;

  const resp = await fetch(tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  const data = (await resp.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!resp.ok || !data.access_token) {
    throw new Error(data.error || 'Failed to obtain Firebase Admin access token');
  }

  cachedAccessToken = {
    token: data.access_token,
    expiresAt: now + (data.expires_in || 3600),
  };
  return data.access_token;
}

async function rtdbFetch(
  env: Env,
  dbPath: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; data: unknown }> {
  if (!env.SGSSBOOKS_FIREBASE_ADMINSDK) {
    return { ok: false, status: 503, data: null };
  }
  const baseUrl = (env.FIREBASE_DATABASE_URL || DEFAULT_RTDB_URL).replace(/\/+$/, '');
  const token = await getFirebaseAdminAccessToken(env.SGSSBOOKS_FIREBASE_ADMINSDK);
  const sep = dbPath.includes('?') ? '&' : '?';
  const url = `${baseUrl}${dbPath}${sep}access_token=${encodeURIComponent(token)}`;
  const res = await fetch(url, init);
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === '/api/health') {
      return jsonResponse({
        status: 'ok',
        app: 'YouBooks',
        rtdbConfigured: Boolean(env.SGSSBOOKS_FIREBASE_ADMINSDK),
      });
    }

    if (pathname === '/api/books' && request.method === 'GET') {
      try {
        if (env.SGSSBOOKS_FIREBASE_ADMINSDK) {
          const catalogRes = await rtdbFetch(env, '/catalog.json');
          if (catalogRes.ok && catalogRes.data && typeof catalogRes.data === 'object') {
            const entries = Object.values(catalogRes.data as Record<string, any>).filter(Boolean);
            if (entries.length > 0) {
              return jsonResponse({ books: entries, source: 'rtdb' });
            }
          }
          const booksRes = await rtdbFetch(env, '/books.json');
          if (booksRes.ok && booksRes.data && typeof booksRes.data === 'object') {
            const entries = Object.entries(booksRes.data as Record<string, any>)
              .filter(([, val]) => val && typeof val === 'object')
              .map(([id, val]) => {
                const { manuscriptTxt: _omitTxt, coverBase64: _omitCover, ...meta } = val;
                return { id, ...meta };
              });
            if (entries.length > 0) {
              return jsonResponse({ books: entries, source: 'rtdb' });
            }
          }
        }
      } catch (err) {
        console.error('RTDB /api/books error:', err);
      }
      return jsonResponse({ books: FALLBACK_CATALOG, source: 'catalog-fallback' });
    }

    const coverMatch = pathname.match(/^\/api\/books\/([^/]+)\/cover$/);
    if (coverMatch && request.method === 'GET') {
      const bookId = decodeURIComponent(coverMatch[1]);
      if (!SAFE_ID_RE.test(bookId)) {
        return jsonResponse({ error: 'Invalid book ID' }, 400);
      }

      try {
        if (env.SGSSBOOKS_FIREBASE_ADMINSDK) {
          const rtdbRes = await rtdbFetch(env, `/books/${bookId}/coverBase64.json`);
          if (rtdbRes.ok && typeof rtdbRes.data === 'string' && rtdbRes.data.length > 0) {
            const clean = rtdbRes.data.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
            const bin = atob(clean);
            const bytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) {
              bytes[i] = bin.charCodeAt(i);
            }
            let contentType = 'image/jpeg';
            if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
              contentType = 'image/png';
            } else if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) {
              contentType = 'image/webp';
            }
            return new Response(bytes, {
              status: 200,
              headers: {
                'Content-Type': contentType,
                'Content-Length': String(bytes.byteLength),
                'Cache-Control': 'public, max-age=3600',
              },
            });
          }
        }
      } catch (err) {
        console.error('RTDB cover error:', err);
      }

      const coverAssetUrl = new URL(`/books/${bookId}/cover.jpg`, url.origin);
      const coverAssetRes = await env.ASSETS.fetch(new Request(coverAssetUrl.toString()));
      if (coverAssetRes.ok) {
        return coverAssetRes;
      }
      return jsonResponse({ error: 'Cover image not found' }, 404);
    }

    const manuscriptMatch = pathname.match(/^\/api\/books\/([^/]+)\/manuscript$/);
    if (manuscriptMatch && request.method === 'GET') {
      const bookId = decodeURIComponent(manuscriptMatch[1]);
      if (!SAFE_ID_RE.test(bookId)) {
        return jsonResponse({ error: 'Invalid book ID' }, 400);
      }
      const wantRaw = url.searchParams.get('raw') === '1';
      const fallbackBook = FALLBACK_CATALOG.find((b) => b.id === bookId) as { amazonUrl?: string } | undefined;
      if (fallbackBook?.amazonUrl) {
        return jsonResponse({ error: 'Available on Amazon', amazonUrl: fallbackBook.amazonUrl }, 403);
      }

      try {
        if (env.SGSSBOOKS_FIREBASE_ADMINSDK) {
          const amazonCheck = await rtdbFetch(env, `/catalog/${bookId}/amazonUrl.json`);
          if (amazonCheck.ok && typeof amazonCheck.data === 'string' && amazonCheck.data.length > 0) {
            return jsonResponse({ error: 'Available on Amazon', amazonUrl: amazonCheck.data }, 403);
          }
          const rtdbRes = await rtdbFetch(env, `/books/${bookId}/manuscriptTxt.json`);
          if (rtdbRes.ok && typeof rtdbRes.data === 'string' && rtdbRes.data.length > 0) {
            if (wantRaw) {
              return new Response(rtdbRes.data, {
                status: 200,
                headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
              });
            }
            return jsonResponse({ bookId, manuscriptTxt: rtdbRes.data, source: 'rtdb' });
          }
        }
      } catch (err) {
        console.error('RTDB manuscript error:', err);
      }

      // Fallback to static bundled manuscript asset
      const assetUrl = new URL(`/books/${bookId}/manuscript.txt`, url.origin);
      const assetRes = await env.ASSETS.fetch(new Request(assetUrl.toString()));
      if (assetRes.ok) {
        const txt = await assetRes.text();
        if (wantRaw) {
          return new Response(txt, {
            status: 200,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
        return jsonResponse({ bookId, manuscriptTxt: txt, source: 'asset-fallback' });
      }
      return jsonResponse({ error: 'Manuscript not found' }, 404);
    }

    if (pathname === '/api/progress') {
      if (request.method === 'GET') {
        const readerId = url.searchParams.get('readerId') || '';
        if (!SAFE_ID_RE.test(readerId)) {
          return jsonResponse({ error: 'Valid readerId is required' }, 400);
        }
        try {
          if (env.SGSSBOOKS_FIREBASE_ADMINSDK) {
            const rtdbRes = await rtdbFetch(env, `/progress/${readerId}.json`);
            if (rtdbRes.ok) {
              return jsonResponse({
                readerId,
                progress: (rtdbRes.data as Record<string, any>) || {},
                source: 'rtdb',
              });
            }
          }
        } catch (err) {
          console.error('RTDB get progress error:', err);
        }
        return jsonResponse({ readerId, progress: {}, source: 'local-only' });
      }

      if (request.method === 'POST') {
        try {
          const body = (await request.json()) as Record<string, any>;
          const readerId = typeof body.readerId === 'string' ? body.readerId.trim() : '';
          const bookId = typeof body.bookId === 'string' ? body.bookId.trim() : '';
          if (!SAFE_ID_RE.test(readerId) || !SAFE_ID_RE.test(bookId)) {
            return jsonResponse({ error: 'Valid readerId and bookId are required' }, 400);
          }

          const rawProgress = Number(body.progress);
          const safeProgress = Number.isFinite(rawProgress)
            ? Math.min(1, Math.max(0, rawProgress))
            : 0;
          const record = {
            bookId,
            progress: safeProgress,
            lastCfi: typeof body.lastCfi === 'string' ? body.lastCfi.slice(0, 500) : '',
            currentChapter:
              typeof body.currentChapter === 'string' ? body.currentChapter.slice(0, 200) : '',
            shelf:
              body.shelf === 'finished' || body.shelf === 'reading' || body.shelf === 'library'
                ? body.shelf
                : safeProgress >= 0.98
                ? 'finished'
                : 'reading',
            lastReadAt: new Date().toISOString(),
          };

          if (env.SGSSBOOKS_FIREBASE_ADMINSDK) {
            const rtdbRes = await rtdbFetch(env, `/progress/${readerId}/${bookId}.json`, {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(record),
            });
            if (!rtdbRes.ok) {
              return jsonResponse({ error: 'Failed to persist reading progress to RTDB' }, 502);
            }
            return jsonResponse({ success: true, source: 'rtdb', record });
          }

          return jsonResponse({ success: true, source: 'local-only', record });
        } catch {
          return jsonResponse({ error: 'Invalid JSON body' }, 400);
        }
      }
    }

    const assetRes = await env.ASSETS.fetch(request);
    if (
      assetRes.status === 404 &&
      request.method === 'GET' &&
      !pathname.startsWith('/api/') &&
      !pathname.split('/').pop()?.includes('.')
    ) {
      return env.ASSETS.fetch(new Request(new URL('/index.html', url.origin).toString()));
    }
    return assetRes;
  },
};

// Cookie sessions are sent by the browser on any request to this site, including
// ones another site triggers. Writes therefore must come from this site's own pages.

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

type HeaderReader = { get(name: string): string | null };

export function isSameOriginWrite(method: string, headers: HeaderReader): boolean {
  if (SAFE_METHODS.has(method.toUpperCase())) return true;

  const fetchSite = headers.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') return false;

  const origin = headers.get('origin');
  if (!origin) return true; // not a browser page: it carries no ambient cookies
  const host = headers.get('x-forwarded-host') ?? headers.get('host');
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

// A proxied path stays inside the API: no dot segments, however they are encoded.
export function isSafeProxyPath(segments: string[]): boolean {
  return segments.every((segment) => {
    let decoded: string;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      return false;
    }
    return (
      segment !== '' &&
      decoded !== '.' &&
      decoded !== '..' &&
      !decoded.includes('/') &&
      !decoded.includes('\\') &&
      !decoded.includes('\0')
    );
  });
}

// Where to go after sign-in or a refresh: a page on this site, never another address.
// `//host`, `/\host` and a tab or newline inside the path are all read by browsers as another site,
// and `/..//host` turns into `//host` once the dots are resolved. Sign-in pages and the site's own
// endpoints are not places to land either.
const NOT_A_DESTINATION = /^\/(?:(?:ne|en)\/)?(?:api|login|signup)(?:\/|$)/;

export function safeNextPath(next: string | null | undefined, fallback = '/'): string {
  if (!next?.startsWith('/') || next.startsWith('//')) return fallback;
  if (next.includes('\\') || /[\u0000-\u001f]/.test(next)) return fallback;

  const { pathname, search, hash } = new URL(next, 'http://site.invalid');
  if (pathname.startsWith('//') || NOT_A_DESTINATION.test(pathname)) return fallback;
  return `${pathname}${search}${hash}`;
}

// Behind the reverse proxy the request's own URL names the container (0.0.0.0:3000), so a
// redirect built from it sends the browser to an address it cannot reach. Use the public host.
export function publicUrl(path: string, headers: HeaderReader, fallback: string): URL {
  const host = headers.get('x-forwarded-host') ?? headers.get('host');
  if (!host) return new URL(path, fallback);
  const local = /^(localhost|127\.|0\.0\.0\.0)/.test(host);
  const proto =
    headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ?? (local ? 'http' : 'https');
  return new URL(path, `${proto}://${host}`);
}

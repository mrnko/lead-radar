export function normalizeWhitespace(value: string): string {
  return value.replace(/[\s\u00a0\u202f]+/gu, ' ').trim();
}

export function normalizeText(value: string): string {
  return normalizeWhitespace(value)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('und');
}

export function normalizePhone(value: string | null | undefined): string | null {
  if (!value) return null;
  const withoutExtension = value.replace(/\s*(?:ext\.?|x|доб\.?)\s*\d+\s*$/iu, '');
  const hasPlus = withoutExtension.trimStart().startsWith('+');
  const digits = withoutExtension.replace(/\D/gu, '');
  if (digits.length < 5) return null;
  return hasPlus ? `+${digits}` : digits;
}

export function normalizeUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const prepared = /^[a-z][a-z\d+.-]*:/iu.test(value.trim())
    ? value.trim()
    : `https://${value.trim()}`;

  try {
    const url = new URL(prepared);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    url.hostname = url.hostname.toLocaleLowerCase('en-US');
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      if (/^utm_/iu.test(key) || ['gclid', 'fbclid'].includes(key.toLocaleLowerCase())) {
        url.searchParams.delete(key);
      }
    }
    url.searchParams.sort();
    if (url.pathname !== '/') url.pathname = url.pathname.replace(/\/+$/u, '');
    return url.toString().replace(/\/$/u, '');
  } catch {
    return null;
  }
}

export function websiteHost(value: string | null | undefined): string | null {
  const normalized = normalizeUrl(value);
  if (!normalized) return null;
  return new URL(normalized).hostname.replace(/^www\./u, '');
}

export function normalizeMapsReference(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    const url = new URL(value, 'https://www.google.com');
    url.hostname = url.hostname.toLocaleLowerCase('en-US');
    url.hash = '';
    url.search = '';
    return `${url.hostname}${decodeURIComponent(url.pathname)}`.replace(/\/+$/u, '');
  } catch {
    return normalizeText(value);
  }
}

export function parseLocalizedNumber(value: string | null | undefined): number | null {
  if (!value) return null;
  const compact = value.replace(/[\s\u00a0\u202f]/gu, '');
  const match = compact.match(/-?\d[\d.,]*/u);
  if (!match) return null;
  let numeric = match[0];
  const lastComma = numeric.lastIndexOf(',');
  const lastDot = numeric.lastIndexOf('.');
  const decimalIndex = Math.max(lastComma, lastDot);
  if (decimalIndex >= 0 && numeric.length - decimalIndex - 1 <= 2) {
    const integer = numeric.slice(0, decimalIndex).replace(/[.,]/gu, '');
    const decimal = numeric.slice(decimalIndex + 1).replace(/[.,]/gu, '');
    numeric = `${integer}.${decimal}`;
  } else {
    numeric = numeric.replace(/[.,]/gu, '');
  }
  const parsed = Number(numeric);
  return Number.isFinite(parsed) ? parsed : null;
}

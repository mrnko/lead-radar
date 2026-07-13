import {
  normalizeMapsReference,
  normalizePhone,
  normalizeText,
  normalizeUrl,
  normalizeWhitespace,
  parseLocalizedNumber,
} from '../domain/normalization';
import type { ParsedBusiness } from '../domain/schemas';
import type { ProviderError, ProviderErrorCode } from '../runtime/protocol';
import type {
  CardReference,
  DataProvider,
  PageDetection,
  ProviderDiagnostics,
  ProviderResult,
} from './types';

const CLOSED_TEMPORARILY = [
  'temporarily closed',
  'временно закрыто',
  'тимчасово зачинено',
  'тимчасово закрито',
];
const CLOSED_PERMANENTLY = [
  'permanently closed',
  'закрыто навсегда',
  'зачинено назавжди',
  'закрито назавжди',
];
const LABEL_PREFIXES = [
  'address',
  'адрес',
  'адреса',
  'phone',
  'телефон',
  'website',
  'сайт',
  'вебсайт',
];
const HOURS_OR_AVAILABILITY =
  /^(?:open|closed|opens|closes|temporarily|permanently|відкрито|відчинено|зачинено|закрито|відкриється|зачиниться|открыто|закрыто|откроется|закроется)\b/iu;

function providerError(
  code: ProviderErrorCode,
  message: string,
  recoverable: boolean,
  sourceReference: string | null = null,
): ProviderError {
  return { code, message, recoverable, sourceReference };
}

function elementValue(element: Element | null): string | null {
  if (!element) return null;
  const value = element.getAttribute('aria-label') ?? element.textContent;
  if (!value) return null;
  const normalized = normalizeWhitespace(value);
  const prefixPattern = new RegExp(`^(?:${LABEL_PREFIXES.join('|')})\\s*[:：-]\\s*`, 'iu');
  return normalized.replace(prefixPattern, '').trim() || null;
}

function firstElement(root: ParentNode, selectors: string[]): Element | null {
  for (const selector of selectors) {
    const match = root.querySelector(selector);
    if (match) return match;
  }
  return null;
}

function coordinatesFromUrl(url: string): { latitude: number | null; longitude: number | null } {
  const atMatch = url.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/u);
  const dataMatch = url.match(/!3d(-?\d+(?:\.\d+)?).*?!4d(-?\d+(?:\.\d+)?)/u);
  const match = atMatch ?? dataMatch;
  return match
    ? { latitude: Number(match[1]), longitude: Number(match[2]) }
    : { latitude: null, longitude: null };
}

function cardLeafTexts(root: Element): string[] {
  const values: string[] = [];
  for (const element of root.querySelectorAll('span, div')) {
    if (element.children.length > 0 || element.closest('button, a, [role="img"]')) continue;
    const value = normalizeWhitespace(element.textContent ?? '').replace(/^·\s*/u, '');
    if (!value || value === '·' || values.includes(value)) continue;
    values.push(value);
  }
  return values;
}

function phoneFromCard(root: Element): string | null {
  for (const value of cardLeafTexts(root)) {
    if (!/^\+?[\d\s().-]{5,}$/u.test(value)) continue;
    const phone = normalizePhone(value);
    if (phone) return phone;
  }
  return null;
}

function reviewCountFromCard(root: Element): number | null {
  for (const element of root.querySelectorAll('span, div')) {
    const value = normalizeWhitespace(element.textContent ?? '');
    if (!/^\([\d\s.,]+\)$/u.test(value)) continue;
    const parsed = parseLocalizedNumber(value);
    if (parsed !== null) return Math.max(0, Math.trunc(parsed));
  }
  return null;
}

function waitFor(
  document: Document,
  predicate: () => boolean,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<boolean> {
  if (predicate()) return Promise.resolve(true);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: boolean) => {
      if (settled) return;
      settled = true;
      observer.disconnect();
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
      resolve(result);
    };
    const observer = new MutationObserver(() => {
      if (predicate()) finish(true);
    });
    const abort = () => finish(false);
    const timeout = setTimeout(() => finish(false), timeoutMs);
    signal?.addEventListener('abort', abort, { once: true });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
    });
  });
}

export class GoogleMapsDomProvider implements DataProvider {
  readonly source = 'google_maps' as const;
  readonly parserVersion = 'gmaps-dom-v2';
  private lastSuccessfulParse: string | null = null;
  private lastError: ProviderDiagnostics['lastError'] = null;
  private unknownCardCount = 0;
  private activeCardRoot: Element | null = null;
  private activeSourceReference: string | null = null;

  constructor(
    private readonly document: Document = window.document,
    private readonly currentUrl: () => string = () => window.location.href,
    private readonly detailsTimeoutMs = 10_000,
  ) {}

  detectPage(): ProviderResult<PageDetection> {
    const url = this.currentUrl();
    const supported = /^https:\/\/www\.google\.com\/maps(?:\/|$)/u.test(url);
    const feedDetected = this.findFeed() !== null;
    const detailsPanelDetected = this.findDetailsNameElement() !== null;
    const blocked =
      /\/sorry(?:\/|\?)/iu.test(url) ||
      Boolean(
        this.document.querySelector(
          'iframe[src*="recaptcha" i], form[action*="sorry" i], form[action*="consent" i]',
        ),
      );
    if (!supported) {
      return this.fail('unsupported_page', 'Відкрито непідтримувану сторінку', false);
    }
    if (blocked) {
      return this.fail('blocked_interaction', 'Google вимагає дії користувача', false);
    }
    return {
      ok: true,
      value: { currentUrl: url, supported, feedDetected, detailsPanelDetected, blocked },
    };
  }

  listCardReferences(): ProviderResult<CardReference[]> {
    const detection = this.detectPage();
    if (!detection.ok) return detection;
    const feed = this.findFeed();
    if (!feed)
      return this.fail('feed_not_found', 'Стрічку результатів Google Maps не знайдено', true);

    const anchors = [
      ...feed.querySelectorAll<HTMLAnchorElement>('a[href*="/maps/place/"]'),
      ...feed.querySelectorAll<HTMLAnchorElement>('[data-result-index] a[href]'),
    ];
    const references = new Map<string, CardReference>();
    for (const anchor of anchors) {
      const mapsUrl = anchor.href;
      const sourceReference = normalizeMapsReference(mapsUrl);
      if (!sourceReference || !mapsUrl.includes('/maps/place/')) {
        this.unknownCardCount += 1;
        continue;
      }
      references.set(sourceReference, { sourceReference, mapsUrl });
    }
    if (anchors.length === 0) {
      this.unknownCardCount += feed.querySelectorAll(
        '[data-result-index], [role="article"]',
      ).length;
    }
    return { ok: true, value: [...references.values()] };
  }

  async openCard(reference: CardReference, signal?: AbortSignal): Promise<ProviderResult<void>> {
    const anchor = [
      ...(this.findFeed()?.querySelectorAll<HTMLAnchorElement>('a[href*="/maps/place/"]') ?? []),
    ].find((candidate) => normalizeMapsReference(candidate.href) === reference.sourceReference);
    if (!anchor) {
      return this.fail(
        'card_not_found',
        'Картка зникла з віртуальної стрічки',
        true,
        reference.sourceReference,
      );
    }
    this.activeCardRoot = anchor.closest('[role="article"]') ?? anchor.parentElement;
    this.activeSourceReference = reference.sourceReference;
    const expectedName = elementValue(anchor);
    const previousName = elementValue(this.findDetailsNameElement());
    anchor.click();
    const changed = await waitFor(
      this.document,
      () => {
        const name = elementValue(this.findDetailsNameElement());
        if (!name) return false;
        const matchesCard = !expectedName || normalizeText(name) === normalizeText(expectedName);
        return matchesCard && (name !== previousName || this.currentUrl().includes('/maps/place/'));
      },
      this.activeCardRoot ? Math.min(this.detailsTimeoutMs, 2_000) : this.detailsTimeoutMs,
      signal,
    );
    if (signal?.aborted) {
      return this.fail('stopped', 'Обробку картки зупинено', true, reference.sourceReference);
    }
    return changed || this.activeCardRoot
      ? { ok: true, value: undefined }
      : this.fail(
          'details_timeout',
          'Панель організації не відкрилася вчасно',
          true,
          reference.sourceReference,
        );
  }

  async parseCurrentCard(reference: CardReference): Promise<ProviderResult<ParsedBusiness>> {
    try {
      const cardRoot =
        this.activeSourceReference === reference.sourceReference
          ? this.activeCardRoot
          : this.findCardRoot(reference);
      const cardName = elementValue(cardRoot?.querySelector('a[href*="/maps/place/"]') ?? null);
      const detailsNameElement = this.findDetailsNameElement();
      const detailsName = elementValue(detailsNameElement);
      const detailsMatch =
        !this.activeCardRoot ||
        !cardName ||
        (detailsName !== null && normalizeText(detailsName) === normalizeText(cardName));
      const detailsRoot =
        detailsMatch && detailsNameElement
          ? (detailsNameElement.closest('[role="main"]') ?? detailsNameElement.parentElement)
          : null;
      const root: ParentNode = detailsRoot ?? cardRoot ?? this.document;
      const name = detailsRoot ? detailsName : cardName;
      if (!name) {
        return this.fail(
          'field_parse_error',
          'Не вдалося визначити назву організації',
          true,
          reference.sourceReference,
        );
      }
      let category = elementValue(
        firstElement(root, [
          '[data-item-id="category"]',
          'button[jsaction*="category" i]',
          '[data-business-category]',
        ]),
      );
      let address = elementValue(
        firstElement(root, [
          '[data-item-id="address"]',
          '[data-item-id*="address" i]',
          'button[aria-label*="address" i]',
          'button[aria-label*="адрес" i]',
          'button[aria-label*="адреса" i]',
        ]),
      );
      const phoneRaw = elementValue(
        firstElement(root, [
          'a[href^="tel:"]',
          '[data-item-id^="phone"]',
          '[data-item-id*="phone" i]',
          'button[aria-label*="phone" i]',
          'button[aria-label*="телефон" i]',
        ]),
      );
      const websiteElement = firstElement(root, [
        'a[data-item-id="authority"]',
        'a[data-item-id*="authority" i]',
        'a[aria-label*="website" i]',
        'a[aria-label*="сайт" i]',
        'a[href^="http"]:not([href*="/maps/place/"])',
      ]) as HTMLAnchorElement | null;
      const website = normalizeUrl(websiteElement?.href ?? elementValue(websiteElement));
      const phone = normalizePhone(phoneRaw) ?? (cardRoot ? phoneFromCard(cardRoot) : null);
      const ratingElement = firstElement(root, [
        '[role="img"][aria-label*="star" i]',
        '[role="img"][aria-label*="зір" i]',
        '[role="img"][aria-label*="звезд" i]',
        '[data-rating]',
      ]);
      const rating = parseLocalizedNumber(
        ratingElement?.getAttribute('data-rating') ?? elementValue(ratingElement),
      );
      const reviewElement = firstElement(root, [
        'button[jsaction*="review" i]',
        'button[aria-label*="review" i]',
        'button[aria-label*="відгу" i]',
        'button[aria-label*="отзыв" i]',
        '[data-review-count]',
      ]);
      const reviewCountRaw =
        parseLocalizedNumber(
          reviewElement?.getAttribute('data-review-count') ?? elementValue(reviewElement),
        ) ?? (cardRoot ? reviewCountFromCard(cardRoot) : null);
      if (cardRoot && (!category || !address)) {
        const candidates = cardLeafTexts(cardRoot).filter((value) => {
          if (normalizeText(value) === normalizeText(name)) return false;
          if (HOURS_OR_AVAILABILITY.test(value)) return false;
          if (/^[\d\s.,()+-]+$/u.test(value)) return false;
          return true;
        });
        category ??= candidates[0] ?? null;
        address ??= candidates[1] ?? null;
      }
      const mapsUrl =
        detailsRoot && this.currentUrl().includes('/maps/place/')
          ? this.currentUrl()
          : new URL(reference.mapsUrl, 'https://www.google.com').toString();
      const coordinates = coordinatesFromUrl(mapsUrl);
      const businessStatus = this.readBusinessStatus(root);
      const value: ParsedBusiness = {
        source: 'google_maps',
        sourceReference: reference.sourceReference,
        name,
        category,
        rating: rating !== null && rating >= 0 && rating <= 5 ? rating : null,
        reviewCount: reviewCountRaw === null ? null : Math.max(0, Math.trunc(reviewCountRaw)),
        address,
        phone,
        website,
        mapsUrl,
        ...coordinates,
        businessStatus,
        hasWebsite: website !== null,
        hasPhone: phone !== null,
      };
      this.lastSuccessfulParse = new Date().toISOString();
      this.lastError = null;
      return { ok: true, value };
    } catch (error) {
      return this.fail(
        'field_parse_error',
        error instanceof Error ? error.message : 'Невідома помилка полів',
        true,
        reference.sourceReference,
      );
    }
  }

  scrollFeed(): ProviderResult<boolean> {
    const feed = this.findFeed();
    if (!feed)
      return this.fail('feed_not_found', 'Стрічку результатів Google Maps не знайдено', true);
    if (feed instanceof HTMLElement) {
      feed.scrollTop = feed.scrollHeight;
      feed.dispatchEvent(new Event('scroll', { bubbles: true }));
    }
    return { ok: true, value: true };
  }

  getDiagnostics(): ProviderDiagnostics {
    return {
      currentUrl: this.currentUrl(),
      feedDetected: this.findFeed() !== null,
      detailsPanelDetected: this.findDetailsNameElement() !== null,
      parserVersion: this.parserVersion,
      lastSuccessfulParse: this.lastSuccessfulParse,
      lastError: this.lastError,
      unknownCardCount: this.unknownCardCount,
    };
  }

  private findFeed(): Element | null {
    const semanticFeed = firstElement(this.document, [
      '[role="feed"]',
      '[role="main"] [role="feed"]',
    ]);
    if (semanticFeed) return semanticFeed;
    return this.document.querySelector('a[href*="/maps/place/"]')?.closest('[role="main"]') ?? null;
  }

  private findCardRoot(reference: CardReference): Element | null {
    const anchor = [
      ...(this.findFeed()?.querySelectorAll<HTMLAnchorElement>('a[href*="/maps/place/"]') ?? []),
    ].find((candidate) => normalizeMapsReference(candidate.href) === reference.sourceReference);
    return anchor?.closest('[role="article"]') ?? anchor?.parentElement ?? null;
  }

  private findDetailsNameElement(): Element | null {
    const candidates = this.document.querySelectorAll('[role="main"] h1, h1, [aria-level="1"]');
    return [...candidates].find((element) => !element.closest('[role="feed"]')) ?? null;
  }

  private readBusinessStatus(root: ParentNode): ParsedBusiness['businessStatus'] {
    const machineValue = firstElement(root, ['[data-business-status]', '[data-status]']);
    const rawMachine = normalizeText(
      machineValue?.getAttribute('data-business-status') ??
        machineValue?.getAttribute('data-status') ??
        '',
    );
    const candidates = rawMachine
      ? [rawMachine]
      : [...root.querySelectorAll('span, div')]
          .map((element) => normalizeText(element.textContent ?? ''))
          .filter((value) => value.length > 0 && value.length < 80);
    if (['permanently_closed', 'closed_permanently'].includes(rawMachine)) {
      return 'permanently_closed';
    }
    if (['temporarily_closed', 'closed_temporarily'].includes(rawMachine)) {
      return 'temporarily_closed';
    }
    if (candidates.some((value) => CLOSED_PERMANENTLY.includes(value))) return 'permanently_closed';
    if (candidates.some((value) => CLOSED_TEMPORARILY.includes(value))) return 'temporarily_closed';
    if (['open', 'operational'].includes(rawMachine)) return 'open';
    return 'unknown';
  }

  private fail<T>(
    code: ProviderErrorCode,
    message: string,
    recoverable: boolean,
    sourceReference: string | null = null,
  ): ProviderResult<T> {
    const error = providerError(code, message, recoverable, sourceReference);
    this.lastError = { code, message, recoverable };
    return { ok: false, error };
  }
}

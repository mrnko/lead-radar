import { normalizeText } from './normalization';
import type { FilterCode, ParsedBusiness, SearchFilters } from './schemas';

export interface FilterDecision {
  matched: boolean;
  matchedFilters: FilterCode[];
  rejectedReasons: FilterCode[];
}

function textMatches(value: string | null, candidates: string[]): boolean {
  if (!value) return false;
  const normalizedValue = normalizeText(value);
  return candidates.some((candidate) => normalizedValue.includes(normalizeText(candidate)));
}

export function evaluateFilters(
  business: ParsedBusiness,
  filters: SearchFilters,
  previouslyCollected = false,
): FilterDecision {
  const matchedFilters: FilterCode[] = [];
  const rejectedReasons: FilterCode[] = [];
  const evaluate = (active: boolean, passed: boolean, code: FilterCode) => {
    if (!active) return;
    (passed ? matchedFilters : rejectedReasons).push(code);
  };

  evaluate(
    filters.website !== 'any',
    (filters.website === 'present') === business.hasWebsite,
    'website',
  );
  evaluate(filters.phone !== 'any', (filters.phone === 'present') === business.hasPhone, 'phone');
  evaluate(
    filters.ratingMin !== null,
    business.rating !== null && business.rating >= (filters.ratingMin ?? 0),
    'rating_min',
  );
  evaluate(
    filters.ratingMax !== null,
    business.rating !== null && business.rating <= (filters.ratingMax ?? 5),
    'rating_max',
  );
  evaluate(
    filters.reviewsMin !== null,
    business.reviewCount !== null && business.reviewCount >= (filters.reviewsMin ?? 0),
    'reviews_min',
  );
  evaluate(
    filters.reviewsMax !== null,
    business.reviewCount !== null &&
      business.reviewCount <= (filters.reviewsMax ?? Number.MAX_SAFE_INTEGER),
    'reviews_max',
  );
  evaluate(
    filters.includedCategories.length > 0,
    textMatches(business.category, filters.includedCategories),
    'included_category',
  );
  evaluate(
    filters.excludedCategories.length > 0,
    !textMatches(business.category, filters.excludedCategories),
    'excluded_category',
  );

  const searchable = [business.name, business.category, business.address].filter(
    (value): value is string => Boolean(value),
  );
  const containsExcludedWord = searchable.some((value) =>
    textMatches(value, filters.excludedWords),
  );
  evaluate(filters.excludedWords.length > 0, !containsExcludedWord, 'excluded_words');

  const isClosed =
    business.businessStatus === 'temporarily_closed' ||
    business.businessStatus === 'permanently_closed';
  evaluate(filters.excludeClosed, !isClosed, 'business_status');
  evaluate(filters.excludePreviouslyCollected, !previouslyCollected, 'previously_collected');

  return { matched: rejectedReasons.length === 0, matchedFilters, rejectedReasons };
}

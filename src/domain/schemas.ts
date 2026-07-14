import { z } from 'zod';

export const jobStatusSchema = z.enum([
  'draft',
  'starting',
  'running',
  'paused',
  'completed',
  'stopped',
  'failed',
]);

export const triStateSchema = z.enum(['any', 'present', 'absent']);
export const businessStatusSchema = z.enum([
  'open',
  'temporarily_closed',
  'permanently_closed',
  'unknown',
]);

export const filterCodeSchema = z.enum([
  'website',
  'phone',
  'rating_min',
  'rating_max',
  'reviews_min',
  'reviews_max',
  'included_category',
  'excluded_category',
  'excluded_words',
  'business_status',
  'previously_collected',
]);

const nullableNumber = z.number().finite().nullable();

export const searchFiltersSchema = z
  .object({
    website: triStateSchema,
    phone: triStateSchema,
    ratingMin: z.number().min(0).max(5).nullable(),
    ratingMax: z.number().min(0).max(5).nullable(),
    reviewsMin: z.number().int().min(0).nullable(),
    reviewsMax: z.number().int().min(0).nullable(),
    includedCategories: z.array(z.string().trim().min(1)),
    excludedCategories: z.array(z.string().trim().min(1)),
    excludedWords: z.array(z.string().trim().min(1)),
    excludeClosed: z.boolean(),
    excludePreviouslyCollected: z.boolean(),
  })
  .superRefine((filters, context) => {
    if (
      filters.ratingMin !== null &&
      filters.ratingMax !== null &&
      filters.ratingMin > filters.ratingMax
    ) {
      context.addIssue({
        code: 'custom',
        path: ['ratingMax'],
        message: 'Максимум менший за мінімум',
      });
    }
    if (
      filters.reviewsMin !== null &&
      filters.reviewsMax !== null &&
      filters.reviewsMin > filters.reviewsMax
    ) {
      context.addIssue({
        code: 'custom',
        path: ['reviewsMax'],
        message: 'Максимум менший за мінімум',
      });
    }
  });

export const searchInputSchema = z.object({
  query: z.string().trim().min(1, 'Введіть запит').max(160),
  city: z.string().trim().min(1, 'Введіть місто').max(120),
  limit: z.number().int().min(1).max(500),
  filters: searchFiltersSchema,
});

const counters = {
  foundCount: z.number().int().nonnegative(),
  processedCount: z.number().int().nonnegative(),
  matchedCount: z.number().int().nonnegative(),
  duplicateCount: z.number().int().nonnegative(),
  errorCount: z.number().int().nonnegative(),
};

export const searchJobSchema = searchInputSchema.extend({
  id: z.string().min(1),
  status: jobStatusSchema,
  ...counters,
  createdAt: z.string().datetime(),
  startedAt: z.string().datetime().nullable(),
  finishedAt: z.string().datetime().nullable(),
  lastProcessedReference: z.string().nullable(),
  tabId: z.number().int().nullable(),
  revision: z.number().int().nonnegative(),
  failureCode: z.string().nullable(),
});

export const parsedBusinessSchema = z.object({
  source: z.literal('google_maps'),
  sourceReference: z.string().min(1),
  name: z.string().trim().min(1),
  category: z.string().trim().nullable(),
  rating: nullableNumber,
  reviewCount: z.number().int().nonnegative().nullable(),
  address: z.string().trim().nullable(),
  phone: z.string().trim().nullable(),
  website: z.string().trim().nullable(),
  mapsUrl: z.string().url(),
  latitude: nullableNumber,
  longitude: nullableNumber,
  businessStatus: businessStatusSchema,
  hasWebsite: z.boolean(),
  hasPhone: z.boolean(),
});

export const leadSchema = parsedBusinessSchema.extend({
  id: z.string().min(1),
  searchJobId: z.string().min(1),
  matchedFilters: z.array(filterCodeSchema),
  duplicateKey: z.string().min(1),
  collectedAt: z.string().datetime(),
});

export const savedLeadStatusSchema = z.enum(['pending', 'processed', 'rejected']);

export const savedLeadSchema = leadSchema.extend({
  savedAt: z.string().datetime(),
  status: savedLeadStatusSchema,
  statusUpdatedAt: z.string().datetime(),
});

export const jobReferenceStatusSchema = z.enum([
  'discovered',
  'processed',
  'filtered',
  'duplicate',
  'error',
]);

export const jobReferenceSchema = z.object({
  id: z.string().min(1),
  searchJobId: z.string().min(1),
  sourceReference: z.string().min(1),
  status: jobReferenceStatusSchema,
  errorCode: z.string().nullable(),
  createdAt: z.string().datetime(),
  processedAt: z.string().datetime().nullable(),
});

export const presetSchema = searchInputSchema.extend({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const diagnosticSnapshotSchema = z.object({
  id: z.string().min(1),
  searchJobId: z.string().nullable(),
  tabId: z.number().int().nullable(),
  currentUrl: z.string(),
  feedDetected: z.boolean(),
  detailsPanelDetected: z.boolean(),
  parserVersion: z.string(),
  lastSuccessfulParse: z.string().datetime().nullable(),
  lastError: z
    .object({ code: z.string(), message: z.string(), recoverable: z.boolean() })
    .nullable(),
  unknownCardCount: z.number().int().nonnegative(),
  updatedAt: z.string().datetime(),
});

export const settingRecordSchema = z.object({
  key: z.string(),
  value: z.unknown(),
  updatedAt: z.string().datetime(),
});

export type JobStatus = z.infer<typeof jobStatusSchema>;
export type SearchFilters = z.infer<typeof searchFiltersSchema>;
export type SearchInput = z.infer<typeof searchInputSchema>;
export type SearchJob = z.infer<typeof searchJobSchema>;
export type ParsedBusiness = z.infer<typeof parsedBusinessSchema>;
export type Lead = z.infer<typeof leadSchema>;
export type SavedLead = z.infer<typeof savedLeadSchema>;
export type SavedLeadStatus = z.infer<typeof savedLeadStatusSchema>;
export type FilterCode = z.infer<typeof filterCodeSchema>;
export type JobReference = z.infer<typeof jobReferenceSchema>;
export type JobReferenceStatus = z.infer<typeof jobReferenceStatusSchema>;
export type Preset = z.infer<typeof presetSchema>;
export type DiagnosticSnapshot = z.infer<typeof diagnosticSnapshotSchema>;
export type SettingRecord = z.infer<typeof settingRecordSchema>;

export const defaultFilters: SearchFilters = {
  website: 'any',
  phone: 'any',
  ratingMin: null,
  ratingMax: null,
  reviewsMin: null,
  reviewsMax: null,
  includedCategories: [],
  excludedCategories: [],
  excludedWords: [],
  excludeClosed: true,
  excludePreviouslyCollected: true,
};

export const defaultSearchInput: SearchInput = {
  query: '',
  city: '',
  limit: 50,
  filters: defaultFilters,
};

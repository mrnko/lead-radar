import { z } from 'zod';

import {
  diagnosticSnapshotSchema,
  parsedBusinessSchema,
  leadSchema,
  presetSchema,
  savedLeadStatusSchema,
  searchInputSchema,
  settingRecordSchema,
} from '../domain/schemas';

export const providerErrorCodeSchema = z.enum([
  'unsupported_page',
  'feed_not_found',
  'card_not_found',
  'details_timeout',
  'field_parse_error',
  'blocked_interaction',
  'navigation_changed',
  'stopped',
  'unknown_error',
]);

export const providerErrorSchema = z.object({
  code: providerErrorCodeSchema,
  message: z.string(),
  recoverable: z.boolean(),
  sourceReference: z.string().nullable(),
});

export const providerResultSchema = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), value: parsedBusinessSchema }),
  z.object({ ok: z.literal(false), error: providerErrorSchema }),
]);

export const runtimeRequestSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('JOB_START'), input: searchInputSchema }),
  z.object({ type: z.literal('JOB_PAUSE'), jobId: z.string() }),
  z.object({ type: z.literal('JOB_RESUME'), jobId: z.string() }),
  z.object({ type: z.literal('JOB_STOP'), jobId: z.string() }),
  z.object({ type: z.literal('JOB_GET_ACTIVE') }),
  z.object({ type: z.literal('JOB_LIST') }),
  z.object({ type: z.literal('LEAD_LIST'), searchJobId: z.string().nullable().optional() }),
  z.object({ type: z.literal('LEADS_CLEAR') }),
  z.object({ type: z.literal('SAVED_LEAD_LIST') }),
  z.object({ type: z.literal('SAVED_LEAD_SAVE'), lead: leadSchema }),
  z.object({ type: z.literal('SAVED_LEAD_DELETE'), leadId: z.string() }),
  z.object({
    type: z.literal('SAVED_LEAD_STATUS_SET'),
    leadId: z.string(),
    status: savedLeadStatusSchema,
  }),
  z.object({ type: z.literal('SAVED_LEADS_CLEAR') }),
  z.object({ type: z.literal('HISTORY_CLEAR') }),
  z.object({ type: z.literal('PRESET_LIST') }),
  z.object({ type: z.literal('PRESET_SAVE'), preset: presetSchema }),
  z.object({ type: z.literal('PRESET_DELETE'), presetId: z.string() }),
  z.object({ type: z.literal('DIAGNOSTICS_LIST') }),
  z.object({ type: z.literal('SETTINGS_LIST') }),
  z.object({ type: z.literal('SETTINGS_SET'), setting: settingRecordSchema }),
  z.object({ type: z.literal('DATA_CLEAR') }),
  z.object({ type: z.literal('OPEN_APP'), route: z.string().optional() }),
  z.object({ type: z.literal('CONTENT_READY'), currentUrl: z.string() }),
  z.object({
    type: z.literal('CONTENT_DISCOVERED'),
    jobId: z.string(),
    references: z.array(z.string()),
  }),
  z.object({
    type: z.literal('CONTENT_RESULT'),
    jobId: z.string(),
    sourceReference: z.string(),
    result: providerResultSchema,
  }),
  z.object({ type: z.literal('CONTENT_COMPLETE'), jobId: z.string() }),
  z.object({ type: z.literal('CONTENT_FAILURE'), jobId: z.string(), error: providerErrorSchema }),
  z.object({
    type: z.literal('CONTENT_DIAGNOSTICS'),
    snapshot: diagnosticSnapshotSchema.omit({ id: true, tabId: true, updatedAt: true }),
  }),
]);

export const contentCommandSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('RUN_JOB'),
    jobId: z.string(),
    input: searchInputSchema,
    processedReferences: z.array(z.string()),
  }),
  z.object({ type: z.literal('PAUSE_JOB'), jobId: z.string() }),
  z.object({ type: z.literal('STOP_JOB'), jobId: z.string() }),
]);

export type ProviderErrorCode = z.infer<typeof providerErrorCodeSchema>;
export type ProviderError = z.infer<typeof providerErrorSchema>;
export type ProviderResult = z.infer<typeof providerResultSchema>;
export type RuntimeRequest = z.infer<typeof runtimeRequestSchema>;
export type ContentCommand = z.infer<typeof contentCommandSchema>;

export type RuntimeResponse<T = unknown> =
  { ok: true; data: T } | { ok: false; error: { code: string; message: string } };

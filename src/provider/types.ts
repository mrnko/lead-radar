import type { ParsedBusiness } from '../domain/schemas';
import type { ProviderError } from '../runtime/protocol';

export type ProviderResult<T> = { ok: true; value: T } | { ok: false; error: ProviderError };

export interface PageDetection {
  currentUrl: string;
  supported: boolean;
  feedDetected: boolean;
  detailsPanelDetected: boolean;
  blocked: boolean;
}

export interface CardReference {
  sourceReference: string;
  mapsUrl: string;
}

export interface ProviderDiagnostics {
  currentUrl: string;
  feedDetected: boolean;
  detailsPanelDetected: boolean;
  parserVersion: string;
  lastSuccessfulParse: string | null;
  lastError: { code: string; message: string; recoverable: boolean } | null;
  unknownCardCount: number;
}

export interface DataProvider {
  readonly source: 'google_maps';
  readonly parserVersion: string;
  detectPage(): ProviderResult<PageDetection>;
  listCardReferences(): ProviderResult<CardReference[]>;
  openCard(reference: CardReference, signal?: AbortSignal): Promise<ProviderResult<void>>;
  parseCurrentCard(reference: CardReference): Promise<ProviderResult<ParsedBusiness>>;
  scrollFeed(): ProviderResult<boolean>;
  getDiagnostics(): ProviderDiagnostics;
}

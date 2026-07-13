import Dexie, { type EntityTable } from 'dexie';

import type {
  DiagnosticSnapshot,
  JobReference,
  Lead,
  Preset,
  SearchJob,
  SettingRecord,
} from '../domain/schemas';

export class LocalScoutDatabase extends Dexie {
  searchJobs!: EntityTable<SearchJob, 'id'>;
  leads!: EntityTable<Lead, 'id'>;
  jobReferences!: EntityTable<JobReference, 'id'>;
  presets!: EntityTable<Preset, 'id'>;
  settings!: EntityTable<SettingRecord, 'key'>;
  diagnostics!: EntityTable<DiagnosticSnapshot, 'id'>;

  constructor(name = 'LocalScout') {
    super(name);
    this.version(1).stores({
      searchJobs: 'id,status,tabId,createdAt,finishedAt',
      leads: 'id,searchJobId,duplicateKey,collectedAt,&[searchJobId+duplicateKey]',
      jobReferences:
        'id,searchJobId,sourceReference,status,&[searchJobId+sourceReference]',
      presets: 'id,&name,updatedAt',
      settings: 'key',
      diagnostics: 'id,searchJobId,tabId,updatedAt',
    });
  }
}

export const db = new LocalScoutDatabase();

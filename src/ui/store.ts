import { create } from 'zustand';

import type {
  DiagnosticSnapshot,
  Lead,
  Preset,
  SavedLead,
  SavedLeadStatus,
  SearchInput,
  SearchJob,
  SettingRecord,
} from '../domain/schemas';
import { sendRuntime } from '../runtime/client';

interface AppStore {
  activeJob: SearchJob | null;
  jobs: SearchJob[];
  leads: Lead[];
  savedLeads: SavedLead[];
  presets: Preset[];
  diagnostics: DiagnosticSnapshot[];
  settings: SettingRecord[];
  loading: boolean;
  error: string | null;
  refresh(): Promise<void>;
  start(input: SearchInput): Promise<void>;
  pause(jobId: string): Promise<void>;
  resume(jobId: string): Promise<void>;
  stop(jobId: string): Promise<void>;
  savePreset(preset: Preset): Promise<void>;
  deletePreset(presetId: string): Promise<void>;
  clearLeads(): Promise<void>;
  saveLead(lead: Lead): Promise<void>;
  deleteSavedLead(leadId: string): Promise<void>;
  setSavedLeadStatus(leadId: string, status: SavedLeadStatus): Promise<void>;
  clearSavedLeads(): Promise<void>;
  clearHistory(): Promise<void>;
  setSetting(setting: SettingRecord): Promise<void>;
  clearData(): Promise<void>;
  openApp(route?: string): Promise<void>;
}

async function loadSnapshot() {
  const [activeJob, jobs, leads, savedLeads, presets, diagnostics, settings] = await Promise.all([
    sendRuntime<SearchJob | null>({ type: 'JOB_GET_ACTIVE' }),
    sendRuntime<SearchJob[]>({ type: 'JOB_LIST' }),
    sendRuntime<Lead[]>({ type: 'LEAD_LIST' }),
    sendRuntime<SavedLead[]>({ type: 'SAVED_LEAD_LIST' }),
    sendRuntime<Preset[]>({ type: 'PRESET_LIST' }),
    sendRuntime<DiagnosticSnapshot[]>({ type: 'DIAGNOSTICS_LIST' }),
    sendRuntime<SettingRecord[]>({ type: 'SETTINGS_LIST' }),
  ]);
  return { activeJob, jobs, leads, savedLeads, presets, diagnostics, settings };
}

export const useAppStore = create<AppStore>((set, get) => ({
  activeJob: null,
  jobs: [],
  leads: [],
  savedLeads: [],
  presets: [],
  diagnostics: [],
  settings: [],
  loading: true,
  error: null,

  async refresh() {
    try {
      const snapshot = await loadSnapshot();
      set({ ...snapshot, loading: false, error: null });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Не вдалося завантажити дані',
        loading: false,
      });
    }
  },

  async start(input) {
    try {
      set({ error: null });
      await sendRuntime<SearchJob>({ type: 'JOB_START', input });
      await get().refresh();
    } catch (error) {
      set({ error: error instanceof Error ? error.message : 'Не вдалося запустити пошук' });
    }
  },

  async pause(jobId) {
    await sendRuntime<SearchJob>({ type: 'JOB_PAUSE', jobId });
    await get().refresh();
  },

  async resume(jobId) {
    await sendRuntime<SearchJob>({ type: 'JOB_RESUME', jobId });
    await get().refresh();
  },

  async stop(jobId) {
    await sendRuntime<SearchJob>({ type: 'JOB_STOP', jobId });
    await get().refresh();
  },

  async savePreset(preset) {
    await sendRuntime<Preset>({ type: 'PRESET_SAVE', preset });
    await get().refresh();
  },

  async deletePreset(presetId) {
    await sendRuntime<boolean>({ type: 'PRESET_DELETE', presetId });
    await get().refresh();
  },

  async clearLeads() {
    await sendRuntime<boolean>({ type: 'LEADS_CLEAR' });
    await get().refresh();
  },

  async saveLead(lead) {
    await sendRuntime<SavedLead>({ type: 'SAVED_LEAD_SAVE', lead });
    await get().refresh();
  },

  async deleteSavedLead(leadId) {
    await sendRuntime<boolean>({ type: 'SAVED_LEAD_DELETE', leadId });
    await get().refresh();
  },

  async setSavedLeadStatus(leadId, status) {
    await sendRuntime<SavedLead>({ type: 'SAVED_LEAD_STATUS_SET', leadId, status });
    await get().refresh();
  },

  async clearSavedLeads() {
    await sendRuntime<boolean>({ type: 'SAVED_LEADS_CLEAR' });
    await get().refresh();
  },

  async clearHistory() {
    await sendRuntime<boolean>({ type: 'HISTORY_CLEAR' });
    await get().refresh();
  },

  async setSetting(setting) {
    await sendRuntime<SettingRecord>({ type: 'SETTINGS_SET', setting });
    await get().refresh();
  },

  async clearData() {
    await sendRuntime<boolean>({ type: 'DATA_CLEAR' });
    await get().refresh();
  },

  async openApp(route = '/search') {
    await sendRuntime<boolean>({ type: 'OPEN_APP', route });
  },
}));

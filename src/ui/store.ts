import { create } from 'zustand';

import type {
  DiagnosticSnapshot,
  Lead,
  Preset,
  SearchInput,
  SearchJob,
  SettingRecord,
} from '../domain/schemas';
import { sendRuntime } from '../runtime/client';

interface AppStore {
  activeJob: SearchJob | null;
  jobs: SearchJob[];
  leads: Lead[];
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
  clearHistory(): Promise<void>;
  setSetting(setting: SettingRecord): Promise<void>;
  clearData(): Promise<void>;
  openApp(route?: string): Promise<void>;
}

async function loadSnapshot() {
  const [activeJob, jobs, leads, presets, diagnostics, settings] = await Promise.all([
    sendRuntime<SearchJob | null>({ type: 'JOB_GET_ACTIVE' }),
    sendRuntime<SearchJob[]>({ type: 'JOB_LIST' }),
    sendRuntime<Lead[]>({ type: 'LEAD_LIST' }),
    sendRuntime<Preset[]>({ type: 'PRESET_LIST' }),
    sendRuntime<DiagnosticSnapshot[]>({ type: 'DIAGNOSTICS_LIST' }),
    sendRuntime<SettingRecord[]>({ type: 'SETTINGS_LIST' }),
  ]);
  return { activeJob, jobs, leads, presets, diagnostics, settings };
}

export const useAppStore = create<AppStore>((set, get) => ({
  activeJob: null,
  jobs: [],
  leads: [],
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

import type { ContentCommand } from './protocol';

export interface BrowserTab {
  id: number;
  url?: string;
}

export interface ChromeAdapter {
  createTab(url: string): Promise<BrowserTab>;
  getTab(tabId: number): Promise<BrowserTab | null>;
  sendToTab(tabId: number, command: ContentCommand): Promise<void>;
  openExtensionPage(path: string): Promise<void>;
}

export const chromeAdapter: ChromeAdapter = {
  async createTab(url) {
    const tab = await chrome.tabs.create({ url, active: true });
    if (tab.id === undefined) throw new Error('Chrome did not return a tab id');
    return { id: tab.id, url: tab.url };
  },
  async getTab(tabId) {
    try {
      const tab = await chrome.tabs.get(tabId);
      return { id: tabId, url: tab.url };
    } catch {
      return null;
    }
  },
  async sendToTab(tabId, command) {
    await chrome.tabs.sendMessage(tabId, command);
  },
  async openExtensionPage(path) {
    await chrome.tabs.create({ url: chrome.runtime.getURL(path), active: true });
  },
};
